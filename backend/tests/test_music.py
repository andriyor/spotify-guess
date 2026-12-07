import re

import pytest
import spotipy

from app.errors import AppError
from app.schemas import CONTEXT_URI
from app.services import music
from app.services.music import SpotifyMusic

PID = "p" * 22


def track(n):
    return {
        "type": "track",
        "name": f"T{n}",
        "uri": f"spotify:track:{n}",
        "artists": [{"name": "A"}],
        "album": {"images": []},
    }


class FakeSp:
    def __init__(self, items=None, forbidden=False, spotify_owned=False):
        self.items, self.forbidden, self.played, self.current = items or [], forbidden, [], None
        self.spotify_owned = spotify_owned

    devs = [
        {"id": "phone", "name": "iPhone", "type": "Smartphone"},
        {"id": "pi", "name": "Kitchen speaker", "type": "Speaker", "is_active": True},
        {"id": "tv", "name": "TV", "type": "TV", "is_restricted": True},
        {"id": None, "name": "Hidden", "type": "Speaker", "is_restricted": True},
    ]

    def devices(self):
        return {"devices": self.devs}

    def playlist(self, pid, fields=None):
        if self.spotify_owned:
            raise spotipy.SpotifyException(404, -1, "Resource not found")
        return {"name": "List"}

    def playlist_items(self, pid, limit, additional_types):
        if self.forbidden:
            raise spotipy.SpotifyException(403, -1, "Forbidden")
        return {"items": self.items[:2], "next": "page2" if len(self.items) > 2 else None}

    def next(self, page):
        return {"items": self.items[2:], "next": None}

    def start_playback(self, device_id=None, uris=None, context_uri=None):
        self.device_used = device_id
        self.played.append(uris[0] if uris else context_uri)
        if context_uri:
            self.current = {
                "item": track(9),
                "context": {"uri": context_uri},
                "device": {"id": "pi"},
                "progress_ms": 300,
            }

    def transfer_playback(self, device_id, force_play):
        pass

    def shuffle(self, state, device_id):
        assert state is True

    def current_playback(self):
        return self.current


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    monkeypatch.setattr(music.time, "sleep", lambda s: None)


def test_random_mode_reads_all_pages_and_never_repeats_until_exhausted():
    items = [{"item": track(1)}, {"track": track(2)}, {"item": track(3), "is_local": False}, {"item": None}]
    sp = FakeSp(items)
    m = SpotifyMusic(sp)
    assert m.load(PID) == "List"
    names = {m.next_track()["name"] for _ in range(3)}
    assert names == {"T1", "T2", "T3"}
    assert len(sp.played) == 3
    m.next_track()  # refills queue after all were played


def test_unreadable_playlist_falls_back_to_spotify_shuffle():
    sp = FakeSp(forbidden=True)
    m = SpotifyMusic(sp)
    m.load(PID)
    assert m.next_track()["name"] == "T9"
    assert sp.played == [f"spotify:playlist:{PID}"]


def test_spotify_owned_playlist_plays_via_shuffle():
    sp = FakeSp(spotify_owned=True)
    m = SpotifyMusic(sp)
    assert m.load(PID) == "Spotify playlist"
    assert m.next_track()["name"] == "T9"
    assert sp.played == [f"spotify:playlist:{PID}"]


def test_empty_playlist_and_missing_device():
    with pytest.raises(AppError) as e:
        SpotifyMusic(FakeSp([{"item": {"type": "episode"}}])).load(PID)
    assert e.value.status == 400
    sp = FakeSp([{"item": track(1)}])
    # nothing picked, and the only active device can't be controlled
    sp.devs = [{**d, "is_active": d["id"] == "tv"} for d in sp.devs]
    m = SpotifyMusic(sp)
    m.load(PID)
    with pytest.raises(AppError) as e:
        m.next_track()
    assert e.value.status == 409 and "Pick a speaker" in e.value.detail


def test_device_list_and_selection():
    sp = FakeSp([{"item": track(1)}])
    m = SpotifyMusic(sp)
    assert [d["id"] for d in m.devices()] == ["phone", "pi", "tv"]  # no-id devices are dropped
    m.load(PID)
    m.next_track()
    assert sp.device_used == "pi"  # default: the active device
    with pytest.raises(AppError) as e:
        m.select("tv")
    assert e.value.status == 400
    with pytest.raises(AppError) as e:
        m.select("gone")
    assert e.value.status == 404
    assert m.select("phone") == "iPhone"
    m.next_track()
    assert sp.device_used == "phone"
    sp.devs = [d for d in sp.devs if d["id"] != "phone"]  # phone app closed
    with pytest.raises(AppError) as e:
        m.next_track()
    assert e.value.status == 404 and "iPhone is offline" in e.value.detail


class PlaybackSp:
    def __init__(self, playback):
        self.playback = playback

    def current_playback(self):
        return self.playback


def test_now_playing_track():
    item = {
        "id": "x" * 22,
        "name": "T",
        "artists": [{"name": "A"}, {"name": "B"}],
        "album": {"name": "Al", "images": [{"url": "img"}], "release_date": "2001-04-23"},
        "duration_ms": 9000,
    }
    playback = SpotifyMusic(
        PlaybackSp({"is_playing": True, "progress_ms": 1234, "device": {"id": "pi", "name": "Pi"}, "item": item})
    ).now_playing()
    assert playback["track"]["year"] == "2001"
    assert (
        playback["track"]["artists"] == ["A", "B"]
        and playback["progress_ms"] == 1234
        and playback["device"] == {"id": "pi", "name": "Pi", "type": "", "volume_percent": None}  # no volume support
    )
    speaker = {"id": "pi", "name": "Pi", "volume_percent": 40, "supports_volume": True}
    assert SpotifyMusic(PlaybackSp({"device": speaker})).now_playing()["device"]["volume_percent"] == 40


def test_now_playing_podcast_or_nothing_has_no_track():
    assert (
        SpotifyMusic(PlaybackSp({"currently_playing_type": "episode", "item": {"id": "e"}})).now_playing()["track"]
        is None
    )
    assert SpotifyMusic(PlaybackSp(None)).now_playing() == {
        "is_playing": False,
        "progress_ms": 0,
        "device": None,
        "track": None,
    }


class CountingSp(PlaybackSp):
    def __init__(self):
        super().__init__({"is_playing": True, "progress_ms": 0})
        self.calls = 0

    def current_playback(self):
        self.calls += 1
        return super().current_playback()

    def seek_track(self, ms):
        pass


def test_now_playing_is_shared_for_two_seconds_and_refreshed_after_a_control():
    sp, t = CountingSp(), [0.0]
    m = SpotifyMusic(sp, clock=lambda: t[0])
    m.now_playing()
    t[0] = 1.9
    m.now_playing()
    assert sp.calls == 1
    t[0] = 2.0
    m.now_playing()
    assert sp.calls == 2
    m.seek(1000)  # the page refreshes right after a control and must see the new state
    m.now_playing()
    assert sp.calls == 3


class ResumeSp(PlaybackSp):
    def start_playback(self, **kwargs):
        self.started = kwargs


def test_long_pause_keeps_the_last_song_and_play_resumes_it():
    item = {
        "id": "t" * 22,
        "name": "T",
        "artists": [{"name": "A"}],
        "album": {"name": "Al", "images": []},
        "duration_ms": 9000,
    }
    sp = ResumeSp(
        {
            "is_playing": True,
            "progress_ms": 4000,
            "device": {"id": "pi", "name": "Pi"},
            "item": item,
            "context": {"uri": "spotify:album:al"},
        }
    )
    m = SpotifyMusic(sp)
    m.now_playing()
    sp.playback = None  # Spotify dropped the paused session
    m._changed()
    playback = m.now_playing()
    assert playback["track"]["name"] == "T" and playback["is_playing"] is False and playback["progress_ms"] == 4000
    m.play_pause()
    assert sp.started == {
        "device_id": "pi",
        "position_ms": 4000,
        "context_uri": "spotify:album:al",
        "offset": {"uri": "spotify:track:" + "t" * 22},
    }


def hit(name, album, date, album_type="album", ms=185_000, artist="The Beatles"):
    return {
        "name": name,
        "uri": f"spotify:track:{album}",
        "duration_ms": ms,
        "artists": [{"name": artist}],
        "album": {
            "id": album,
            "name": album,
            "release_date": date,
            "album_type": album_type,
            "uri": f"spotify:album:{album}",
        },
    }


ABBEY_ROAD = hit("Here Comes The Sun - Remastered 2009", "Abbey Road (Remastered 2009)", "1969-09-26")
FOUND = [
    ABBEY_ROAD,
    hit("Here Comes The Sun - Remastered 2009", "The Beatles 1967 - 1970", "1973-04-02", "compilation"),
    hit("Here Comes The Sun / The Inner Light", "Love", "2006-11-17", "compilation", ms=240_000),
    hit("Here Comes The Sun - 2019 Mix", "Abbey Road (Super Deluxe Edition)", "2019-09-27"),
    hit("Here Comes The Sun - Take 9", "Abbey Road (Super Deluxe Edition)", "2019-09-27"),
]


def test_original_of_a_compilation_track_is_the_studio_album():
    from app.services.music import pick_original

    playing = FOUND[1]
    assert pick_original(playing, FOUND)["album"] == "Abbey Road (Remastered 2009)"


def test_original_is_none_when_it_is_the_one_playing_and_ignores_other_recordings():
    from app.services.music import pick_original

    assert pick_original(ABBEY_ROAD, FOUND) is None
    # A 2019 mix playing: takes and mixes don't count, but the original album does.
    assert pick_original(FOUND[3], FOUND)["album"] == "Abbey Road (Remastered 2009)"
    live = hit("Wish You Were Here - Live", "Pulse (Live)", "1995-05-29", artist="Pink Floyd")
    assert (
        pick_original(hit("Wish You Were Here", "Wish You Were Here 50", "2025-12-12", artist="Pink Floyd"), [live])
        is None
    )


def test_no_original_for_a_lead_single_the_same_year_and_live_in_a_title_is_not_a_live_version():
    from app.services.music import pick_original

    def souls(album, date, kind="single"):
        return hit("Live For You", album, date, kind, ms=210_320, artist="Thee Sacred Souls")

    playing = souls("Got a Story to Tell", "2024-10-04", "album")
    found = [souls("Live For You", "2024-07-31"), souls("Waiting on the Right Time", "2024-09-10"), playing]
    assert pick_original(playing, found) is None  # same recording, singles out months before the album
    # A year later on a compilation, the first single counts, though it and the song say "Live".
    best_of = souls("Best Of", "2027-01-01", "compilation")
    assert pick_original(best_of, found)["album"] == "Live For You"


class OriginalSp:
    def __init__(self):
        self.searches = 0

    def track(self, track_id):
        return FOUND[1]

    def search(self, q, type, limit):
        self.searches += 1
        assert q == 'track:"Here Comes The Sun" artist:"The Beatles"' and limit == 10
        return {"tracks": {"items": FOUND}}


def test_original_is_looked_up_once():
    sp = OriginalSp()
    m = SpotifyMusic(sp)
    assert m.original("x" * 22)["uri"] == "spotify:track:Abbey Road (Remastered 2009)"
    m.original("x" * 22)
    assert sp.searches == 1


def test_original_of_a_mix_is_the_first_release_of_that_mix():
    from app.services.music import pick_original

    def z7(name, album, date, ms, album_type="album"):
        return hit(name, album, date, album_type, ms=ms, artist="Zero 7")

    playing = z7("Destiny - Extended Mix", "Simple Things", "2004-12-21", 337800)
    found = [
        z7("Destiny - Live for iTunes", "Destiny live", "2001", 224346, "single"),
        z7("Destiny - Edit", "Destiny edit", "2001-07-30", 228933, "single"),
        z7("Destiny - Extended Mix", "Destiny", "2001-07-30", 337800, "single"),
        z7("Destiny - Photek Remix", "Simple Things (Remixes)", "2003-01-23", 432251),
        playing,
    ]
    assert pick_original(playing, found)["album"] == "Destiny"


def test_release_of_a_named_demo_is_the_demo_and_a_plain_title_the_studio_one():
    from app.services.music import pick_release

    def kinks(name, album, date, album_type="album"):
        return hit(name, album, date, album_type, artist="The Kinks")

    found = [
        kinks("I Go to Sleep - Live", "Live at the BBC", "1995-01-01"),
        kinks("I Go To Sleep - Demo", "Kinda Kinks (Deluxe)", "2011-03-28"),
        kinks("I Go To Sleep - Demo", "The Anthology", "2014-11-10", "compilation"),
    ]
    assert pick_release("I Go to Sleep (Demo)", "The Kinks", found)["album"] == "Kinda Kinks (Deluxe)"
    assert pick_release("I Go to Sleep", "The Kinks", found) is None  # no studio recording
    assert pick_release("Here Comes the Sun", "The Beatles", FOUND)["album"] == "Abbey Road (Remastered 2009)"


def test_find_is_looked_up_once_and_searches_for_the_version():
    class Sp:
        queries = []

        def search(self, q, type, limit):
            self.queries.append(q)
            return {"tracks": {"items": []}}

    sp = Sp()
    m = SpotifyMusic(sp)
    assert m.find("I Go to Sleep (Demo)", "The Kinks") is None
    m.find("I Go to Sleep (Demo)", "The Kinks")
    assert sp.queries == ['track:"I Go to Sleep" artist:"The Kinks" demo']


class LibrarySp(FakeSp):
    albums_forbidden = False

    def current_user_playlists(self, limit, offset=0):
        if offset:  # the second and last page
            return {
                "items": [{"uri": "spotify:playlist:q", "name": "Old", "images": []}],
                "offset": offset,
                "next": None,
            }
        return {
            "offset": 0,
            "next": "page2",
            "items": [
                {"uri": "spotify:playlist:p", "name": "Mine", "images": [], "owner": {"display_name": "Me"}},
                None,
            ],
        }

    def current_user_saved_albums(self, limit, offset=0):
        if self.albums_forbidden:
            raise spotipy.SpotifyException(403, -1, "Insufficient client scope")
        album = {"uri": "spotify:album:a", "name": "LP", "images": [{"url": "big"}, {"url": "small"}]}
        return {"items": [{"album": {**album, "artists": [{"name": "A"}, {"name": "B"}]}}]}

    def album_tracks(self, album_id, limit):
        return {"items": [{**track(1), "duration_ms": 1000}], "next": None}

    def me(self):
        return {"id": "me1"}

    def current_user_saved_tracks(self, limit, offset=0):
        return {
            "items": [{"track": {**track(2 + offset), "duration_ms": 2000}}, {"track": None}],
            "offset": offset,
            "next": "more" if offset == 0 else None,
        }


def test_library_lists_playlists_and_albums_and_tolerates_an_old_login():
    sp = LibrarySp()
    lib = SpotifyMusic(sp).library()
    assert lib["playlists"] == [
        {"uri": "spotify:user:me1:collection", "name": "Liked Songs", "image": None, "by": None},
        {"uri": "spotify:playlist:p", "name": "Mine", "image": None, "by": "Me"},
    ]
    assert lib["albums"] == [{"uri": "spotify:album:a", "name": "LP", "image": "small", "by": "A, B"}]
    assert lib["playlists_next"] == 50 and lib["albums_next"] is None
    assert SpotifyMusic(sp).library_page("playlists", 50) == {
        "items": [{"uri": "spotify:playlist:q", "name": "Old", "image": None, "by": None}],
        "next": None,
    }
    sp.albums_forbidden = True  # token from before user-library-read was asked for: no albums, no Liked Songs
    lib = SpotifyMusic(sp).library()
    assert lib["albums"] is None and [p["name"] for p in lib["playlists"]] == ["Mine"]


def test_liked_songs_tracks_and_address():
    m = SpotifyMusic(LibrarySp())
    assert m.context_tracks("spotify:user:me1:collection") == {
        "tracks": [{"uri": "spotify:track:2", "name": "T2", "artists": "A", "duration_ms": 2000, "image": None}],
        "next": 50,
    }
    assert m.context_tracks("spotify:user:me1:collection", 50)["next"] is None  # the last page
    assert re.match(CONTEXT_URI, "spotify:user:me1:collection")
    assert re.match(CONTEXT_URI, f"spotify:playlist:{PID}")
    assert not re.match(CONTEXT_URI, "spotify:user:me1:collection:x")


def test_context_tracks_of_an_album_and_an_unlistable_playlist():
    m = SpotifyMusic(LibrarySp())
    assert m.context_tracks("spotify:album:a") == {
        "tracks": [{"uri": "spotify:track:1", "name": "T1", "artists": "A", "duration_ms": 1000, "image": None}],
        "next": None,  # albums and playlists come whole
    }
    with pytest.raises(AppError) as e:
        SpotifyMusic(LibrarySp(forbidden=True)).context_tracks(f"spotify:playlist:{PID}")
    assert e.value.status == 403


class FirstSongSp:
    def __init__(self):
        self.seeks = []

    def previous_track(self):
        raise spotipy.SpotifyException(403, -1, "Player command failed: Restriction violated")

    def seek_track(self, position_ms):
        self.seeks.append(position_ms)


def test_previous_on_the_first_song_restarts_it():
    sp = FirstSongSp()
    SpotifyMusic(sp).skip(forward=False)
    assert sp.seeks == [0]


class NoActiveSp(FakeSp):
    """Spotify with no active device: playback without a device_id has nowhere to go."""

    def start_playback(self, device_id=None, uris=None, context_uri=None, offset=None):
        if device_id is None:
            raise spotipy.SpotifyException(404, -1, "Player command failed: No active device found")
        self.device_used, self.offset, self.uris = device_id, offset, uris


def test_play_in_context_with_no_active_device():
    sp = NoActiveSp()
    sp.devs = [FakeSp.devs[1], FakeSp.devs[2]]  # one usable speaker (the TV is restricted): play there
    SpotifyMusic(sp).play_in_context("spotify:album:a", "spotify:track:t")
    assert sp.device_used == "pi" and sp.offset == {"uri": "spotify:track:t"}

    sp.devs = FakeSp.devs  # two usable: don't guess
    with pytest.raises(AppError) as e:
        SpotifyMusic(sp).play_in_context("spotify:album:a")
    assert e.value.status == 409 and "speaker" in e.value.detail


def test_play_after_keeps_the_way_back_like_browser_history():
    sp = NoActiveSp()
    sp.devs = [FakeSp.devs[1]]
    m = SpotifyMusic(sp)
    m.play_after("a", "demo")  # Sia's song -> "Cover of" The Kinks' demo
    assert sp.uris == ["a", "demo"] and sp.offset == {"position": 1}
    m.play_after("demo", "x")  # the demo -> "Covered by" another cover: Previous still reaches Sia's song
    assert sp.uris == ["a", "demo", "x"] and sp.offset == {"position": 2}
    m.play_after("demo", "y")  # back on the demo, another cover replaces what came after it
    assert sp.uris == ["a", "demo", "y"]
    m.play_after("y", "a")  # back to the first song from a row: it's in the trail twice, played by position
    assert sp.uris == ["a", "demo", "y", "a"] and sp.offset == {"position": 3}
    m.play_after("b", "c")  # a song not in the trail (played from elsewhere) starts a new one
    assert sp.uris == ["b", "c"]


def test_previous_goes_from_a_cover_of_a_cover_back_to_the_first_song():
    sia = "spotify:track:sia-i-go-to-sleep"
    kinks = "spotify:track:kinks-i-go-to-sleep-demo"
    anika = "spotify:track:anika-i-go-to-sleep"
    sp = NoActiveSp()
    sp.devs = [FakeSp.devs[1]]
    m = SpotifyMusic(sp)

    m.play_after(sia, kinks)  # on Sia's song, "Cover of": The Kinks' demo
    m.play_after(kinks, anika)  # on the demo, "Covered by": Anika

    # Spotify plays the list from the offset; Previous steps back through what's before it.
    playing = sp.offset["position"]
    assert sp.uris[playing] == anika
    assert sp.uris[playing - 1 :: -1] == [kinks, sia]


class IdleSp(NoActiveSp):
    """No session at all: a transfer is accepted but leaves no speaker active, as Spotify does when nothing plays."""

    def current_playback(self):
        return None

    def transfer_playback(self, device_id, force_play=False):
        pass

    def start_playback(self, device_id=None, uris=None, context_uri=None, offset=None, position_ms=None):
        if device_id not in (None, "pi", "phone"):
            raise spotipy.SpotifyException(404, -1, "Not found")  # a speaker that's gone
        super().start_playback(device_id, uris, context_uri, offset)


def test_play_pause_with_no_active_device_uses_the_picked_speaker():
    sp = IdleSp()
    m = SpotifyMusic(sp)
    with pytest.raises(AppError) as e:  # two usable speakers, none picked: don't guess
        m.play_pause()
    assert e.value.status == 409
    m.transfer("phone")
    m.play_pause()
    assert sp.device_used == "phone"


def test_resume_on_a_gone_speaker_falls_back_to_the_only_one():
    sp = IdleSp()
    sp.devs = [FakeSp.devs[1]]
    m = SpotifyMusic(sp)
    m.last_played = {"result": {"track": {"id": "t"}, "device": {"id": "old"}, "progress_ms": 5}, "context": None}
    m.play_pause()
    assert sp.device_used == "pi"
