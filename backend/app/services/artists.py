"""Artist facts and genres from MusicBrainz, and genre descriptions from Wikipedia.

Spotify no longer returns genres to development-mode apps, so these come from open sources.
"""

import threading
import time
from urllib.parse import quote

import requests

from app.services.cache import MISS, Cache, Store
from app.services.text import clean_title, normalize

MUSICBRAINZ = "https://musicbrainz.org/ws/2"
# MusicBrainz asks every client for at most one request per second and a User-Agent in exactly the form
# "Name/version ( contact )"; without the version it answers 503.
HEADERS = {"User-Agent": "listen-closer/0.1 ( https://github.com/andriyor/spotify-guess )"}
MIN_INTERVAL_S = 1.0
TIMEOUT = 8
CACHE_SIZE = 500
TOP = 3


def distinct_genres(genres: list[str]) -> list[str]:
    """Drop a broad genre that a narrower one already names: "rock" beside "progressive rock". Whole words only, so
    "electronic" stays beside "electronica"."""
    return [g for g in genres if not any(other.casefold().endswith(f" {g.casefold()}") for other in genres)]


# MusicBrainz sheds load at random when busy (about half its answers a 503 on a bad day, "search-shed" mostly), so
# a few quick retries get through where a long backoff doesn't: six tries leave about 1 in 60 failing.
TRIES = 6
MAX_RETRY_AFTER_S = 10
FAILED_FOR_S = 60


def retry_after(response) -> float:
    """Seconds a 503 asks to wait (its Retry-After, which MusicBrainz sends as whole seconds), else one."""
    try:
        return min(max(float(response.headers.get("Retry-After", MIN_INTERVAL_S)), MIN_INTERVAL_S), MAX_RETRY_AFTER_S)
    except AttributeError, TypeError, ValueError:
        return MIN_INTERVAL_S


def album_links(relations: list[dict]) -> dict[str, str]:
    """The album's links worth reading, from MusicBrainz's url-rels: AllMusic (reviews of nearly every album), the
    BBC Music review (well written, for albums up to about 2013), RateYourMusic (community ratings) and English
    Wikipedia (background and reception)."""
    links = {}
    for relation in relations:
        url = (relation.get("url") or {}).get("resource", "")
        if relation.get("type") == "allmusic":
            links.setdefault("allmusic", url)
        elif relation.get("type") == "review" and "bbc.co.uk/music/reviews/" in url:
            links.setdefault("bbc", url)
        elif "rateyourmusic.com/release/" in url:  # listed among "other databases"
            links.setdefault("rateyourmusic", url)
        elif relation.get("type") == "wikipedia" and url.startswith("https://en.wikipedia.org/"):
            links["wikipedia"] = url  # a direct English article beats the Wikidata redirect
        elif relation.get("type") == "wikidata" and (qid := url.rstrip("/").rsplit("/", 1)[-1]).startswith("Q"):
            # Wikidata redirects to the item's English Wikipedia article, so no request is needed to find it.
            # shortcut: an item without an English article lands on a Wikidata error page; look it up if that shows.
            links.setdefault("wikipedia", f"https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/{qid}")
    return links


class MusicBrainz:
    def __init__(
        self,
        session: requests.Session | None = None,
        sleep=time.sleep,
        clock=time.monotonic,
        store: Store | None = None,
    ):
        self.http = session or requests.Session()
        self.sleep, self.clock = sleep, clock
        self.lock = threading.Lock()
        self.last_call = -MIN_INTERVAL_S
        self.cache = Cache("artist-v2", CACHE_SIZE, store)  # v2: broad genres dropped
        self.album_cache = Cache("album-v3", CACHE_SIZE, store)  # v3: the album's links too, RateYourMusic included
        self.key_locks: dict[str, threading.Lock] = {}
        self.failed_at: dict[str, float] = {}

    def _once(self, cache: Cache, key: str, find):
        """The saved answer, else find() once. Requests for the same artist or album at once (the artist card, the
        genres and a cover row when a song starts) share one MusicBrainz look-up instead of each searching. A failure
        isn't saved, but for FAILED_FOR_S asking again answers None at once rather than queueing more requests on a
        MusicBrainz that's refusing them."""
        if (hit := cache.get(key)) is not MISS:
            return hit
        name = f"{cache.kind}:{key}"
        with self.lock:  # shortcut: one lock per artist or album ever asked for, kept; a few KB per thousand
            key_lock = self.key_locks.setdefault(name, threading.Lock())
        with key_lock:
            if (hit := cache.get(key)) is not MISS:  # the request ahead of this one found it
                return hit
            if self.clock() - self.failed_at.get(name, -FAILED_FOR_S) < FAILED_FOR_S:
                return None
            try:
                value = find()
            except requests.RequestException, KeyError, ValueError:
                self.failed_at[name] = self.clock()
                return None
            self.failed_at.pop(name, None)
            cache.put(key, value)
            return value

    def _get(self, path: str, **params) -> dict:
        for attempt in range(TRIES):
            with self.lock:  # keeps requests a second apart even when several pages ask at once
                wait = self.last_call + MIN_INTERVAL_S - self.clock()
                if wait > 0:
                    self.sleep(wait)
                self.last_call = self.clock()
                response = self.http.get(
                    f"{MUSICBRAINZ}{path}", params={**params, "fmt": "json"}, headers=HEADERS, timeout=TIMEOUT
                )
                if response.status_code == 503:
                    # Busy or rate limiting: wait as long as its Retry-After asks (1 second so far), holding every
                    # other request (other artists, other pages) back as long.
                    self.last_call += retry_after(response) - MIN_INTERVAL_S
            if response.status_code != 503 or attempt == TRIES - 1:
                break
        response.raise_for_status()
        return response.json()

    def artist(self, name: str) -> dict | None:
        """Genres (top three by votes), type, where from, active years and band members.

        {} if MusicBrainz doesn't know the artist, None if the lookup failed (see _once).
        """
        key = normalize(name)
        return self._once(self.cache, key, lambda: self._find_artist(name))

    def _find_artist(self, name: str) -> dict:
        query = 'artist:"{}"'.format(name.replace("\\", "\\\\").replace('"', '\\"'))
        found = self._get("/artist/", query=query, limit=5)["artists"]
        # Only an exact name match: a near miss would show another band's facts.
        match = next((a for a in found if normalize(a["name"]) == normalize(name) and a.get("score", 0) >= 90), None)
        info = {}
        if match:
            artist = self._get(f"/artist/{match['id']}", inc="genres+artist-rels")
            ranked = sorted(artist.get("genres", []), key=lambda g: -g.get("count", 0))
            life = artist.get("life-span") or {}
            info = {
                "genres": distinct_genres([g["name"] for g in ranked[:TOP]]),  # not refilled: fewer, shorter chips
                "type": artist.get("type"),  # "Group", "Person", ...
                "area": (artist.get("area") or {}).get("name"),
                "begin_area": (artist.get("begin-area") or {}).get("name"),
                "begin": life.get("begin"),
                "end": life.get("end"),
                "ended": bool(life.get("ended")),
                "musicbrainz_url": f"https://musicbrainz.org/artist/{match['id']}",
                "members": [
                    {
                        "name": relation["artist"]["name"],
                        "begin": relation.get("begin"),
                        "end": relation.get("end"),
                        "ended": bool(relation.get("ended")),
                    }
                    for relation in artist.get("relations", [])
                    if relation.get("type") == "member of band" and relation.get("direction") == "backward"
                ],
            }
        return info

    def album(self, artist: str, album: str) -> dict | None:
        """{"genres", "links"}: the album's top three genres by votes, more telling than the artist's when their albums
        differ, and its links worth reading (album_links).

        Empty if MusicBrainz doesn't know the album (show the artist's genres instead), None if the lookup failed (see
        _once). The album's title is matched without Spotify's "(Deluxe Edition)" or
        "- Remastered", and only exactly, so a compilation or a namesake lends nothing.
        """
        title = clean_title(album)
        key = f"{normalize(artist)}:{normalize(title)}"
        return self._once(self.album_cache, key, lambda: self._find_album(artist, title))

    def _find_album(self, artist: str, title: str) -> dict:
        escape = lambda s: s.replace("\\", "\\\\").replace('"', '\\"')  # noqa: E731
        found = self._get(
            "/release-group/", query=f'releasegroup:"{escape(title)}" AND artist:"{escape(artist)}"', limit=5
        )["release-groups"]
        same = [
            g
            for g in found
            if normalize(g["title"]) == normalize(title)
            and any(normalize(c.get("name", "")) == normalize(artist) for c in g.get("artist-credit", []))
        ]
        # A title can be an album, a later single and a live or compilation release: the plain album, earliest.
        match = min(
            same,
            key=lambda g: (
                bool(g.get("secondary-types")),
                g.get("primary-type") != "Album",
                g.get("first-release-date") or "9999",
            ),
            default=None,
        )
        info = {"genres": [], "links": {}}
        if match:
            group = self._get(f"/release-group/{match['id']}", inc="genres+url-rels")
            ranked = sorted(group.get("genres", []), key=lambda g: -g.get("count", 0))
            info = {
                "genres": distinct_genres([g["name"] for g in ranked[:TOP]]),
                "links": album_links(group.get("relations", [])),
            }
        return info

    def genres(self, artist: str, album: str) -> dict | None:
        """{"genres", "from", "album_links"}: the album's genres when MusicBrainz has them, else the artist's, and
        which ("album", "artist", or None when neither has any), plus the album's links. A failed album lookup falls
        back to the artist too; None only when both lookups failed."""
        found = self.album(artist, album)
        links = (found or {}).get("links", {})
        if found and found["genres"]:
            return {"genres": found["genres"], "from": "album", "album_links": links}
        facts = self.artist(artist)
        if facts is None and found is None:
            return None
        artist_genres = (facts or {}).get("genres", [])
        return {"genres": artist_genres, "from": "artist" if artist_genres else None, "album_links": links}


WIKIDATA = "https://www.wikidata.org/w/api.php"
WIKIPEDIA_SUMMARY = "https://en.wikipedia.org/api/rest_v1/page/summary/"
# A Wikidata hit only counts if its description says it's music: "rock" must not find the stone.
MUSIC_WORDS = ("genre", "music", "style")


class GenreInfo:
    """A genre's short description: Wikidata finds the genre, its English Wikipedia article gives the summary."""

    def __init__(self, session: requests.Session | None = None, store: Store | None = None):
        self.http = session or requests.Session()
        self.cache = Cache("genre", CACHE_SIZE, store)

    def _json(self, url: str, **params) -> dict:
        response = self.http.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        response.raise_for_status()
        return response.json()

    def describe(self, name: str) -> dict | None:
        """{"name", "summary", "url"}, or None when Wikipedia has no article for it. Raises on network errors."""
        key = normalize(name)
        if (hit := self.cache.get(key)) is not MISS:
            return hit
        found = self._json(
            WIKIDATA, action="wbsearchentities", search=name, language="en", type="item", limit=7, format="json"
        )
        item = next(
            (x for x in found.get("search", []) if any(w in (x.get("description") or "").lower() for w in MUSIC_WORDS)),
            None,
        )
        info = None
        if item:
            entity = self._json(
                WIKIDATA,
                action="wbgetentities",
                ids=item["id"],
                props="sitelinks/urls",
                sitefilter="enwiki",
                format="json",
            )
            link = entity["entities"][item["id"]].get("sitelinks", {}).get("enwiki")
            if link:
                page = self._json(WIKIPEDIA_SUMMARY + quote(link["title"].replace(" ", "_"), safe=""))
                if page.get("extract"):
                    info = {"name": name, "summary": page["extract"], "url": link.get("url")}
        self.cache.put(key, info)
        return info
