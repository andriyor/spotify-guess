"""Plays tracks on a Spotify Connect device through the Spotify Web API."""

import logging
import random
import re
import threading
import time
from typing import Literal

import requests
import spotipy
from spotipy.oauth2 import SpotifyOauthError

from app.errors import AppError
from app.services.cache import MISS, Cache, Store
from app.services.text import clean_title, normalize

log = logging.getLogger(__name__)

LIKED = "Liked Songs"
PAGE = 50  # the most Spotify sends in one page of a library list

# Every open Now playing page polls; within this window they all share one Spotify request.
NOW_PLAYING_TTL_S = 2.0

SPOTIFY_ERRORS = (spotipy.SpotifyException, SpotifyOauthError, requests.RequestException)


# Recordings other than the studio one; a remaster is the same recording, so it isn't listed.
OTHER_RECORDING = re.compile(
    r"\b(live|demo|take|mix|remix|edit|version|acoustic|instrumental|karaoke|session|rehearsal)\b", re.I
)
# Same song, but a few seconds longer or shorter (fades, silence) still counts.
SAME_LENGTH_MS = 20_000
# How many songs Previous can step back through after playing samples and covers from each other.
MAX_TRAIL = 20


def _versions(name: str) -> set[str]:
    """Version words in the suffix only ("- Live", "(Demo)"), not the song's own title ("Live For You")."""
    suffix = name.replace(clean_title(name), "", 1)
    return {w.lower() for w in OTHER_RECORDING.findall(suffix)}


def _on_live_album(track: dict) -> bool:
    # A single named after the song ("Live For You") isn't a live album.
    album = re.sub(re.escape(clean_title(track["name"])), "", track["album"]["name"], flags=re.I)
    return bool(re.search(r"\blive\b", album, re.I))


def _earliest(candidates: list[dict]) -> dict:
    """Albums and singles before compilations, then the earliest release date."""
    return min(
        candidates,
        key=lambda track: (track["album"].get("album_type") == "compilation", track["album"]["release_date"]),
    )


def _release(track: dict) -> dict:
    return {
        "name": track["name"],
        "album": track["album"]["name"],
        "year": track["album"]["release_date"][:4],
        "uri": track["uri"],
        "album_uri": track["album"]["uri"],
    }


def pick_original(playing: dict, found: list[dict]) -> dict | None:
    """The first studio release of the song playing among Spotify search results, or None if it's the one playing
    or came out the same year (a lead single before its album).

    Prefers albums and singles over compilations, then the earliest release date.
    """
    title, artist = normalize(clean_title(playing["name"])), playing["artists"][0]["name"].lower()

    def same_song(track: dict) -> bool:
        # An "Extended Mix" playing matches other copies of that mix, but not an edit or a remix.
        return (
            normalize(clean_title(track["name"])) == title
            and track["artists"][0]["name"].lower() == artist
            and _versions(track["name"]) <= _versions(playing["name"])
            and not _on_live_album(track)
            and abs(track["duration_ms"] - playing["duration_ms"]) <= SAME_LENGTH_MS
        )

    best = _earliest([track for track in found if same_song(track)] + [playing])
    # Only an earlier year counts: singles out months before their album are the same release, not an original.
    if best["album"]["release_date"][:4] >= playing["album"]["release_date"][:4]:
        return None
    return _release(best)


def pick_release(title: str, artist: str, found: list[dict]) -> dict | None:
    """The earliest release of a song named elsewhere ("I Go to Sleep (Demo)" by The Kinks) among Spotify search
    results, or None if it isn't there. A demo or live version asked for must be one; a plain title must be the
    studio recording."""
    want, name, artist = _versions(title), normalize(clean_title(title)), artist.lower()

    def same_song(track: dict) -> bool:
        got = _versions(track["name"])
        return (
            normalize(clean_title(track["name"])) == name
            and track["artists"][0]["name"].lower() == artist
            and (want <= got if want else not got and not _on_live_album(track))
        )

    matches = [track for track in found if same_song(track)]
    return _release(_earliest(matches)) if matches else None


def _image(item: dict) -> str | None:
    return (item.get("images") or [{}])[-1].get("url")  # smallest, for a list


def _next_offset(page: dict) -> int | None:
    """Where the page after this one starts, or None on the last page."""
    return page.get("offset", 0) + PAGE if page.get("next") else None


def _playlist_row(playlist: dict) -> dict:
    return {
        "uri": playlist["uri"],
        "name": playlist["name"],
        "image": _image(playlist),
        "by": (playlist.get("owner") or {}).get("display_name"),
    }


def _album_row(album: dict) -> dict:
    return {
        "uri": album["uri"],
        "name": album["name"],
        "image": _image(album),
        "by": ", ".join(x["name"] for x in album["artists"]),
    }


def track_info(track: dict) -> dict:
    return {
        "name": track["name"],
        "artists": ", ".join(a["name"] for a in track["artists"]),
        "image": (track["album"]["images"] or [{}])[0].get("url"),
        "uri": track["uri"],
    }


class SpotifyMusic:
    def __init__(self, spotify: spotipy.Spotify, clock=time.monotonic, store: Store | None = None):
        self.spotify = spotify
        self.originals = Cache("original-v2", 500, store)  # v2: lead singles the same year and "Live" in a title
        self.clock = clock
        self.now_playing_lock = threading.Lock()
        self.now_playing_cache: tuple[float, dict] | None = None  # (fetched at, now_playing result)
        self.device_id: str | None = None  # device used for the current round (pause/resume target)
        self.selected: dict | None = None  # {"id", "name"} picked by a player; None: use the active device
        self.playlist_id: str | None = None
        self.tracks: list[dict] | None = None  # None: playlist not readable, Spotify shuffles instead
        self.queue: list[dict] = []
        self.last_uri: str | None = None
        # The last song Spotify reported, and the album or playlist it played from.
        # shortcut: memory only, so a restart during a long pause shows nothing; save it in Store if that bites.
        self.last_played: dict | None = None
        self.transferred: str | None = None  # speaker picked last in Now playing
        # Songs played from each other's samples and covers, oldest first (play_after).
        # shortcut: memory only, so a restart forgets the way back; save it in Store if that bites.
        self.trail: list[str] = []

    def _call(self, fn, *args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except SPOTIFY_ERRORS as e:
            raise AppError(502, f"Spotify error: {getattr(e, 'msg', e)}") from e

    def devices(self) -> list[dict]:
        return [
            {
                "id": device["id"],
                "name": device["name"],
                "type": device.get("type", ""),
                "is_restricted": bool(device.get("is_restricted")),
            }
            for device in self._call(self.spotify.devices)["devices"]
            if device.get("id")  # restricted devices may come without an id and can't be targeted
        ]

    def select(self, device_id: str) -> str:
        for device in self.devices():
            if device["id"] == device_id:
                if device["is_restricted"]:
                    raise AppError(400, f"{device['name']} can't be controlled remotely")
                self.selected = {"id": device["id"], "name": device["name"]}
                return device["name"]
        raise AppError(404, "That device isn't available any more. Refresh the list.")

    def _device(self) -> str:
        devices = self._call(self.spotify.devices)["devices"]
        if self.selected:
            if any(device.get("id") == self.selected["id"] for device in devices):
                self.device_id = self.selected["id"]
                return self.device_id
            raise AppError(404, f"{self.selected['name']} is offline. Open Spotify on it or pick another speaker.")
        for device in devices:
            if device.get("is_active") and device.get("id") and not device.get("is_restricted"):
                self.device_id = device["id"]
                return device["id"]
        raise AppError(409, "Pick a speaker in Game settings first.")

    def load(self, playlist_id: str) -> str:
        try:
            name = self.spotify.playlist(playlist_id, fields="name")["name"]
        except spotipy.SpotifyException as e:
            # Spotify-owned playlists (37i9dQZF1...) 404 for API apps but still play fine via shuffle.
            if e.http_status not in (403, 404):
                raise AppError(502, f"Spotify error: {e.msg}") from e
            self.playlist_id, self.tracks, self.queue, self.last_uri = playlist_id, None, [], None
            return "Spotify playlist"
        except SPOTIFY_ERRORS as e:
            raise AppError(502, f"Spotify error: {e}") from e
        tracks: list[dict] | None
        try:
            tracks = self._playlist_tracks(playlist_id)
        except spotipy.SpotifyException as e:
            # Tracks are only readable for playlists you own or collaborate on.
            if e.http_status not in (403, 404):
                raise AppError(502, f"Spotify error: {e.msg}") from e
            tracks = None
        except SPOTIFY_ERRORS as e:
            raise AppError(502, f"Spotify error: {e}") from e
        if tracks == []:
            raise AppError(400, "This playlist has no playable tracks")
        self.playlist_id, self.tracks, self.queue, self.last_uri = playlist_id, tracks, [], None
        return name

    def _pages(self, page: dict) -> list[dict]:
        """The items of a paged Spotify answer and all its following pages."""
        items = []
        while page:
            items += page["items"]
            page = self.spotify.next(page) if page.get("next") else None
        return items

    def _playlist_tracks(self, playlist_id: str) -> list[dict]:
        """A playlist's playable songs; raises SpotifyException 403/404 for playlists Spotify won't list."""
        items = self._pages(self.spotify.playlist_items(playlist_id, limit=50, additional_types=("track",)))
        return [
            track
            for it in items
            # field renamed to "item" in the Feb 2026 API
            if (track := it.get("item") or it.get("track"))
            and track.get("type") == "track"
            and not it.get("is_local")
            and track.get("uri")
        ]

    def next_track(self) -> dict:
        device = self._device()
        if self.tracks:
            if not self.queue:
                self.queue = random.sample(self.tracks, len(self.tracks))  # no repeats until all were played
            track = self.queue.pop()
            self._call(self.spotify.start_playback, device_id=device, uris=[track["uri"]])
            self.last_uri = track["uri"]
            return track_info(track)

        context = f"spotify:playlist:{self.playlist_id}"
        playback = self._call(self.spotify.current_playback)
        if (
            playback
            and (playback.get("device") or {}).get("id") == device
            and (playback.get("context") or {}).get("uri") == context
        ):
            self._call(self.spotify.next_track, device_id=device)
        else:
            self._call(self.spotify.transfer_playback, device, force_play=False)
            self._call(self.spotify.shuffle, True, device_id=device)
            self._call(self.spotify.start_playback, device_id=device, context_uri=context)
        # Spotify picked the track; read it back once the new one is playing.
        for _ in range(12):
            time.sleep(0.5)
            playback = self._call(self.spotify.current_playback)
            item = (playback or {}).get("item")
            if (
                item
                and item.get("type") == "track"
                and item["uri"] != self.last_uri
                and (playback.get("context") or {}).get("uri") == context
                and playback.get("progress_ms", 0) < 10_000
            ):
                self.last_uri = item["uri"]
                return track_info(item)
        raise AppError(502, "Spotify didn't report the new track, try again")

    def pause(self):
        self._call(self.spotify.pause_playback, device_id=self.device_id)

    def resume(self):
        self._call(self.spotify.start_playback, device_id=self.device_id)

    # The "Now playing" tab: follows and controls whatever the account plays, on any device.

    def now_playing(self) -> dict:
        with self.now_playing_lock:  # pages polling at the same moment wait for one request instead of each sending one
            if self.now_playing_cache and self.clock() - self.now_playing_cache[0] < NOW_PLAYING_TTL_S:
                return self.now_playing_cache[1]
            result = self._fetch_now_playing()
            self.now_playing_cache = (self.clock(), result)
            return result

    def _changed(self):
        """After a control, the next now_playing asks Spotify again instead of showing the old state."""
        self.now_playing_cache = None

    def _fetch_now_playing(self) -> dict:
        playback = self._call(self.spotify.current_playback) or {}
        item = playback.get("item") if playback.get("currently_playing_type", "track") == "track" else None
        device = playback.get("device") or {}
        result = {
            "is_playing": bool(playback.get("is_playing")),
            "progress_ms": playback.get("progress_ms") or 0,
            "device": {
                "id": device["id"],
                "name": device["name"],
                "type": device.get("type", ""),
                # None where the speaker doesn't take volume from the Web API, so no slider shows.
                "volume_percent": device.get("volume_percent") if device.get("supports_volume") else None,
            }
            if device.get("id")
            else None,
            "track": item
            and {
                "id": item["id"],
                "name": item["name"],
                "artists": [a["name"] for a in item["artists"]],
                "album": item["album"]["name"],
                # The album's release, so a remaster shows the remaster's year.
                "year": (item["album"].get("release_date") or "")[:4] or None,
                "image": (item["album"]["images"] or [{}])[0].get("url"),
                "duration_ms": item["duration_ms"],
            },
        }
        if result["track"]:
            self.last_played = {"result": result, "context": (playback.get("context") or {}).get("uri")}
        elif not result["device"] and self.last_played:
            # Paused for long, Spotify drops the session and reports nothing: keep showing the song, paused.
            return {**self.last_played["result"], "is_playing": False}
        return result

    def original(self, track_id: str) -> dict | None:
        """The song's first studio release on Spotify when something else is playing (a compilation, a reissue)."""
        if (hit := self.originals.get(track_id)) is not MISS:
            return hit
        track = self._call(self.spotify.track, track_id)
        query = f'track:"{clean_title(track["name"])}" artist:"{track["artists"][0]["name"]}"'
        # shortcut: development-mode apps get at most 10 results, so a song released very often may miss its original.
        found = self._call(self.spotify.search, query, type="track", limit=10)["tracks"]["items"]
        result = pick_original(track, found)
        self.originals.put(track_id, result)
        return result

    def find(self, title: str, artist: str) -> dict | None:
        """A song named on Genius (a sample, a cover) on Spotify: its earliest release, or None if it isn't there."""
        key = f"find:{normalize(artist)}:{normalize(title)}"
        if (hit := self.originals.get(key)) is not MISS:
            return hit
        title, artist = title.replace('"', ""), artist.replace('"', "")
        # Version words narrow the search, so a demo isn't pushed out of the 10 results by studio copies.
        query = " ".join([f'track:"{clean_title(title)}" artist:"{artist}"', *sorted(_versions(title))])
        # shortcut: development-mode apps get at most 10 results, so a common title may miss the right version.
        found = self._call(self.spotify.search, query, type="track", limit=10)["tracks"]["items"]
        result = pick_release(title, artist, found)
        self.originals.put(key, result)
        return result

    def play_in_context(self, context_uri: str, track_uri: str | None = None):
        """Start an album or playlist, at a track if given, so it plays on after it."""
        offset = {"uri": track_uri} if track_uri else None
        self._start(context_uri=context_uri, offset=offset)
        self._changed()

    def play_after(self, back_uri: str, track_uri: str):
        """Play a track after the songs that led to it, so Previous steps back through them rather than into the
        track's album: a cover of a cover plays as [first song, cover, its cover]. Like a browser's history, going
        back and picking another song drops what came after. After the track, the album doesn't play on."""
        trail = self.trail
        kept = trail[: len(trail) - trail[::-1].index(back_uri)] if back_uri in trail else [back_uri]
        self.trail = [*kept, track_uri][-MAX_TRAIL:]
        # By position: the same song can be in the trail twice.
        self._start(uris=self.trail, offset={"position": len(self.trail) - 1})
        self._changed()

    def _start(self, device_id: str | None = None, **kwargs):
        """Start playback. With no active speaker, or the given one gone (both 404), play on the speaker picked last
        in Now playing, else on the only one there is."""
        try:
            self.spotify.start_playback(device_id=device_id, **kwargs)
        except spotipy.SpotifyException as e:
            if e.http_status != 404:
                raise AppError(502, f"Spotify error: {e.msg}") from e
            ids = [
                d["id"]
                for d in self._call(self.spotify.devices)["devices"]
                if d.get("id") and not d.get("is_restricted")
            ]
            # Several and none picked: playing on a guessed one could start the wrong speaker.
            target = self.transferred if self.transferred in ids else ids[0] if len(ids) == 1 else None
            log.warning("No active speaker (%s); playing on %s of %d", e.msg, target or "none", len(ids))
            if target is None or target == device_id:
                raise AppError(
                    409,
                    "No speaker is playing. Pick one with the speaker button, or open Spotify on one, then try again.",
                ) from e
            self._call(self.spotify.start_playback, device_id=target, **kwargs)
        except SPOTIFY_ERRORS as e:
            raise AppError(502, f"Spotify error: {e}") from e

    def library(self) -> dict:
        """The first page of the host's playlists and saved albums, to start one from the Now playing tab.
        *_next: the offset to ask library_page for the next page, or None when that's all."""
        playlists = self.library_page("playlists", 0)
        try:
            albums_page = self.spotify.current_user_saved_albums(limit=PAGE)
        except spotipy.SpotifyException as e:
            if e.http_status != 403:
                raise AppError(502, f"Spotify error: {e.msg}") from e
            albums_page = None  # logged in before saved albums were asked for: shown after the next login
        except SPOTIFY_ERRORS as e:
            raise AppError(502, f"Spotify error: {e}") from e
        # Liked Songs isn't among the playlists; it needs the same scope as saved albums, so it shows when they do.
        # Its address is undocumented but plays from a chosen song (checked 2026-12).
        liked = (
            [
                {
                    "uri": f"spotify:user:{self._call(self.spotify.me)['id']}:collection",
                    "name": LIKED,
                    "image": None,
                    "by": None,
                }
            ]
            if albums_page is not None
            else []
        )
        return {
            "playlists": liked + playlists["items"],
            "playlists_next": playlists["next"],
            "albums": albums_page and [_album_row(it["album"]) for it in albums_page["items"]],
            "albums_next": albums_page and _next_offset(albums_page),
        }

    def library_page(self, kind: Literal["playlists", "albums"], offset: int) -> dict:
        """One page of the host's playlists or saved albums, newest first, and where the next page starts."""
        if kind == "playlists":
            page = self._call(self.spotify.current_user_playlists, limit=PAGE, offset=offset)
            items = [_playlist_row(p) for p in page["items"] if p]  # Spotify sends null for playlists it can't show
        else:
            page = self._call(self.spotify.current_user_saved_albums, limit=PAGE, offset=offset)
            items = [_album_row(it["album"]) for it in page["items"]]
        return {"items": items, "next": _next_offset(page)}

    def context_tracks(self, context_uri: str, offset: int = 0) -> dict:
        """The songs of an album, a playlist or Liked Songs, in order. Liked Songs comes a page at a time (it can
        run to thousands), from offset; next: where its next page starts, or None. The others come whole."""
        kind, cid = context_uri.split(":")[1:3]
        next_offset = None
        try:
            if context_uri.endswith(":collection"):
                page = self.spotify.current_user_saved_tracks(limit=PAGE, offset=offset)
                found, next_offset = [it["track"] for it in page["items"] if it.get("track")], _next_offset(page)
            elif kind == "album":
                found = self._pages(self.spotify.album_tracks(cid, limit=50))
            else:
                found = self._playlist_tracks(cid)
        except spotipy.SpotifyException as e:
            if e.http_status in (403, 404):
                # Spotify lists the songs only of playlists you own or collaborate on; the playlist still plays.
                raise AppError(
                    403, "Spotify doesn't list this playlist's songs. Play it from the start instead."
                ) from e
            raise AppError(502, f"Spotify error: {e.msg}") from e
        except SPOTIFY_ERRORS as e:
            raise AppError(502, f"Spotify error: {e}") from e
        tracks = [
            {
                "uri": track["uri"],
                "name": track["name"],
                "artists": ", ".join(a["name"] for a in track["artists"]),
                "duration_ms": track["duration_ms"],
                # Album songs come without their album; the page shows the album's own cover for them.
                "image": _image(track["album"]) if track.get("album") else None,
            }
            for track in found
        ]
        return {"tracks": tracks, "next": next_offset}

    def track(self, track_id: str) -> dict:
        track = self._call(self.spotify.track, track_id)
        return {
            "artists": [a["name"] for a in track["artists"]],
            "name": track["name"],
            "album": track["album"]["name"],
            "duration_ms": track["duration_ms"],
        }

    def play_pause(self):
        playback = self._call(self.spotify.current_playback)
        if (playback or {}).get("is_playing"):
            self._call(self.spotify.pause_playback)
        elif not playback and self.last_played:
            self._resume_last()
        else:
            self._start()
        self._changed()

    def _resume_last(self):
        """No session left (a long pause): start the last song again where it stopped, on its speaker."""
        last, context = self.last_played["result"], self.last_played["context"]
        uri = f"spotify:track:{last['track']['id']}"
        # Within its album or playlist, the next song follows as before; other contexts can't start at a track.
        where = (
            {"context_uri": context, "offset": {"uri": uri}}
            if context and context.split(":")[1] in ("album", "playlist")
            else {"uris": [uri]}
        )
        device_id = (last["device"] or {}).get("id")
        self._start(device_id, position_ms=last["progress_ms"], **where)

    def skip(self, forward: bool):
        if forward:
            self._call(self.spotify.next_track)
        else:
            try:
                self.spotify.previous_track()
            except spotipy.SpotifyException as e:
                # No song before this one (the first of an album or playlist): Spotify refuses with 403 where its
                # own app restarts the song, so do that.
                if e.http_status != 403:
                    raise AppError(502, f"Spotify error: {e.msg}") from e
                self._call(self.spotify.seek_track, 0)
            except SPOTIFY_ERRORS as e:
                raise AppError(502, f"Spotify error: {e}") from e
        self._changed()

    def seek(self, position_ms: int):
        self._call(self.spotify.seek_track, position_ms)
        self._changed()

    def set_volume(self, percent: int):
        self._call(self.spotify.volume, percent)
        self._changed()

    def transfer(self, device_id: str):
        self._call(self.spotify.transfer_playback, device_id, force_play=True)
        # With nothing playing, Spotify accepts the transfer but may not make the speaker active; play there later.
        self.transferred = device_id
        self._changed()
