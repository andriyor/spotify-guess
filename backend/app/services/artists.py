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
HEADERS = {"User-Agent": "spotify-guess/0.1 ( https://github.com/andriyor/spotify-guess )"}
MIN_INTERVAL_S = 1.0
TIMEOUT = 8
CACHE_SIZE = 500
TOP = 3


def distinct_genres(genres: list[str]) -> list[str]:
    """Drop a broad genre that a narrower one already names: "rock" beside "progressive rock". Whole words only, so
    "electronic" stays beside "electronica"."""
    return [g for g in genres if not any(other.casefold().endswith(f" {g.casefold()}") for other in genres)]


TRIES = 3


def album_links(relations: list[dict]) -> dict[str, str]:
    """The album's links worth reading, from MusicBrainz's url-rels: AllMusic (reviews of nearly every album), the
    BBC Music review (well written, for albums up to about 2013), RateYourMusic (community ratings) and English
    Wikipedia (background and reception)."""
    links = {}
    for r in relations:
        url = (r.get("url") or {}).get("resource", "")
        if r.get("type") == "allmusic":
            links.setdefault("allmusic", url)
        elif r.get("type") == "review" and "bbc.co.uk/music/reviews/" in url:
            links.setdefault("bbc", url)
        elif "rateyourmusic.com/release/" in url:  # listed among "other databases"
            links.setdefault("rateyourmusic", url)
        elif r.get("type") == "wikipedia" and url.startswith("https://en.wikipedia.org/"):
            links["wikipedia"] = url  # a direct English article beats the Wikidata redirect
        elif r.get("type") == "wikidata" and (qid := url.rstrip("/").rsplit("/", 1)[-1]).startswith("Q"):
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

    def _get(self, path: str, **params) -> dict:
        for attempt in range(TRIES):
            with self.lock:  # keeps requests a second apart even when several pages ask at once
                wait = self.last_call + MIN_INTERVAL_S - self.clock()
                if wait > 0:
                    self.sleep(wait)
                self.last_call = self.clock()
                r = self.http.get(
                    f"{MUSICBRAINZ}{path}", params={**params, "fmt": "json"}, headers=HEADERS, timeout=TIMEOUT
                )
                if r.status_code == 503:
                    # MusicBrainz is busy or rate limiting, often twice in a row: back off 2, then 4 seconds,
                    # and hold every other request (other artists, other pages) back as long.
                    self.last_call += MIN_INTERVAL_S * (2**attempt * 2 - 1)
            if r.status_code != 503 or attempt == TRIES - 1:
                break
        r.raise_for_status()
        return r.json()

    def artist(self, name: str) -> dict | None:
        """Genres (top three by votes), type, where from, active years and band members.

        {} if MusicBrainz doesn't know the artist, None if the lookup failed (not cached, so asking again retries).
        """
        key = normalize(name)
        if (hit := self.cache.get(key)) is not MISS:
            return hit
        try:
            query = 'artist:"{}"'.format(name.replace("\\", "\\\\").replace('"', '\\"'))
            found = self._get("/artist/", query=query, limit=5)["artists"]
            # Only an exact name match: a near miss would show another band's facts.
            match = next((a for a in found if normalize(a["name"]) == key and a.get("score", 0) >= 90), None)
            info = {}
            if match:
                a = self._get(f"/artist/{match['id']}", inc="genres+artist-rels")
                ranked = sorted(a.get("genres", []), key=lambda g: -g.get("count", 0))
                life = a.get("life-span") or {}
                info = {
                    "genres": distinct_genres([g["name"] for g in ranked[:TOP]]),  # not refilled: fewer, shorter chips
                    "type": a.get("type"),  # "Group", "Person", ...
                    "area": (a.get("area") or {}).get("name"),
                    "begin_area": (a.get("begin-area") or {}).get("name"),
                    "begin": life.get("begin"),
                    "end": life.get("end"),
                    "ended": bool(life.get("ended")),
                    "musicbrainz_url": f"https://musicbrainz.org/artist/{match['id']}",
                    "members": [
                        {
                            "name": r["artist"]["name"],
                            "begin": r.get("begin"),
                            "end": r.get("end"),
                            "ended": bool(r.get("ended")),
                        }
                        for r in a.get("relations", [])
                        if r.get("type") == "member of band" and r.get("direction") == "backward"
                    ],
                }
        except requests.RequestException, KeyError, ValueError:
            return None
        self.cache.put(key, info)
        return info

    def album(self, artist: str, album: str) -> dict | None:
        """{"genres", "links"}: the album's top three genres by votes, more telling than the artist's when their albums
        differ, and its links worth reading (album_links).

        Empty if MusicBrainz doesn't know the album (show the artist's genres instead), None if the lookup failed (not
        cached, so asking again retries). The album's title is matched without Spotify's "(Deluxe Edition)" or
        "- Remastered", and only exactly, so a compilation or a namesake lends nothing.
        """
        title = clean_title(album)
        key = f"{normalize(artist)}:{normalize(title)}"
        if (hit := self.album_cache.get(key)) is not MISS:
            return hit
        escape = lambda s: s.replace("\\", "\\\\").replace('"', '\\"')  # noqa: E731
        try:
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
        except requests.RequestException, KeyError, ValueError:
            return None
        self.album_cache.put(key, info)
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
        r = self.http.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        r.raise_for_status()
        return r.json()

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
