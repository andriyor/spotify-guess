import pytest
import requests

from app.services.tempo import Tempo


class Resp:
    def __init__(self, data):
        self.data = data

    def raise_for_status(self):
        pass

    def json(self):
        return self.data


class FakeDeezer:
    def __init__(self, hits, bpm):
        self.hits, self.bpm, self.calls = hits, bpm, []

    def get(self, url, params=None, timeout=None):
        self.calls.append(url)
        if url.endswith("/search"):
            return Resp({"data": self.hits})
        return Resp({"id": int(url.rsplit("/", 1)[1]), "bpm": self.bpm[url.rsplit("/", 1)[1]]})


def hit(id, artist, title, duration):
    return {"id": id, "artist": {"name": artist}, "title": title, "duration": duration}


def test_picks_same_song_closest_in_length_and_caches():
    http = FakeDeezer(
        [
            hit(1, "Deftones", "Mascara (Live)", 260),  # the same title once cleaned, but too long: another recording
            hit(2, "Someone Else", "Mascara", 225),
            hit(3, "Deftones", "Mascara", 226),
        ],
        {"1": 70.0, "3": 77.4},
    )
    tempo = Tempo(http)
    assert tempo.get("t1", ["Deftones"], "Mascara - Remastered", 225_000) == 77.4
    assert tempo.get("t1", ["Deftones"], "Mascara - Remastered", 225_000) == 77.4
    assert len(http.calls) == 2  # the second answer came from the cache


def test_no_match_or_unanalysed_is_none():
    assert Tempo(FakeDeezer([hit(1, "Other", "Mascara", 225)], {})).get("t", ["Deftones"], "Mascara", 225_000) is None
    assert (
        Tempo(FakeDeezer([hit(1, "Deftones", "Mascara", 225)], {"1": 0})).get("t", ["Deftones"], "Mascara", 225_000)
        is None
    )


def test_tries_another_copy_when_the_closest_isnt_analysed():
    http = FakeDeezer(
        [hit(1, "Daft Punk", "Get Lucky", 369), hit(2, "Daft Punk", "Get Lucky", 367)], {"1": 0, "2": 116.1}
    )
    assert Tempo(http).get("t", ["Daft Punk"], "Get Lucky", 369_000) == 116.1


def test_deezer_error_object_raises_and_isnt_cached():
    class Quota(FakeDeezer):
        def get(self, url, params=None, timeout=None):
            self.calls.append(url)
            return Resp({"error": {"message": "Quota limit exceeded"}})

    http = Quota([], {})
    tempo = Tempo(http)
    for _ in range(2):
        with pytest.raises(requests.HTTPError):
            tempo.get("t", ["Deftones"], "Mascara", 225_000)
    assert len(http.calls) == 2
