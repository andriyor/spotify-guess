import requests

from app.services.artists import MusicBrainz, distinct_genres


class Resp:
    def __init__(self, data, status=200, headers=None):
        self.data, self.status_code, self.headers = data, status, headers or {}

    def json(self):
        return self.data

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(str(self.status_code))


class FakeHttp:
    def __init__(self, artists, genres=None, fail=False):
        self.artists, self.genres, self.fail, self.calls = artists, genres or [], fail, []

    def get(self, url, params=None, headers=None, timeout=None):
        self.calls.append(url)
        if self.fail:
            raise requests.ConnectionError("offline")
        if url.endswith("/artist/"):
            return Resp({"artists": self.artists})
        return Resp({"genres": self.genres, **getattr(self, "detail", {})})


def make(http):
    t = [0.0]
    slept = []
    g = MusicBrainz(http, sleep=lambda s: (slept.append(s), t.__setitem__(0, t[0] + s)), clock=lambda: t[0])
    return g, slept


def test_top_three_genres_by_votes():
    http = FakeHttp(
        [{"id": "z7", "name": "Zero 7", "score": 100}],
        [
            {"name": "soul", "count": 1},
            {"name": "downtempo", "count": 9},
            {"name": "trip hop", "count": 5},
            {"name": "lounge", "count": 3},
        ],
    )
    g, _ = make(http)
    assert g.artist("Zero 7")["genres"] == ["downtempo", "trip hop", "lounge"]


def test_artist_facts_and_members():
    http = FakeHttp([{"id": "z7", "name": "Zero 7", "score": 100}])
    http.detail = {
        "type": "Group",
        "area": {"name": "United Kingdom"},
        "begin-area": {"name": "London"},
        "life-span": {"begin": "1997", "end": None, "ended": False},
        "relations": [
            {"type": "member of band", "direction": "backward", "artist": {"name": "Henry Binns"}, "begin": "1997"},
            {"type": "member of band", "direction": "forward", "artist": {"name": "A band they joined"}},
            {"type": "producer", "direction": "backward", "artist": {"name": "Not a member"}},
        ],
    }
    info, _ = make(http)
    a = info.artist("Zero 7")
    assert (a["type"], a["area"], a["begin_area"], a["begin"], a["ended"]) == (
        "Group",
        "United Kingdom",
        "London",
        "1997",
        False,
    )
    assert a["members"] == [{"name": "Henry Binns", "begin": "1997", "end": None, "ended": False}]
    assert a["musicbrainz_url"] == "https://musicbrainz.org/artist/z7"


def test_only_an_exact_name_match_counts():
    g, _ = make(FakeHttp([{"id": "x", "name": "Zero 7 Tribute Band", "score": 95}], [{"name": "pop", "count": 1}]))
    assert g.artist("Zero 7") == {}


def test_requests_are_a_second_apart_and_results_cached():
    http = FakeHttp([{"id": "z7", "name": "Zero 7", "score": 100}], [{"name": "downtempo", "count": 1}])
    g, slept = make(http)
    g.artist("Zero 7")
    assert slept == [1.0]  # search, then the artist lookup a second later
    g.artist("zero 7")
    assert len(http.calls) == 2


def test_network_errors_are_not_cached():
    http = FakeHttp([], fail=True)
    g, _ = make(http)
    assert g.artist("Zero 7") is None
    assert g.cache.memory == {}


class AlbumHttp:
    def __init__(self, groups, genres=None, fail=False):
        self.groups, self.genres, self.fail, self.calls = groups, genres or [], fail, []

    def get(self, url, params=None, headers=None, timeout=None):
        self.calls.append((url, params))
        if self.fail:
            raise requests.ConnectionError("offline")
        if url.endswith("/release-group/"):
            return Resp({"release-groups": self.groups})
        return Resp({"genres": self.genres, "relations": getattr(self, "relations", [])})


def group(title, artist, gid="rg"):
    return {"id": gid, "title": title, "artist-credit": [{"name": artist}]}


def test_album_genres_match_the_album_without_spotifys_edition_suffix():
    http = AlbumHttp(
        [group("Kinda Kinks: The Best Of", "The Kinks", "best"), group("Kinda Kinks", "The Kinks", "kk")],
        [{"name": "garage rock", "count": 1}, {"name": "rock", "count": 3}, {"name": "pop rock", "count": 2}],
    )
    g, _ = make(http)
    assert g.album("The Kinks", "Kinda Kinks (Deluxe)")["genres"] == ["pop rock", "garage rock"]  # "rock" in "pop rock"
    assert http.calls[0][1]["query"] == 'releasegroup:"Kinda Kinks" AND artist:"The Kinks"'
    assert http.calls[1][0].endswith("/release-group/kk")  # the exact title, not the compilation
    g.album("the kinks", "Kinda Kinks")
    assert len(http.calls) == 2  # cached


def test_album_genres_prefer_the_studio_album_over_a_namesake_single_or_live_release():
    def rg(gid, kind, extra, date):
        return {**group("Wish You Were Here", "Pink Floyd", gid), "primary-type": kind, "secondary-types": extra,
                "first-release-date": date}  # fmt: skip

    http = AlbumHttp(
        [
            rg("single", "Single", None, "2013-06-14"),
            rg("best-of", "Album", ["Compilation"], "2013"),
            rg("live", "Single", ["Live"], "1995-07-20"),
            rg("studio", "Album", None, "1975-09-12"),
        ],
        [{"name": "art rock", "count": 5}],
    )
    g, _ = make(http)
    assert g.album("Pink Floyd", "Wish You Were Here")["genres"] == ["art rock"]
    assert http.calls[1][0].endswith("/release-group/studio")


def test_album_by_another_artist_gives_no_genres_and_a_failure_isnt_cached():
    g, _ = make(AlbumHttp([group("Destiny", "Destiny's Child")], [{"name": "r&b", "count": 5}]))
    assert g.album("Zero 7", "Destiny") == {"genres": [], "links": {}}
    g, _ = make(AlbumHttp([], fail=True))
    assert g.album("Zero 7", "Simple Things") is None
    assert g.album_cache.memory == {}


from app.services.artists import GenreInfo  # noqa: E402


class WikiHttp:
    def __init__(self, search):
        self.search, self.calls = search, []

    def get(self, url, params=None, headers=None, timeout=None):
        self.calls.append(url)
        params = params or {}
        if params.get("action") == "wbsearchentities":
            return Resp({"search": self.search})
        if params.get("action") == "wbgetentities":
            return Resp(
                {
                    "entities": {
                        params["ids"]: {
                            "sitelinks": {
                                "enwiki": {"title": "Trip hop", "url": "https://en.wikipedia.org/wiki/Trip_hop"}
                            }
                        }
                    }
                }
            )
        assert url.endswith("/page/summary/Trip_hop")
        return Resp({"extract": "Trip hop is a genre from Bristol."})


def test_genre_description_from_wikipedia():
    http = WikiHttp(
        [
            {"id": "Q1", "description": "village in Poland"},
            {"id": "Q205560", "description": "genre of electronic music"},
        ]
    )
    info = GenreInfo(http).describe("trip hop")
    assert info == {
        "name": "trip hop",
        "summary": "Trip hop is a genre from Bristol.",
        "url": "https://en.wikipedia.org/wiki/Trip_hop",
    }


def test_non_music_hits_are_ignored_and_the_miss_is_cached():
    http = WikiHttp([{"id": "Q8063", "description": "naturally occurring solid aggregate of minerals"}])
    g = GenreInfo(http)
    assert g.describe("rock") is None
    g.describe("Rock")
    assert len(http.calls) == 1


def test_a_busy_answer_is_retried():
    class Busy(FakeHttp):
        def get(self, url, params=None, headers=None, timeout=None):
            if len(self.calls) == 0:
                self.calls.append(url)
                return Resp({}, 503)
            return super().get(url, params, headers, timeout)

    http = Busy([{"id": "z7", "name": "Zero 7", "score": 100}], [{"name": "downtempo", "count": 1}])
    g, slept = make(http)
    assert g.artist("Zero 7")["genres"] == ["downtempo"]
    assert slept == [1.0, 1.0]  # the retry waits the second Retry-After asks; the follow-up lookup the usual one


def test_busy_answers_wait_what_retry_after_asks_and_give_up_after_six_tries():
    class Busy(FakeHttp):
        def __init__(self, busy, *a, wait="3"):
            super().__init__(*a)
            self.busy, self.wait = busy, wait

        def get(self, url, params=None, headers=None, timeout=None):
            if len(self.calls) < self.busy:
                self.calls.append(url)
                return Resp({}, 503, {"Retry-After": self.wait})
            return super().get(url, params, headers, timeout)

    zero7 = [{"id": "z7", "name": "Zero 7", "score": 100}], [{"name": "downtempo", "count": 1}]
    g, slept = make(Busy(2, *zero7))
    assert g.artist("Zero 7")["genres"] == ["downtempo"]
    assert slept == [3.0, 3.0, 1.0]  # Retry-After: 3 twice, then the usual second before the look-up
    g, slept = make(Busy(1, *zero7, wait="soon"))
    g.artist("Zero 7")
    assert slept == [1.0, 1.0]  # a Retry-After that isn't a number: one second
    http = Busy(99, *zero7)
    g, _ = make(http)
    assert g.artist("Zero 7") is None and len(http.calls) == 6


def test_broad_genre_is_dropped_beside_a_narrower_one():
    assert distinct_genres(["progressive rock", "psychedelic rock", "rock"]) == ["progressive rock", "psychedelic rock"]
    assert distinct_genres(["Pop", "synth-pop", "dance pop"]) == ["synth-pop", "dance pop"]
    # Whole words only.
    assert distinct_genres(["downtempo", "electronic", "electronica"]) == ["downtempo", "electronic", "electronica"]
    assert distinct_genres([]) == []


def test_genres_are_the_albums_else_the_artists_and_say_which():
    g = MusicBrainz(FakeHttp([]))
    artist = {"genres": ["pop", "electropop"]}
    links = {"bbc": "https://www.bbc.co.uk/music/reviews/88xm"}

    def with_lookups(album, facts):
        g.album = lambda a, al: album
        g.artist = lambda a: facts
        return g.genres("Sia", "Some People Have REAL Problems")

    def album(genres):
        return {"genres": genres, "links": links}

    assert with_lookups(album(["pop", "rock"]), artist) == {
        "genres": ["pop", "rock"],
        "from": "album",
        "album_links": links,
    }
    # The album's links come along when its genres don't.
    assert with_lookups(album([]), artist) == {"genres": ["pop", "electropop"], "from": "artist", "album_links": links}
    assert with_lookups(None, artist) == {
        "genres": ["pop", "electropop"],
        "from": "artist",
        "album_links": {},
    }  # album failed
    assert with_lookups(album([]), {}) == {
        "genres": [],
        "from": None,
        "album_links": links,
    }  # MusicBrainz knows neither
    assert with_lookups(album([]), None) == {
        "genres": [],
        "from": None,
        "album_links": links,
    }  # artist failed, album answered
    assert with_lookups(None, None) is None  # both failed: the route answers 502


def test_album_links_allmusic_the_bbc_review_rateyourmusic_and_wikipedia():
    http = AlbumHttp([group("Kinda Kinks", "The Kinks", "kk")])
    http.relations = [
        {"type": "allmusic", "url": {"resource": "https://www.allmusic.com/album/mw0000196154"}},
        {"type": "review", "url": {"resource": "https://www.metacritic.com/music/kinda-kinks"}},  # not wanted
        {"type": "review", "url": {"resource": "https://www.bbc.co.uk/music/reviews/p6rj"}},
        {"type": "discogs", "url": {"resource": "https://www.discogs.com/master/94535"}},
        {
            "type": "other databases",
            "url": {"resource": "https://rateyourmusic.com/release/album/the_kinks/kinda_kinks/"},
        },
        {"type": "wikidata", "url": {"resource": "https://www.wikidata.org/wiki/Q959188"}},
    ]
    g, _ = make(http)
    assert g.album("The Kinks", "Kinda Kinks")["links"] == {
        "allmusic": "https://www.allmusic.com/album/mw0000196154",
        "bbc": "https://www.bbc.co.uk/music/reviews/p6rj",
        "rateyourmusic": "https://rateyourmusic.com/release/album/the_kinks/kinda_kinks/",
        "wikipedia": "https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/Q959188",
    }
    assert http.calls[1][1]["inc"] == "genres+url-rels"  # the same request as the genres


def test_the_same_artist_asked_for_at_once_is_looked_up_once():
    import time
    from concurrent.futures import ThreadPoolExecutor

    class Slow(FakeHttp):
        def get(self, url, params=None, headers=None, timeout=None):
            time.sleep(0.05)  # long enough for the other requests to arrive while this one is out
            return super().get(url, params, headers, timeout)

    http = Slow([{"id": "z7", "name": "Zero 7", "score": 100}], [{"name": "downtempo", "count": 1}])
    g, _ = make(http)
    with ThreadPoolExecutor(4) as pool:
        found = list(pool.map(g.artist, ["Zero 7", "zero 7", "Zero 7", "ZERO 7"]))
    assert [f["genres"] for f in found] == [["downtempo"]] * 4
    assert len(http.calls) == 2  # one search and one look-up, not four of each


def test_a_failure_is_remembered_for_a_minute_then_tried_again():
    t = [0.0]
    http = FakeHttp([], fail=True)
    g = MusicBrainz(http, sleep=lambda s: t.__setitem__(0, t[0] + s), clock=lambda: t[0])
    assert g.artist("Zero 7") is None
    asked = len(http.calls)
    assert g.artist("Zero 7") is None and len(http.calls) == asked  # no new request while MusicBrainz refuses
    assert g.album("Zero 7", "Simple Things") is None and len(http.calls) == asked + 1  # another look-up still goes
    t[0] += 61
    http.fail, http.artists = False, [{"id": "z7", "name": "Zero 7", "score": 100}]
    assert g.artist("Zero 7") == g.cache.get("zero 7") and len(http.calls) > asked + 1
