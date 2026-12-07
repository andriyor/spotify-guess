"""A song's tempo from Deezer's public API (no key): Spotify gives development-mode apps none.

Deezer estimates tempo by analysis, so it is sometimes double or half the felt beat (Massive Attack's "Teardrop"
reads 154 for about 77), and 0 for songs it hasn't analysed.
"""

import requests

from app.services.cache import MISS, Cache, Store
from app.services.text import clean_title, normalize

DEEZER = "https://api.deezer.com"
TIMEOUT = 8
CACHE_SIZE = 500
# A hit this much longer or shorter than the song playing is another recording (a live take, an edit).
MAX_DURATION_DIFF_S = 15
# Deezer has the same recording several times (album, single, compilation), not all of them analysed: try a few.
MAX_TRIES = 3


class Tempo:
    """Looks up and caches the BPM per Spotify track: a Deezer search, then the matching track."""

    def __init__(self, session: requests.Session | None = None, store: Store | None = None):
        self.http = session or requests.Session()
        self.cache = Cache("bpm", CACHE_SIZE, store)

    def get(self, track_id: str, artists: list[str], title: str, duration_ms: int) -> float | None:
        if (hit := self.cache.get(track_id)) is not MISS:
            return hit
        bpm = None
        for deezer_id in self._matches(artists, title, duration_ms / 1000)[:MAX_TRIES]:
            if bpm := self._deezer(f"/track/{deezer_id}").get("bpm") or None:  # 0 means not analysed
                break
        self.cache.put(track_id, bpm)  # a failed request raised above, so it isn't kept
        return bpm

    def _matches(self, artists: list[str], title: str, duration_s: float) -> list[int]:
        """Deezer's tracks for this song: the same artist and title, closest in length first."""
        want_title = normalize(clean_title(title))
        want_artists = {normalize(a) for a in artists}
        hits = [
            hit
            for hit in self._deezer("/search", q=f"{artists[0]} {clean_title(title)}", limit=10).get("data", [])
            if normalize(hit.get("artist", {}).get("name", "")) in want_artists
            and normalize(clean_title(hit.get("title", ""))) == want_title
            and abs(hit.get("duration", 0) - duration_s) <= MAX_DURATION_DIFF_S
        ]
        return [hit["id"] for hit in sorted(hits, key=lambda hit: abs(hit["duration"] - duration_s))]

    def _deezer(self, path: str, **params) -> dict:
        response = self.http.get(f"{DEEZER}{path}", params=params, timeout=TIMEOUT)
        response.raise_for_status()
        data = response.json()
        # Deezer answers its errors, its quota among them, with 200 and an "error" object.
        if "error" in data:
            raise requests.HTTPError(f"Deezer: {data['error'].get('message', 'error')}")
        return data
