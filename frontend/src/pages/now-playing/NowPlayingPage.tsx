import { useEffect, useEffectEvent, useState } from "react";
import { useArtist, useGenres } from "../../entities/artist/queries";
import { useLyrics, useNowPlaying, usePlayerControl, useTempo } from "../../entities/song/queries";
import { LibraryInline } from "../../features/pick-from-library/LibraryPicker";
import { useInfoSettings } from "../../shared/lib/infoSettings";
import { ErrorBox } from "../../shared/ui/ui";
import { PlayerBar } from "../../widgets/player-bar/PlayerBar";
import { SongLyrics } from "./SongLyrics";

// Check this long after the song should have ended, so Spotify has moved to the next one.
const SONG_END_GRACE_MS = 800;
const TICK_MS = 200;
export function NowPlayingPage() {
  const nowPlaying = useNowPlaying();
  const playback = nowPlaying.data ?? null;
  const receivedAt = nowPlaying.dataUpdatedAt;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(tick);
  }, []);

  const shown = playback && !playback.hidden ? playback : null;
  const track = shown?.track ?? null;

  // Show the next song when this one ends instead of waiting for the next poll.
  const playing = shown?.is_playing ?? false;
  const remainingMs = track && shown ? track.duration_ms - shown.progress_ms : null;
  const { refetch } = nowPlaying;
  useEffect(() => {
    if (!playing || remainingMs === null) {
      return;
    }
    const id = setTimeout(() => void refetch(), Math.max(0, remainingMs) + SONG_END_GRACE_MS);
    return () => clearTimeout(id);
  }, [playing, remainingMs, receivedAt, refetch]);

  const lyrics = useLyrics(track?.id ?? null);

  // Facts describe the artist, so look them up per first artist. Genres are the album's, else the artist's
  // (the server picks), shown once that answer is in.
  const [info] = useInfoSettings();
  // A source switched off in the settings isn't asked at all.
  const artist = useArtist(info.artist ? (track?.artists[0] ?? null) : null);
  const genres = useGenres(
    info.genres ? (track?.artists[0] ?? null) : null,
    info.genres ? (track?.album ?? null) : null,
  );
  const tempo = useTempo(info.tempo ? (track?.id ?? null) : null);
  const shownArtist = artist.data ?? null;
  const shownGenres = genres.data?.genres ?? [];
  const genresFrom = genres.data?.from ?? null;

  // Genius knows when the song first came out; Spotify's year is the edition playing.
  const genius = lyrics.data?.released ?? null;
  // Genius sometimes dates a later single; the album playing then is the earliest release we know of.
  const released = genius && (!track?.year || genius.year < track.year) ? genius : null;

  const { control: act, mutation: action } = usePlayerControl();
  // A failed tap shows until the next poll, like a failed poll does.
  const actionError = action.error && action.submittedAt >= receivedAt ? action.error.message : "";
  const error = nowPlaying.error?.message || actionError;

  const seek = (ms: number) => act("/api/seek", { position_ms: Math.max(0, Math.round(ms)) });

  // Space plays and pauses, like in a music app, unless the key belongs to a field or button that has focus.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (
      e.code !== "Space" ||
      e.repeat ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      target.closest("input, textarea, select, button, a, summary, [contenteditable]")
    ) {
      return;
    }
    e.preventDefault(); // instead of scrolling the page
    if (shown && !action.isPending) {
      void act("/api/player/play-pause");
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Spotify reports the position at poll time; count forward from there so lyrics move smoothly.
  const position = shown
    ? Math.min(
        shown.progress_ms + (shown.is_playing ? now - receivedAt : 0),
        track?.duration_ms ?? Infinity,
      )
    : 0;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:py-6">
      {error && <ErrorBox message={error} />}

      {playback && (
        <PlayerBar
          playback={playback}
          positionMs={position}
          genres={playback.hidden ? [] : shownGenres}
          genresFrom={genresFrom}
          released={released}
          bpm={playback.hidden ? null : (tempo.data ?? null)}
          busy={action.isPending}
          onAct={act}
          onSeek={(ms) => void seek(ms)}
        />
      )}

      {shown && !track && (
        <LibraryInline busy={action.isPending} onAct={act} currentTrackId={null} />
      )}

      {shown && track && lyrics.isPending && (
        <p className="text-center text-sm text-zinc-500">Looking up lyrics…</p>
      )}
      {shown && track && lyrics.error && <ErrorBox message={lyrics.error.message} />}
      {shown && track && lyrics.data && (
        <SongLyrics
          key={track.id}
          trackId={track.id}
          data={{ ...lyrics.data, released }}
          artist={shownArtist}
          albumLinks={genres.data?.album_links ?? {}}
          search={`${track.artists[0] ?? ""} ${track.name}`}
          positionMs={position}
          onSeek={seek}
          busy={action.isPending}
          onAct={act}
        />
      )}
    </main>
  );
}
