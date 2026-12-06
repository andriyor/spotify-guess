import pytest

from app.services.deezer import Deezer
from tests.test_genres import Resp


def track(title, artist, rank):
    return {"title": title, "artist": {"name": artist}, "rank": rank}


class Http:
    def __init__(self, data):
        self.data, self.calls = data, []

    def get(self, url, params=None, timeout=None):
        self.calls.append(params["q"])
        return Resp(self.data)


def test_rank_is_the_most_listened_copy_by_that_artist_and_is_cached():
    http = Http(
        {
            "data": [
                track("I Go to Sleep", "Pretenders", 646122),
                track("I Go to Sleep - 2018 Remaster", "Pretenders", 700000),
                track("I Go to Sleep", "Pretenders Tribute Band", 999999),  # a namesake
                track("I Go to Sleep Tonight", "Pretenders", 999999),
            ]
        }
    )
    d = Deezer(http)
    assert d.rank("I Go to Sleep", "Pretenders") == 700000
    assert d.rank("I Go to Sleep", "pretenders") == 700000
    assert http.calls == ['artist:"Pretenders" track:"I Go to Sleep"']


def test_missing_song_is_none_and_a_quota_error_is_raised_not_cached():
    assert Deezer(Http({"data": []})).rank("I Go to Sleep", "Cher") is None
    busy = Http({"error": {"type": "Exception", "message": "Quota limit exceeded", "code": 4}})
    d = Deezer(busy)
    for _ in range(2):
        with pytest.raises(ValueError):
            d.rank("I Go to Sleep", "Sia")
    assert len(busy.calls) == 2
