# Listen closer, play together

Two things in one web app, both on your own Spotify (the repository and the Pi service are still named
`spotify-guess`):

- **Now playing**: follow whatever your Spotify plays, with synced lyrics, what the lines mean, credits, the artist,
  the first release and the video, for listening closely to a song.
- **A guessing game** for a room of friends: songs play on any Spotify Connect device (a speaker, a computer, or
  librespot on a Raspberry Pi), and everyone buzzes in from any phone or computer.

Hosts log in with Spotify; players only need the room link. Here it runs at https://spotify.oreh.uk.

## Now playing

### The goal

Meaningful listening, not discovery. Spotify's own app is built to keep you moving to the next thing: home feeds,
recommendations, autoplay, podcasts and promotions around every song. Now playing does the opposite. It stays on the
one song you're hearing and shows what helps you understand it (the lyrics as they're sung, what the lines mean, who
wrote and played it, where it came from) and nothing else. You pick what to play, from your own playlists and
albums; it doesn't suggest what to play next. New features for the tab are judged by that: do they help you hear
this song better, or are they one more thing to look at?

### What it shows

**Now playing** (hosts only) follows whatever the host's Spotify plays, on any device: play/pause, skip, seek, the
speaker's volume (a slider, since a web page can't hear a phone's volume buttons; hidden for speakers that don't take
volume from the Web API), moving playback to another Connect device, and starting a song from the host's library.
The library button beside the speaker's opens Liked Songs, playlists and saved albums, one list at a time with a
Playlists | Albums switch: full screen on a phone, a panel on a wider screen. It opens on the last playlist or
album picked, with the song playing marked; long lists load 50 more as you scroll, and the first page of each shows
at once after a reload (kept in the browser for 5 minutes, then refreshed behind it; logging out forgets it).
Starting music from the Spotify app works just as well; the tab follows it either way. When playback has been paused
long enough for Spotify to drop it, the last song stays on screen and play resumes it. It shows synced lyrics from [LRCLIB](https://lrclib.net) and, with a
Genius token, the Genius explanations of each line next to it as the line plays. While the host's room has a round on,
the tab hides the song so it can't give the answer away. Open it directly at `#now`; a logged-in host opening the bare
address (as the installed app always does, its start address can't be edited) lands there too, while the Home button
still leads home.

The account picture at the top right opens a menu with **What to show** and **Log out**, so the header (Home, the Game |
Now playing tabs in the middle, the account) stays one line on a phone. **What to show** switches off the facts you
don't need, and a fact switched off isn't requested at all: genres of covers and samples (off until switched on: the
slowest, a MusicBrainz look-up for each new artist), the album's genres and links, the artist card, and First release.
They're ordered by how much each slows a new song, with a three-bar meter and the source each asks (MusicBrainz, Genius,
Spotify); lyrics and the song's facts always load. Kept in the browser.

Around the lyrics it explains the song, each piece from an open source:

- **Genres**: the top three of the album playing from [MusicBrainz](https://musicbrainz.org), else the artist's (Spotify
  no longer gives genres to apps like this one, and MusicBrainz has few per song). The album is matched by artist and
  exact title without Spotify's "(Deluxe Edition)" or "- Remastered", preferring the studio album over a namesake
  single, live or compilation release, so Sia's *Some People Have REAL Problems* shows pop, rock and electro rather than
  her usual pop, electropop and dance-pop. A label before them ("Album genres:" or "Artist genres:") says which. Tap one
  for a short description from Wikipedia.
- **The song** (Genius): all credits (writers, producers, players, engineers), each writer marked as a band member, the
  artist or an outside writer by the band's members on MusicBrainz (the artist card's look-up, so no extra requests; an
  outside writer isn't marked on a cover, where it goes without saying, nor anyone when MusicBrainz doesn't list who is
  in the act), the first release date when it's earlier than the edition playing, how many times its lyrics were viewed
  on Genius, what it samples or covers and who sampled or covered it, each with its artist's genres and its year (a
  release date on Genius, which can come decades after the recording: the Kinks demo of 1965 came out in 1998), and the
  Genius description. A play icon beside each sample or cover looks it up on Spotify when tapped and plays its earliest
  release, or says it isn't on Spotify. It plays after the songs that led to it, so Previous steps back through them
  rather than into the cover's album: from Sia's song to the Kinks demo it covers, then to another cover of that,
  Previous goes back to the demo and then to Sia. The album doesn't play on after it, and a restart forgets the way
  back. A demo or live version named on Genius must be one, and a plain title must be a studio recording; like First
  release below, the search sees only 10 results. Each list puts the most viewed on Genius first, with a small bar each
  under a "Genius lyrics views" caption: views of the lyrics page, not plays. Spotify gives this app no popularity, and
  the counts come with the Genius song, so this costs no extra requests. Genius leaves out small counts, so lesser-known
  songs have no bar and keep Genius's order after the rest. The artist's genres come from MusicBrainz for the rows on
  screen only, after the page's own look-ups, since it takes one request a second.
- **The artist** (labelled Artist or Band): where they're from, active years and band members (MusicBrainz), and a
  bio (Genius).
- The song and the artist each fold to one row with a summary ("Sam Hardaker, Sia +2 · first released 2001";
  "London, United Kingdom · 1997–now"), so the lyrics start near the top; tap to open the whole card. Each stays
  open or closed for the next songs, remembered in the browser.
- **The cover**: tap the album cover in the player to see it full size.
- **Cover, remix or live version**: a pill under the title says so, with the original ("Cover of · I Go to Sleep (Demo)
  · The Kinks"), from Genius's relations. No year, since Genius dates the release and not the recording.
- **First release**: when a compilation, reissue or deluxe edition is playing, the player shows the song's first studio
  album or single on Spotify, and plays it within that album when tapped. Only a release from an earlier year counts, so
  the singles out in the months before an album (Thee Sacred Souls' "Live For You" came out on three in 2024) don't
  show. Found with Spotify search (live versions, takes, mixes and edits don't count); development-mode apps get only 10
  results, so a song released very often can miss its first release.
- **The video**: the YouTube video Genius lists for the song, under the lyrics, if YouTube still has it and allows
  embedding (checked with oEmbed); otherwise a YouTube search link. It doesn't play by itself, and starts muted,
  since Spotify plays the sound. Opened at an IP address (local development) it shows the thumbnail linking to
  YouTube, since YouTube's player refuses those pages.
- Links to the song on Genius, its lyrics on LRCLIB, the video on YouTube, the artist on Genius and MusicBrainz, and the
  album on Wikipedia, AllMusic, BBC Music and RateYourMusic when MusicBrainz lists them; each album link's tooltip says
  what it's good for.

Lines with a Genius explanation are underlined: on a wide screen the explanation shows in a side panel as the line
plays, and tapping a line pins it (on a phone it opens under the line). Only explanations Genius has reviewed are shown,
and only when the Genius song has the same title and artist, so a cover's notes don't show up. Notes that don't match a
line, such as ones about a whole "[Intro]", are listed under **More notes** below the lyrics. An explanation the artist
wrote themselves (a verified artist on Genius) is marked "✓ Sia explains". Genius sends some explanations twice, under
two highlighted spans; each shows once.

## The game

### How to play

1. Everyone opens the room link and joins with a name. Joining again with the same name keeps that score.
2. The host pastes a playlist link; anyone presses **Play a song**. The title stays hidden.
3. Points start at 12 and drop by 1 every 5 seconds. After 60 seconds the song is revealed and nobody scores.
4. Buzz with **Title**, **Artist** or **Both**, whichever you know. **Both** is worth the points on the timer;
   the title or the artist alone is worth half, rounded up. The first player to press wins the buzz, the music
   pauses, and that player says the answer out loud. The other players see the song and what was claimed, and mark
   **Correct** (the buzzer gets the points) or **Wrong** (−1). Claiming Both and getting only one right counts as
   wrong. If you're the only player, you judge yourself.
5. Press **I don't know** to give up for the round, after which you can't buzz. Once every player has
   given up, the song is revealed with no points.

**New game** (shown between rounds) resets every score to 0 and keeps the players and playlist.
**Speaker** (shown to the host between rounds) lists the Spotify Connect devices on the host's account and plays the
game on the one picked. Until someone picks one, the game uses the device that is active in Spotify (the one playing most
recently); if none is, Play asks you to pick a speaker. Phones and computers only appear while their Spotify app
is open, and their Spotify app shows the song title, so a speaker keeps the answer hidden.
Rooms and games live in memory, so restarting the container ends every room: hosts stay logged in, but create a new
room and share the new link.

## Hosts and players

- **Hosts** log in with Spotify on the home page. While the Spotify app is in development mode, only accounts added
  in the Spotify dashboard (User Management) can log in, which makes that list the allow-list: to let someone host,
  the app's owner adds their name and their Spotify account's email there (see Setup for the limits). Anyone else
  can host with a Spotify app of their own (see below). Each host plays on their own account and speakers, and stays
  logged in for 30 days. The account bar at the top shows who is logged in.
- **Your own Spotify app**, for hosts not on the list: **Not on the list?** on the home page links to Spotify's Create
  app form, shows the redirect URI to add (`<this site>/api/callback`, tick **Web API**) and takes the app's Client ID.
  They need no place on anyone's list and use their own app's quota, like
  [Spotifast](https://github.com/crmne/spotifast). The usual login button switches them back to this site's app.
- **Rooms**: a host creates a room and shares its link (`#/r/<code>`). One room per host: **New room** ends the old
  one, and its link stops working.
- **Players** open the link and join with a name. No Spotify account, no login, nothing to add in the dashboard.
- Only the host sees the room's settings (playlist and speaker, since they use the host's Spotify) and the
  **Now playing** tab. Starting the next song, buzzing and judging are open to everyone in the room.

## Setup

1. Create an app at https://developer.spotify.com/dashboard (Web API). Add redirect URI
   `http://127.0.0.1:5173/api/callback`. The app owner needs Spotify Premium. If login comes back with
   `error=server_error`, the redirect URI you're using is most likely missing from the app's list.
   Add every host's Spotify account under **User Management** (the app's Settings, then **Add new user**: their name
   and the email of their Spotify account). Spotify still lets anyone else through its login page, but refuses their
   API requests (403), so the app stops there with "Spotify didn't accept this account". Playback control needs
   Premium on the host's account too. Development mode's limits
   ([quota modes](https://developer.spotify.com/documentation/web-api/concepts/quota-modes)):
   - At most 5 users per app. Apps that had more before Spotify's February 2026 changes keep them, but can't add
     beyond 5.
   - The app stops working if its owner's account loses Premium.
   - A request quota shared by all of the owner's development-mode apps, separate from the rate limit; past it Spotify
     answers 429 `QUOTA_EXCEEDED`. Spotify doesn't publish the numbers and says they may change.
   - There's no way out of these limits for a personal app: since May 2025 **extended quota mode** (no allowlist, any
     number of users) is open only to organizations, applying from a company email, with a launched service and at
     least 250k monthly active users. This app is for private use anyway (see below). Hosts past the 5 can bring
     their own Spotify app instead (see Hosts and players).

   A scope added later (like `user-library-read` for saved albums) needs no approval from the owner: a host who logs
   in again sees it on Spotify's consent screen and accepts it.
2. `cp backend/.env.example backend/.env` and fill in the client ID and secret.
3. Optional: for Genius explanations in the Now playing tab, create a client at https://genius.com/api-clients
   and put its client access token in `GENIUS_TOKEN`. Without it the tab shows lyrics only.

## Run

```sh
cd backend && uv run uvicorn app.main:app --port 8000 --reload   # restarts when a .py file changes
cd frontend && pnpm install && pnpm dev   # http://127.0.0.1:5173
```

Open http://127.0.0.1:5173 (not `localhost`), log in with Spotify, create a room, paste a playlist link. To try
it as a player, open the room link in a private window. Host tokens are saved in `backend/.tokens/`, one file
per account (`TOKEN_DIR`).

Checks (the backend is formatted and linted with ruff, the frontend with oxfmt and oxlint):

```sh
cd backend && uv run ruff format --check && uv run ruff check && uv run pytest
cd frontend && pnpm fmt:check && pnpm exec tsc -b && pnpm lint && pnpm test
```

Format: `uv run ruff format` in `backend`, `pnpm fmt` in `frontend`.

## Deploy (on the Pi)

The Pi runs the app as the `spotify-guess` service in the `raspbery` compose stack of
[andriyor/environment](https://github.com/andriyor/environment/tree/master/raspbery) (`stacks/apps.yml`).
That repo's README section "spotify-guess" covers the one-time setup. Docker builds the image straight
from this repo's `main` branch on GitHub. Credentials are in `~/apps/environment/raspbery/spotify-guess/.env`;
host tokens (`/data/tokens`), login sessions and looked-up songs (`/data/cache.db`) are in `spotify-guess/data`
next to it. For Genius explanations, add `GENIUS_TOKEN=...` to that `.env` and run the update command below.

To update after pushing to `main`, run this on the Pi from `~/apps/environment/raspbery`:

```sh
docker compose up -d --build spotify-guess
```

Rooms are in memory, so an update ends every room; hosts stay logged in.

The service listens on port 8765. A Cloudflare tunnel (cloudflared on the Pi) serves it at
https://spotify.oreh.uk; the hostname's service is `http://localhost:8765` (plain HTTP to the container).
The compose file sets `SPOTIPY_REDIRECT_URI=https://spotify.oreh.uk/api/callback`, and that URI must be in the
Spotify dashboard. Over https the login cookies are marked `Secure`.

Why it's public although only allowlisted hosts can log in: players join a room from their own phones with just the
link and no login, so without a public address the game would work only on the home Wi-Fi; and Spotify accepts a
login redirect only over https or to plain-http `127.0.0.1`, so without the domain a host could log in only on the Pi
or through an SSH tunnel. Being public exposes little: strangers see the home page but can't log in or open Now
playing unless they bring their own Spotify app (then they use only their own account and quota), and they can't guess their way into a room (codes are 64 random bits). To lock it down further, put
Cloudflare Access in front of `/api/login` only, so just your email can start a login while rooms stay open to anyone
with the link; Spotify's allowlist already does much the same, so this is optional.

To run the image anywhere else, `compose.yaml` here is a standalone setup: `docker compose up -d --build`,
with credentials in `backend/.env`, tokens and cache in the `spotify-data` volume, and the port set by `PORT`
(default 8765). Without a domain, Spotify only allows plain-http redirects to `127.0.0.1`, so log in through a
tunnel (`ssh -L 8765:localhost:8765 <host>`, then open http://127.0.0.1:8765).

## Notes

- The library lists the songs only of playlists you own or collaborate on (the same Spotify rule as above); any
  other playlist shows a message and its **Play** button starts it from the top. Spotify's own playlists (Discover
  Weekly, Daily Mix, Release Radar, editorial ones) don't show at all: Spotify leaves them out of the playlist list
  for apps in development mode since late 2024, so its count can be higher than the rows shown.
- Liked Songs isn't a playlist to the Web API. The library adds it (with the saved albums' scope) and plays it from a
  chosen song through the undocumented `spotify:user:<id>:collection` context, which works as of December 2026;
  its songs come 50 at a time, newest first. Saved albums need the
  `user-library-read` scope, asked for at login since the library was added: a host who logged in before sees only
  playlists until they log out and in again. Earlier logins keep working because saved tokens are checked against
  the older scope list only (spotipy drops a token missing a scope it expects, then prompts on stdin).
- **Previous** on the first song of an album or playlist restarts it: Spotify refuses "previous" there (403), where
  its own app restarts the song.
- Playing when no device is active (nothing has played lately) has nowhere to go: Spotify answers 404 "No active
  device found", and picking a speaker then is accepted but doesn't make it active. So play/pause, resuming the last
  song and playing from the library use the speaker picked last in Now playing, else the only available speaker,
  or, with several, ask you to pick one rather than guess. The log notes each time this happens.
- For playlists you own or collaborate on, the backend reads every track and picks one at random.
  Spotify doesn't let other apps read the tracks of anyone else's playlist, so for those it turns
  shuffle on and starts the playlist on the chosen speaker, and Spotify chooses the track.
- Now playing asks for the position every 3.5 seconds (and once when the song should end) and counts forward in
  between. The server asks Spotify at most every 2 seconds however many pages are open, so a pause or skip from
  another app can take a few seconds to show; the tab's own controls show at once (play/pause, skip and seek
  change the screen straight away and ask Spotify again a second later, since Spotify reports the old state for a moment). The first look-up of a song takes a few seconds
  (Genius is the slow part); results are saved in a SQLite file (`/data/cache.db` in
  Docker, `backend/.cache.db` locally, or `CACHE_PATH`), so restarts and deploys keep them, and looked up again after
  30 days, since Genius notes and credits grow over time. Delete the file to start fresh. Lyrics are
  matched to the Spotify track by artist, title, album and length (within 2 seconds).
- A librespot device only appears in the Web API device list after it has been used once (pick it from a
  Spotify app).

## Technical decisions

- **Hosts log in with Spotify; players don't.** The backend (FastAPI and spotipy) keeps a token file per host
  (`TOKEN_DIR/<spotify id>.json`, refreshed by spotipy) and plays on that host's Connect devices. A host who logged
  in with their own Spotify app has its Client ID beside the token (`<spotify id>.app`); that login uses PKCE, so it
  needs no client secret, and the PKCE code verifier waits in a short-lived cookie until the callback. Spotify's
  development-mode user list is the allow-list, so there's no separate access control (Cloudflare Access was the
  alternative, but would have made players log in too). The frontend is React, Vite and Tailwind, served by the
  backend in Docker.
- **Sessions in the SQLite cache.** A login sets an HttpOnly, SameSite=Lax session cookie (a random token, stored
  with the host's id in the same `cache.db`, expiring after its 30 days). The OAuth `state` is checked against a
  short-lived cookie, so nobody can log your browser into their account. Hosts are reloaded from the token files at
  startup.
- **Rooms in memory, found by an unguessable code.** One room per host, each with its own game; the room code
  (`secrets.token_urlsafe(8)`) is the only key players need. Nothing to set up, at the cost of ending rooms on
  restart.
- **Host-only routes by dependency.** FastAPI dependencies check the session (401), the room (404) and, for the
  playlist and speaker, that the caller is the room's host (403). Now playing and the artist and genre look-ups need
  a login, so the public site shows nothing without a login or a room link.
- **Polling, shared on the server.** Pages ask every 3.5 seconds; the server keeps Spotify's answer for 2 seconds
  behind a lock and drops it after any control, so the tab stays far below Spotify's rate limit however many pages
  are open. Between polls the page counts the position forward itself. Pushing updates (SSE) would be faster but is
  more code than the delay is worth so far.
- **No spoilers.** While the host's room has a round on, the host's Now playing routes answer `423` (now-playing
  answers `hidden`), so the tab can't be used to cheat.
- **The first release found with Spotify search.** For a compilation, reissue or remaster, search the title and artist
  and keep the earliest album or single with the same title, leaving out live versions, demos and other mixes (unless
  the playing track is that mix) and anything more than 20 seconds longer or shorter, and show it only if it came out in
  an earlier year than the edition playing. Version words count only in the suffix ("- Live", "(Demo)"), so "Live For
  You" and its single of the same name aren't taken for live recordings. Results are cached per track.
- **Album links: Wikipedia, AllMusic, BBC Music and RateYourMusic, from MusicBrainz** (December 2026). The album's
  MusicBrainz entry lists links to many sites; they come with the request already made for its genres
  (`inc=genres+url-rels`), so there are no extra requests. Kept: English Wikipedia (how the album was made and received;
  Wikidata's `Special:GoToLinkedPage` redirect finds the article without a Wikidata request), AllMusic (a critic's
  review and rating, for nearly every album), the BBC Music review (well written, but the BBC stopped around 2013) and
  RateYourMusic (listeners' ratings, though it can show a bot check). Left out: Metacritic (its score needs scraping,
  and the link adds little beside AllMusic), Discogs (pressings, for collectors), WhoSampled (samples and covers come
  from Genius), Genius's album page, Last.fm and chart or catalogue sites. Sia's *Some People Have REAL Problems* has
  all four; Deftones' *Around the Fur* has Wikipedia and AllMusic.
- **Open sources instead of Spotify metadata.** Development-mode Spotify apps get no genres, key or tempo, so:
  LRCLIB for lyrics, Genius for explanations, credits, samples, release date and video, MusicBrainz for genres
  and artist facts, Wikidata and Wikipedia for genre descriptions, Deezer for tempo. None need a key except Genius
  (a free token, optional).
- **Samples and covers ranked by Genius page views, not Deezer** (December 2026). Spotify gives development-mode apps
  no popularity: `popularity` is missing from search results, from a single track and from the artist (with
  `followers`). Two sources were tried for "Covered by" on The Kinks' "I Go to Sleep (Demo)", nine covers:
  - Deezer's public search (`api.deezer.com/search`, no key) gives each track a `rank`. It ranked 4 of 9 (Cher's 1965
    recording isn't on Deezer), but costs one request per related song (up to 10 per relation, the first time the
    Song card opens), under a quota of 50 requests per 5 seconds that a song with many relations can hit. It was
    built (`/api/rank`, cached per song, looked up only once the card opens) and then removed in favour of Genius.
  - Genius page views (`stats.pageviews`) come with the related songs in the Genius song the app already fetches, so
    they cost no requests at all. Genius leaves out small counts, so only 3 of the 9 have one (Sia 22,100, Anika
    17,131, Pretenders 9,876); the rest keep Genius's order after them. Each relation is sorted before it's cut to
    10, so the best-known are kept. Page views measure reading the lyrics, not listening, and the order differs
    (Pretenders lead on Deezer, come third on Genius).

  Zero extra requests won over fuller coverage. Deezer is the way back if lesser-known songs need ranking too.
- **No track popularity in the album view** (December 2026). Spotify gives this app no `popularity` (see above), so
  a popularity bar per song in the library would have to come from elsewhere: Genius page views cost one search per
  track the first time an album opens (12 for an album, hundreds for a long playlist), Deezer's `rank` one request
  per track too. The song playing costs nothing extra, as its Genius song is fetched for the lyrics anyway; a request
  per row to an outside API is too many for a hint, and deep cuts would mostly get no count anyway.
- **Genres per album, else per artist; not per song** (December 2026). Genres come from the MusicBrainz release
  group of the album playing, else from the artist. The server makes that choice (`/api/genres` answers the genres
  and `from`: album, artist or none, falling back to the artist also when the album lookup fails), so the page only
  labels what it gets. Both describe more than the song: the White Album shows rock and roll on "Blackbird",
  *London Calling* punk on "The Guns of Brixton". Per-song sources were looked into:
  - MusicBrainz recordings: mostly no genres (none for "Chandelier" or either "I Go to Sleep"), or many at once
    (Anika's has eight, hip hop and reggae included).
  - Genius: the official API has no tags. The website's own API (`genius.com/api`, which LyricsGenius's `PublicAPI`
    and `tag()` use) has them, behind Cloudflare bot protection; both were tried in December 2026 on the Pi.
    Plain requests get 403 even with a browser User-Agent and a fresh Cloudflare cookie from a passing session:
    the block is the TLS fingerprint, not cookies, so harvesting browser cookies can't work around it. A real
    browser passes (FlareSolverr, already on the Pi for the *arr stack: every request answered with no challenge
    raised, but 2.5–4 seconds each), and so does `curl_cffi` with `impersonate="chrome"`, which copies Chrome's
    TLS fingerprint: 200 on every request in 0.04–0.11 seconds, with no browser and no cookies — that would be
    the way in, a pip upgrade being the fix whenever Cloudflare's checks change. The tags are per recording, so
    a cover has its own (Sia's "I Go to Sleep" is indie pop, not the Kinks' beat music), and they held up on the
    hard cases: "Blackbird" got folk, "The Guns of Brixton" reggae and punk rock, "Daddy Lessons" country (its
    primary tag). Against them: tags mix genres with places (UK, USA), language ("In English") and form (Demo,
    Live, Soundtrack — the studio "Guns of Brixton" is tagged Live), so they need filtering to a genre list, with
    the `primary` flag and `primary_tag` as the cleanest signal; they thin out on obscure songs (the Kinks demo
    has only Rock); and the search needs the full title and artist ("guns of brixton clash" finds a GAIKA song,
    "the guns of brixton the clash" finds it). It also runs against Genius's terms and breaks whenever Cloudflare
    changes.
  - Last.fm `track.getTopTags`: API keys now need a Pro subscription ($4.99 a month). Its tags mix genres with
    noise ("female vocalists", "sad", "cover", "60s") and are empty for lesser-known songs (the Kinks demo, Anika).
  - Wikidata works and is free: find the artist's item, then the song among items with that performer
    (`haswbstatement:P175=<artist>`), then its genre (P136), about four small requests and 1.5 seconds per song,
    once. It gave folk for "Blackbird", reggae for "The Guns of Brixton", country for "Daddy Lessons" (a SPARQL
    query by name took 10 seconds instead). But it keeps one item per composition, so Sia's cover of "I Go to
    Sleep" got the Kinks' "beat music": a cover needs a check that the item is that artist's recording.

  Kept at album and artist for now: one source fewer. Wikidata, with that check and album and artist as the
  fallback, is the way to per-song genres; Genius tags through curl_cffi are the working but noisier and
  terms-breaking alternative.
- **Exact matches only.** Genius results count only if artist and title match, MusicBrainz only on an exact name
  with a high score, LRCLIB only within 2 seconds of the track's length, so a cover or a namesake never shows
  someone else's facts. Missing data is better than wrong data.
- **Fuzzy line matching.** Genius notes are tied to lyric fragments, which rarely match LRCLIB's lines exactly;
  they're matched word by word (`difflib`, 80% similar) and retried without bracketed ad-libs. Only reviewed
  (accepted or verified) Genius notes are shown.
- **Caches that don't hide outages.** Results are cached in memory (100 songs, 500 artists and genres) and in one SQLite
  file next to the Spotify token (Python's built-in `sqlite3`, no database server), including "not found", but a network
  error is never cached, so the next look-up retries. MusicBrainz is called at most once a second with the User-Agent it
  requires. When busy it sheds requests at random (a 503 with `Retry-After: 1`, mostly on searches), so a 503 waits what
  Retry-After asks and is tried up to six times, which leaves about 1 look-up in 60 failing on a bad day where three
  tries left 1 in 8. Requests for the same artist or album at once (the artist card, the genres and a cover row when a
  song starts) share one look-up instead of each searching, and a failed one answers at once for a minute rather than
  queueing more requests on a MusicBrainz that's refusing them.
- **YouTube without the YouTube API.** The video id comes from Genius's media list, so there's no key or quota;
  the id is checked to be 11 safe characters, embedded from youtube-nocookie.com, never autoplayed and muted.
- **Icons from Lucide, brands copied.** Interface icons come from `lucide-react` (ISC, tree-shaken, one consistent
  set instead of emoji). Lucide has no brand marks, so the Genius, MusicBrainz and YouTube marks are copied from
  Simple Icons (CC0) into `brandIcons.ts`; LRCLIB's is drawn as text like its favicon. The favicon uses Spotify's
  colours but not its logo, so the site isn't taken for an official Spotify app.
- **TanStack Query for server data.** Polling (every second for the game, 3.5 seconds for Now playing, paused in a
  background tab), retrying MusicBrainz, and keeping each song's lyrics, artist and genre look-ups for the session
  are its options rather than hand-written timers and flags. Every control is an optimistic update
  (`usePlayerControl` in `entities/song`): cancel the poll in flight, show the expected state (paused, the new
  position, a skip from 0:00 until the next song is known), put the old answer back if Spotify refuses, and refresh
  once a second after the last tap. Counting the position forward and the
  song-end check stay custom.
- **Phones first.** On a narrow screen Now playing puts larger controls under the slider and adds a mini player at
  the bottom (song, progress, play/pause) instead of a sticky card over the lyrics; the page uses the whole iPhone
  screen (`viewport-fit=cover`) with safe-area padding. The song and artist cards fold to one row each
  (`FoldCard`, a styled `<details>`, so keyboard and screen readers work), keeping the lyrics near the top.
- **Frontend in Feature-Sliced layers.** `frontend/src` is split by layer, and each layer only imports from
  the ones below it, file by file (no `index.ts` barrels, which add files and slow Vite's dev reloads):
  - `app/`: entry point, hash routes (home, `#/r/<code>`, `#now`) and the host's header.
  - `pages/`: `home`, `game`, `now-playing` (data loading and layout).
  - `widgets/`: page blocks such as `account-bar`, `round`, `scoreboard`, `player-bar`, `lyrics`, `song-info`,
    `artist-info`.
  - `features/`: user actions: `join-game`, `share-room`, `pick-device`, `pick-from-library`, `explain-genre`,
    `play-original`, `login-own-app`, `info-settings` (What to show), `version-of` (the cover pill), `view-cover`.
  - `entities/`: `host` (`useMe`), `game` (state, points, `useGame`), `song` and `artist` (types and their
    queries).
  - `shared/`: the API client, `useStoredState` (state kept in the browser: folded cards, lyrics offset, Lines /
    Words, the library's last playlist or album), `clock` (m:ss) and UI pieces (`Button`, `Card`, `IconTile`, `FoldCard`, `LongText`, `SourceLink`, `YouTubeVideo`).
- **Backend in FastAPI's own layout.** `main.py` only builds the app; services are created once in its `lifespan`
  and kept on `app.state`, so importing the app opens no database:
  - `routers/`: `auth`, `rooms`, `now_playing`, one `APIRouter` each.
  - `dependencies.py`: what routes ask for, as typed `Annotated` aliases: the services, `CurrentHost`,
    `HostBetweenRounds` (423 during a round), `RoomDep`, `OwnRoom` (403 for anyone but the host).
  - `services/`: the domain and its sources: `game`, `hosts`, `music` (Spotify), `lyrics` (LRCLIB and Genius),
    `artists` (MusicBrainz and Wikipedia), `cache`, `text`.
  - `errors.py` (`AppError`, an error with its HTTP status, raised from anywhere), `schemas.py` (request bodies),
    `config.py` (settings from the environment).
- **Few dependencies, on purpose.** Libraries were weighed against the code they'd replace and left out when the
  saving was small:
  - `diskcache` instead of `cache.py`: unmaintained (last release 2023), pickles values, and keeps a folder in
    its own format, so switching would empty the cache and log every host out once.
  - `musicbrainzngs` instead of the MusicBrainz client: it returns its own XML-derived shapes, so the genre and
    member parsing would be rewritten to save about 25 lines.
  - `requests-cache`: it caches raw responses, while the app caches processed answers (lyrics with matched notes)
    and keeps sessions in the same store.
  - `pydantic-settings`: four environment values don't need it.
- **A domain for the login.** Spotify allows plain-http redirects only to `127.0.0.1`; the Cloudflare tunnel gives
  the Pi an https address, so hosts log in from any device.
- **The Web API only, not Spotify's private protocol** (looked into in December 2026). Spotify's own playlists
  (Discover Weekly, Daily Mix, editorial) are hidden from development-mode apps, and its client protocol isn't:
  - [Spotifast](https://github.com/crmne/spotifast), a desktop client, signs in through librespot as a Spotify
    player and reads the playlist list, playlists and "Made for you" over the protocol Spotify's own apps use
    (`src/session_reads.rs`), with no app quota and nothing hidden. A Web API token doesn't open those endpoints;
    they need a client session (an internal "login5" token and a client token).
  - [go-librespot](https://github.com/devgianlu/go-librespot) serves the same reads from its local HTTP API (since at
    least v0.10.7): `/library/playlists` (Spotify-owned included), `/library/albums`, `/library/liked`,
    `/context/tracks` (needs metadata on), search and playback. raspotify (librespot) has no such API.
  - One go-librespot is one account. Several hosts would mean one instance each, signed in with a spotify.com/pair
    code (`GET /auth/code`), each storing a full reusable login and showing a silent extra speaker in that host's
    device list, and the private protocol used on other people's behalf, against Spotify's developer terms.
  - Music Assistant on the Pi bundles go-librespot but runs its speakers on Soloist, Spotify's official Connect
    engine, which has no library API. Switched to go-librespot, its API would still bind to `127.0.0.1` on a
    random port, follow whoever connected last, and leave metadata off.
  - So the app stays on the Web API. Options kept open: play a pasted Spotify link (TODO), or a dedicated
    go-librespot for the owner's account only, as an extra library source, at the cost of a phantom speaker.

## Tech debt

Known shortcuts, roughly worst first:

- **Rooms end on restart.** Rooms and games are in memory: a deploy ends every room and its link. Hosts stay logged in.
- **All hosts share one Spotify app.** Its rate limit covers every host together, and development mode caps how many
  users can be added; going past that needs Spotify's extended quota review, which also forbids games (see below).
- **The speaker picked in Now playing is kept in memory only,** so after a restart the no-active-device fallback
  (see Notes) has none until the host picks one again.
- **Liked Songs plays through an undocumented context.** If Spotify drops `spotify:user:<id>:collection`, playing
  from it fails with a Spotify error; sending its songs as a list would be the fallback.
- **Sessions can't be listed or revoked per host,** only by logging out on that browser, or by deleting the token
  file (which ends the host until they log in again).

- **A Spotify 429 could stall the tab.** spotipy retries a rate-limited call itself and sleeps for `Retry-After`,
  while the now-playing cache holds its lock, so every page's poll would wait behind it. Untested; failing fast and
  showing the last answer would be better.
- **Stale state right after a control.** A poll landing just after a tap can still get Spotify's old state, flip the
  screen back for a moment, and fill the server's 2-second cache with it. Better: the server caches the expected state
  after a control and returns it from the control endpoint, which would also replace the client's 1-second wait.
- **MusicBrainz calls are serialized under one lock, including the HTTP request.** That keeps the one-per-second
  rule simple, but a slow or retried request (up to 3 tries, 8 seconds each) holds up every other artist look-up.
- **Genre descriptions are found by name.** Wikidata's first hit whose description mentions genre, music or style
  wins, so an ambiguous genre name can show the wrong article. There's no rate limit or retry on Wikidata and
  Wikipedia calls.
- **Facts are per artist, first artist only.** Artist info, the album lookup and the fallback genres all use the
  track's first artist, so a feature shows the main artist's genres, and an album credited to several artists may
  not be found under the first one.
- **The disk cache never shrinks:** old rows are refreshed on use, never deleted (expired sessions included).
- **The video doesn't follow Spotify.** Once started it runs on its own; pausing, skipping or seeking in the app
  doesn't reach it.
- **The frontend has no tests,** only type checks and lint. The layer rules (below) are kept by hand; no linter
  such as Steiger checks them.
- **Retry logic is ad hoc.** The page retries the artist look-up 3 times every 5 seconds; the backend retries
  MusicBrainz on 503 as its Retry-After asks and remembers a failure for a minute; nothing else retries. A shared
  approach would make failures behave the same everywhere.
- **Not checked by hand:** a full room with a guest on another device, the song-end check (one extra poll when the
  song should finish), band members and samples on screen for more songs, the phone layout on a real iPhone (safe
  areas, a live round) rather than a narrow desktop window, and real controls with the optimistic state.
- **Icons are pinned copies** of Simple Icons 16.39.0; if a brand changes its mark, `brandIcons.ts` must be
  updated by hand.

## Similar apps

### Open source

| App | Kind | Music | Players use | Spotify Premium | Self-hosted | License | Answers checked by | Stars | Last update |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [Beatify](https://github.com/mholzi/beatify) | Home Assistant integration | Full tracks via Music Assistant, Sonos or Alexa; Spotify, Apple Music, Tidal, Plex and more | Own phone (QR join): year on a slider, or type the title and artist; optional multiple-choice artist bonus | A paid plan for streaming services | Yes (Home Assistant) | MIT | Automatic; players vote on close title answers | 241 | Dec 2026 |
| [Music Quiz](https://github.com/music-assistant/server/tree/dev/music_assistant/providers/music_quiz) | Music Assistant plugin (beta, in 2.10.15) | Full tracks from the Music Assistant library (Spotify, Jellyfin, local files…) on any of its speakers, or on every guest's phone | Own phone (QR join): multiple-choice song, timeline, title reveal, AI-worded trivia | Only if Spotify is the source | Yes (Music Assistant) | Apache-2.0 | Automatic | part of Music Assistant | Dec 2026 |
| [Quizify](https://github.com/anton-g/quizify) | Web app, local | Spotify | Any browser as a buzzer | Not stated | Yes (Vue, NestJS, MongoDB) | GPL-3.0 | Out loud, after the buzz | 18 | Jan 2022 |
| [Sonq](https://github.com/yanniz0r/sonq) | Web app, online | 30 s Deezer previews (dropped Spotify) | Own browser, first correct guess scores most | No | Partly (Bun, Docker) | None stated | Automatic | 3 | Nov 2026 |
| **Listen closer, play together** | Web app, room link | Full tracks on the host's Spotify Connect devices | Own phone: buzz Title / Artist / Both, others judge | Required (host only) | Yes (Docker) | None yet | The other players, Correct or Wrong | 0 | Dec 2026 |
| [TuneQuest](https://github.com/jpxd/tunequest) | Web app, Hitster-style | Spotify | Scan song cards, guess year and artist | Required | Yes (Next.js, Docker) | None stated | Players, against the card | 0 | Apr 2025 |

### Commercial apps

| App | Kind | Music | Players use | Spotify Premium | Answers checked by | Cost | Last update |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [BuzzerQuiz](https://apps.apple.com/app/id6757232157) | Phone app, local | Your Spotify playlists on a speaker | Own phone as a buzzer, fastest answers out loud to the host | Required for music | The host, out loud | Free | Jun 2026 |
| [Buzzer Connect](https://apps.apple.com/app/id6483760381) | Phone app, local | Spotify, controlled from the app | Own phone as a buzzer | Required | Out loud, after the buzz | Free | Apr 2026 |
| [Tapzz](https://apps.apple.com/app/id6754511325) (was Spotiguess) | Phone app, online and local | Short clips; Spotify optional for your own playlists | Pick the title from choices, or shout it out in the same room | Not stated | Automatic, or out loud in the same room | Free, subscription for unlimited quizzes | Nov 2026 |
| [Song Trivia](https://songtrivia.io/) | Web app and phone app, online | 10 s clips from its own catalogue | Own browser, join by code: pick the title from 4 choices, or type it | No, no account needed | Automatic | Free; Premium subscription in the app | 2026 (site) |
| [SongPop Party](https://apps.apple.com/app/id1551639567) | Game, online and local (Gameloft) | Its own licensed catalogue | Up to 8 players, multiple choice | No | Automatic | Not stated | Oct 2026 |
| [Music Roulette](https://apps.apple.com/app/id1086459730) | Phone app | Spotify | Guess which friend added each song to a shared playlist | Required | Automatic | Free | Jul 2021 |

Stars and last update are as of December 2026. Last update is the latest commit for open-source projects
and the latest App Store release for commercial apps (the site's copyright year for Song Trivia). The
commercial rows come from the apps' store listings and websites.

Beatify and Music Quiz are the closest: both are QR-join party games for a smart-home setup. Beatify runs in
Home Assistant and is the more polished party game, built around guessing the year, with 80 curated playlists
and many twists (steal, Triple-or-Nothing, Crowd Court votes on close answers); it fetches previews and release
years from outside services. Music Quiz is built into Music Assistant, needs no Home Assistant, plays from your
own library, and has a silent-disco mode where every guest hears the song on their own phone; it's still beta,
and only its optional AI features reach outside services. Both can play on the Pi speaker here, through Music
Assistant. Music Quiz is the one where you tap the song from a list of choices; in Beatify you slide to a year or
type the title and artist, and only its optional Artist Challenge and Movie Quiz bonuses are tap-to-choose.

What sets this one apart: players need no account, just the room link and a name, points drop every
5 seconds, you can claim just the title or just the artist for half the points, and the same site is a close-listening
companion for the host's Spotify.

### Lyrics companions

The Now playing tab against [Liner](https://liner-lyrics.pages.dev/), a free browser extension that puts lyrics and
their meaning beside the music (from its site, December 2026):

| | Liner | Now playing here |
| --- | --- | --- |
| Kind | Extension for Chrome and Firefox | Web app, installable on a phone (PWA) |
| Music it follows | What plays in the browser: YouTube, YouTube Music, Spotify, Apple Music, SoundCloud, Tidal | The host's Spotify on any device: phone, speaker, desktop app |
| Account | None | Spotify login (allowlisted hosts) |
| Synced lyrics | LRCLIB among other providers, plain lyrics when none is timed | LRCLIB, plain lyrics when none is timed |
| Meaning | Genius explanations per line, or all at once | Genius explanations per line, the song's description |
| Timing fix | Per song, and can send the fix to LRCLIB for everyone | Per song, kept in this browser |
| Wrong song found | Pick the right version or search | No |
| Translation | 60+ languages beside the original, with pronunciation | No |
| Lyrics on the video | Over YouTube's player, even fullscreen, and over Spotify's cover | The video below the lyrics |
| Learning and keeping | Learn a song by heart, save and share lines, a year in lyrics | No |
| About the song | — | Credits, samples and covers (playable), first release, tempo |
| About the artist and album | — | Where from, members, bio, genres, album reviews and links |
| Playback | The site's own player | Play, skip, seek, volume, speaker, your playlists and albums |

Liner is the better reader of the lyrics themselves: any music site, translations, fixing a bad match, learning
lines. This app is one place for both: the player and everything about the song are on the same page, so there's no
music tab and extension panel to keep open side by side. It goes wider around the song (who made it, what it samples,
the artist, the album) and follows Spotify on every device rather than the browser tab, phone included.

Spotify's [Developer Policy](https://developer.spotify.com/policy) (section III) says not to build games,
including trivia quizzes, with the Spotify Platform. Quizify and TuneQuest carry the same warning, and
[SonGuess](https://github.com/ike-gg/songuess) dropped Spotify import because of it. This project is meant
for private use with your own account; don't run it publicly or for a business.

## TODO

### Game

- [ ] Drop players who closed the page (heartbeat), so "Everyone gave up" doesn't wait for them and they
  leave the scoreboard.
- [ ] Decide whether the buzzer should see the song while others judge (now hidden from the buzzer unless
  they play alone).
- [ ] Keep rooms across restarts (scores, players, playlist), so a deploy doesn't end them.
- [ ] Rename the game's title "Music guesser" (join screen and header) to match the project name.
- [x] Multiple rooms: separate games, each with its own players, playlist and speaker, joined by a room link.
- [x] Log in with Spotify for hosts, so a room plays on its host's account and devices.
- [ ] Let the host remove a player, or hand the room's settings to another host.
- [ ] Idea: a remote mode for players in different places. Everyone logs in and the server plays the same song on
  each player's own speaker. Open problems: each player's Spotify app shows the title (honor system only), every
  player needs Premium and a place in the dashboard's user list, out-loud judging needs typed answers checked
  automatically instead, and each player's timer has to start when their own playback does. Until then, a voice
  call sharing the host's audio does the job with the room link as it is.

### Now playing

- [x] Seek: tap a lyric line or the progress bar to jump there.
- [x] Volume: a slider for the speaker.
- [ ] Shuffle and repeat controls, and a view of the queue.
- [x] Start something from the tab: pick a song from Liked Songs, your playlists or saved albums.
- [ ] Play a playlist or album from a pasted Spotify link, for Spotify's own playlists the library can't list.
- [ ] Search Spotify from the tab, to start a song that isn't in your library.
- [ ] A timing offset per song, for LRCLIB lyrics that run early or late.
- [ ] Word-by-word highlighting where LRCLIB has enhanced (per-word) timings.
- [ ] A fallback when LRCLIB has no lyrics: Genius's API has no lyrics text, so this needs another source.
- [x] Keep looked-up lyrics, artists and genres in `/data` so restarts and deploys don't make every song slow again.
- [ ] Push updates to open pages instead of each page polling every 3.5 seconds, so a change made in another
  Spotify app shows at once.
- [ ] A full-screen lyrics view for a TV or tablet.

Understanding the music, best value first. 1–3 are already in the Genius song data the tab fetches:

- [x] Credits: writers, producers and, for some songs, instruments or mix engineer (Genius `writer_artists`,
  `producer_artists`, `custom_performances`).
- [x] The original release date (Genius `release_date`), instead of the year of the edition Spotify plays (a
  remaster or reissue shows its own year).
- [x] Samples and covers: what the song samples or covers, and what later sampled or covered it (Genius
  `song_relationships`), each linking to that song, with its year when Genius has one.
- [x] Genres beside each sample or cover's artist: the artist's from MusicBrainz (not the song's), only for the rows
  on screen, fetched after the page's own artist and genre look-ups so those never wait behind them.
- [x] Play a sample or cover from its row: a play icon beside each one looks it up on Spotify by its Genius title and
  artist only when tapped (a song can list dozens), with the First release button's earliest-release pick and cache, and
  starts it after the songs that led to it (so Previous steps back through them), or says it isn't on Spotify. A
  "(Demo)" or live version asked for must be one, and the version word goes into the search, so Sia's cover of The
  Kinks' "I Go to Sleep (Demo)" looks for the demo (on a reissue) rather than a studio or live take. Search gives
  development-mode apps 10 results, so a common title can still miss.
- [x] What each genre means: a short description when you tap a genre pill (Wikidata finds the genre by name,
  its English Wikipedia article gives the summary).
- [x] About the artist: a short bio (Genius), where they're from, active years and band members (MusicBrainz).
- [x] The music video (YouTube, from the Genius song's media list).
- [ ] Per-song genres, ahead of the album's and the artist's (see "Genres per album, else per artist; not per
  song" in Technical decisions). Plan: Wikidata's genre (P136) for the song item performed by that artist, checked
  to be that artist's recording so a cover doesn't take the original's. Also tried and working, still not planned:
  Genius's song tags through curl_cffi (TLS impersonation, no browser or cookies needed; see "Genres per album,
  else per artist; not per song" in Technical decisions) — per recording and accurate on the hard cases, but noisy
  (places, language and form mixed with genres, so they need filtering), against Genius's terms, and at
  Cloudflare's mercy.
- [x] Tempo (BPM) beside the year, off by default (What to show), from Deezer's public API: no key, a search and up to three tracks per song, cached.
  Deezer measures it, so now and then it's double or half the felt beat (Massive Attack's "Teardrop" reads 154).
- [ ] Key and time signature. Spotify stopped giving these to new apps in November 2024 and AcousticBrainz froze in
  2022; GetSongBPM has them, with a key and a credit link.
- [ ] Song structure: mark the chorus by finding repeated blocks of lines in the synced lyrics (neither LRCLIB
  nor Genius's API has section labels).
- [ ] Links to the song's translations on Genius ("Translations: Español · Deutsch · Українська"), beside "This song on
  Genius": the Genius song the app already fetches lists them (`translation_songs`, with language and page), so no new
  requests and nothing scraped.
- [ ] Translations shown in the app, and explanations for lines Genius has none for: an AI model, and its API cost.
  Parsing sites was considered and left out: Genius's API lists translations but not their text, and its pages are
  against its terms to scrape and often refuse servers; LyricsTranslate (the most translations, Ukrainian included) has
  no API, forbids copying and is behind Cloudflare; Musixmatch has them only on paid commercial API plans; and
  translations of lyrics are copyrighted like the lyrics, so showing them, rather than linking, is the risky part. No
  site has per-line notes to stand in for Genius's: SongMeanings and the like have comment threads.
- [ ] Songs with a similar meaning. No source gives them: Genius's recommendation endpoints answer "Action forbidden for
  current scope", Spotify stopped giving recommendations to new apps in November 2024, and Last.fm's similar tracks go
  by listening, not meaning (and need Pro). Plan: send Claude the song's Genius description and explanations, ask for
  about eight songs on the same theme with a one-line reason each, keep only those Spotify search finds (so none is
  invented), and show them with the same play button as covers; one call per song, cached for good, about a cent or two,
  and an Anthropic API key in `.env`. Weaker on obscure songs, and leans to famous ones. The other way, embeddings of
  the lyrics of every song in the library (LRCLIB) compared to the one playing, finds only songs you already have, can't
  say why, and costs hundreds of requests and a local model, heavy on the Pi.
- [ ] Your own notes on a song or a line, kept in `/data`.
