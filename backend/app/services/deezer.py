"""How much a song is listened to, from Deezer's public search: Spotify gives development-mode apps no popularity."""

import requests

from app.services.cache import MISS, Cache, Store
from app.services.text import clean_title, normalize

SEARCH = "https://api.deezer.com/search"
TIMEOUT = 8
CACHE_SIZE = 2000


class Deezer:
    def __init__(self, session: requests.Session | None = None, store: Store | None = None):
        self.http = session or requests.Session()
        self.cache = Cache("deezer-rank", CACHE_SIZE, store)

    def rank(self, title: str, artist: str) -> int | None:
        """Deezer's rank (higher is more listened to) of the most listened-to copy of the song by that artist, or
        None if Deezer doesn't have it. Raises on network errors and on Deezer's quota (50 requests per 5 seconds)."""
        key = f"{normalize(artist)}:{normalize(title)}"
        if (hit := self.cache.get(key)) is not MISS:
            return hit
        name = clean_title(title)
        q = f'artist:"{artist.replace('"', "")}" track:"{name.replace('"', "")}"'
        r = self.http.get(SEARCH, params={"q": q, "limit": 25}, timeout=TIMEOUT)
        r.raise_for_status()
        data = r.json()
        if "error" in data:  # Deezer answers 200 with an error body, e.g. over its quota
            raise ValueError(data["error"].get("message", "Deezer error"))
        ranks = [
            t["rank"]
            for t in data.get("data", [])
            # The same song by the same artist, so a namesake doesn't lend its rank.
            if normalize(clean_title(t["title"])) == normalize(name)
            and normalize(t["artist"]["name"]) == normalize(artist)
        ]
        result = max(ranks, default=None)
        self.cache.put(key, result)
        return result
