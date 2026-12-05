"""Host login with Spotify. Spotify development mode only lets in accounts added in the Spotify dashboard."""

import secrets
from typing import Annotated

import requests
import spotipy
from fastapi import APIRouter, Cookie, HTTPException, Query
from fastapi.responses import JSONResponse, RedirectResponse
from spotipy.oauth2 import SpotifyOauthError

from app.dependencies import CurrentHost, HostsDep, SettingsDep
from app.services.cache import MAX_AGE_S
from app.services.hosts import CLIENT_ID

router = APIRouter(prefix="/api", tags=["auth"])


def set_cookie(response, name: str, value: str, max_age: int, secure: bool):
    response.set_cookie(name, value, max_age=max_age, httponly=True, samesite="lax", secure=secure)


@router.get("/login")
def login(
    hosts: HostsDep,
    settings: SettingsDep,
    # The Client ID of the host's own Spotify app; without it, this app's (allowlisted accounts only).
    client_id: Annotated[str | None, Query(pattern=CLIENT_ID)] = None,
):
    state = secrets.token_urlsafe(16)  # checked on the way back, so nobody can log a browser into their account
    url, verifier = hosts.authorize_url(state, client_id)
    response = RedirectResponse(url)
    set_cookie(response, "oauth_state", state, 600, settings.secure_cookies)
    if client_id and verifier:
        set_cookie(response, "oauth_app", f"{client_id}.{verifier}", 600, settings.secure_cookies)
    else:
        response.delete_cookie("oauth_app")
    return response


@router.get("/callback")
def callback(
    hosts: HostsDep,
    settings: SettingsDep,
    code: str | None = None,
    error: str | None = None,
    state: str | None = None,
    oauth_state: Annotated[str | None, Cookie()] = None,
    oauth_app: Annotated[str | None, Cookie()] = None,
):
    if not code:  # Spotify sends ?error=... when the login is refused or fails on its side
        raise HTTPException(400, f"Spotify login failed: {error or 'no code returned'}. Try /api/login again.")
    if not state or not oauth_state or not secrets.compare_digest(state, oauth_state):
        raise HTTPException(400, "This login link expired. Try /api/login again.")
    own_app = tuple(oauth_app.split(".", 1)) if oauth_app and "." in oauth_app else None
    try:
        session = hosts.login(code, own_app)
    except (spotipy.SpotifyException, SpotifyOauthError, requests.RequestException) as e:
        raise HTTPException(
            403,
            "Spotify didn't accept this login. Check that your app's redirect URI is this site's /api/callback "
            "and that Web API is ticked."
            if own_app
            else "Spotify didn't accept this account. The app owner has to add it in the Spotify dashboard.",
        ) from e
    response = RedirectResponse("/")
    set_cookie(response, "session", session, MAX_AGE_S, settings.secure_cookies)
    response.delete_cookie("oauth_state")
    response.delete_cookie("oauth_app")
    return response


@router.get("/me")
def me(host: CurrentHost):
    return {"name": host.name, "image": host.image, "room": host.room.code if host.room else None}


@router.post("/logout")
def logout(hosts: HostsDep, session: Annotated[str | None, Cookie()] = None):
    if session:
        hosts.logout(session)
    response = JSONResponse({"ok": True})
    response.delete_cookie("session")
    return response
