"""The Now playing tab: the host's own Spotify, with lyrics and facts. Hidden while their room has a round on."""

import re
from typing import Annotated, Literal

import requests
from fastapi import APIRouter, HTTPException, Query
from pydantic import StringConstraints

from app.dependencies import (
    CurrentHost,
    GenreInfoDep,
    HostBetweenRounds,
    LyricsDep,
    MusicBrainzDep,
    TempoDep,
)
from app.schemas import (
    CONTEXT_URI,
    PlayAfterRequest,
    PlayInContextRequest,
    SeekRequest,
    TransferRequest,
    VolumeRequest,
)
from app.services.cache import MISS

router = APIRouter(prefix="/api", tags=["now playing"])

TRACK_ID_RE = re.compile(r"^[A-Za-z0-9]{22}$")


def check_track_id(track_id: str):
    if not TRACK_ID_RE.match(track_id):
        raise HTTPException(400, "Not a Spotify track id")


@router.get("/now-playing")
def now_playing(host: CurrentHost):
    if host.room and host.room.game.round_active():
        return {"hidden": True}
    return {"hidden": False, **host.music.now_playing()}


@router.get("/devices")
def devices(host: CurrentHost):
    return {"devices": host.music.devices()}


@router.get("/lyrics")
def get_lyrics(track_id: str, host: HostBetweenRounds, lyrics: LyricsDep):
    check_track_id(track_id)
    if (hit := lyrics.cached(track_id)) is not None:
        return hit
    track = host.music.track(track_id)
    return lyrics.get(track_id, track["artists"], track["name"], track["album"], track["duration_ms"])


@router.get("/original")
def get_original(track_id: str, host: HostBetweenRounds):
    """The song's first studio release, when a compilation or later edition is playing; null otherwise."""
    check_track_id(track_id)
    return {"original": host.music.original(track_id)}


@router.get("/tempo")
def get_tempo(track_id: str, host: HostBetweenRounds, tempo: TempoDep):
    """The song's BPM from Deezer; null when Deezer doesn't have the song or hasn't analysed it."""
    check_track_id(track_id)
    if (hit := tempo.cache.get(track_id)) is not MISS:
        return {"bpm": hit}
    track = host.music.track(track_id)
    try:
        return {"bpm": tempo.get(track_id, track["artists"], track["name"], track["duration_ms"])}
    except requests.RequestException, ValueError:
        raise HTTPException(502, "Deezer didn't answer, try again") from None


@router.get("/find")
def find(
    host: HostBetweenRounds,
    artist: Annotated[
        list[Annotated[str, StringConstraints(min_length=1, max_length=200)]], Query(min_length=1, max_length=5)
    ],
    title: str = Query(min_length=1, max_length=200),
):
    """A sample or cover's earliest release on Spotify, to play from its row; null if it isn't on Spotify. Each
    artist given is tried in turn: "Cry For You - Acoustic" is Petra Marklund's, its studio original only
    September's."""
    return {"track": next(filter(None, (host.music.find(title, name) for name in artist)), None)}


@router.post("/play-in-context")
def play_in_context(req: PlayInContextRequest, host: HostBetweenRounds):
    host.music.play_in_context(req.context_uri, req.track_uri)
    return {"ok": True}


@router.post("/play-after")
def play_after(req: PlayAfterRequest, host: HostBetweenRounds):
    host.music.play_after(req.back_uri, req.track_uri)
    return {"ok": True}


@router.get("/library")
def library(host: HostBetweenRounds):
    return host.music.library()


@router.get("/library/more")
def library_more(host: HostBetweenRounds, kind: Literal["playlists", "albums"], offset: int = Query(ge=1)):
    return host.music.library_page(kind, offset)


@router.get("/library/tracks")
def library_tracks(host: HostBetweenRounds, uri: str = Query(pattern=CONTEXT_URI), offset: int = Query(0, ge=0)):
    return host.music.context_tracks(uri, offset)


@router.get("/artist")
def get_artist(
    _: HostBetweenRounds,  # facts about the artist narrow down the answer
    musicbrainz: MusicBrainzDep,
    lyrics: LyricsDep,
    name: str = Query(min_length=1, max_length=200),
):
    """Genres, where from, active years and members (MusicBrainz), and a bio (Genius)."""
    facts = musicbrainz.artist(name)
    if facts is None:
        raise HTTPException(502, "MusicBrainz didn't answer, try again")
    try:
        bio = lyrics.artist_bio(name)
    except requests.RequestException, KeyError, ValueError:
        bio = None  # the facts are still worth showing
    return {"name": name, **facts, **(bio or {})}


@router.get("/artist-genres")
def artist_genres(
    _: HostBetweenRounds,
    musicbrainz: MusicBrainzDep,
    name: str = Query(min_length=1, max_length=200),
):
    """An artist's genres alone (MusicBrainz), for the artists of samples and covers: no Genius bio fetched."""
    facts = musicbrainz.artist(name)
    if facts is None:
        raise HTTPException(502, "MusicBrainz didn't answer, try again")
    return {"genres": facts.get("genres", [])}


@router.get("/genres")
def genres(
    _: HostBetweenRounds,  # genres narrow down the answer too
    musicbrainz: MusicBrainzDep,
    artist: str = Query(min_length=1, max_length=200),
    album: str = Query(min_length=1, max_length=200),
):
    """The playing album's genres (MusicBrainz), else the artist's, and which: {"genres", "from"}."""
    found = musicbrainz.genres(artist, album)
    if found is None:
        raise HTTPException(502, "MusicBrainz didn't answer, try again")
    return found


@router.get("/genre")
def describe_genre(_: CurrentHost, genre_info: GenreInfoDep, name: str = Query(min_length=1, max_length=100)):
    try:
        info = genre_info.describe(name)
    except requests.RequestException, KeyError, ValueError:
        raise HTTPException(502, "Wikipedia didn't answer, try again") from None
    if info is None:
        raise HTTPException(404, f"No Wikipedia article found for {name}")
    return info


@router.post("/player/{action}")
def player(action: Literal["play-pause", "next", "previous"], host: HostBetweenRounds):
    if action == "play-pause":
        host.music.play_pause()
    else:
        host.music.skip(forward=action == "next")
    return {"ok": True}


@router.post("/seek")
def seek(req: SeekRequest, host: HostBetweenRounds):
    host.music.seek(req.position_ms)
    return {"ok": True}


@router.post("/volume")
def volume(req: VolumeRequest, host: HostBetweenRounds):
    host.music.set_volume(req.volume_percent)
    return {"ok": True}


@router.post("/transfer")
def transfer(req: TransferRequest, host: HostBetweenRounds):
    host.music.transfer(req.device_id)
    return {"ok": True}
