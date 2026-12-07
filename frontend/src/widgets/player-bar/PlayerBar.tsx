import { useEffect, useRef, useState } from "react";
import type { NowPlayingState } from "../../entities/song/model";
import type { Body } from "../../shared/api/client";
import { GenrePanel, GenrePills } from "../../features/explain-genre/GenreInfo";
import { useGenreInfo } from "../../features/explain-genre/useGenreInfo";
import { LibraryButton } from "../../features/pick-from-library/LibraryPicker";
import { PlayOriginal } from "../../features/play-original/PlayOriginal";
import { VersionOf } from "../../features/version-of/VersionOf";
import { DevicePicker } from "../../features/pick-device/DevicePicker";
import { CoverButton } from "../../features/view-cover/CoverButton";
import { Button, Card } from "../../shared/ui/ui";
import { Icon } from "./Icon";
import { MiniPlayer } from "./MiniPlayer";
import { SeekBar } from "./SeekBar";
import { VolumeSlider } from "./VolumeSlider";

type Props = {
  playback: NowPlayingState;
  positionMs: number;
  genres: Array<string>;
  // Whose genres they are: the album playing, or the artist when MusicBrainz has none for the album.
  genresFrom: "album" | "artist" | null;
  // The first release when Genius knows an earlier one than the edition playing.
  released: { date: string | null; year: string } | null;
  // Beats per minute from Deezer; null when unknown.
  bpm: number | null;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
  onSeek: (ms: number) => void;
};

// The song playing, its controls and the speaker; stays at the top while the lyrics scroll under it.
export function PlayerBar({
  playback,
  positionMs: position,
  genres,
  genresFrom,
  released,
  bpm,
  busy,
  onAct,
  onSeek,
}: Props) {
  const shown = playback.hidden ? null : playback;
  const track = shown?.track ?? null;
  const firstYear = released?.year ?? null;
  const genre = useGenreInfo();
  // The mini player is only needed once the full card has scrolled away.
  const cardRef = useRef<HTMLElement>(null);
  const [cardVisible, setCardVisible] = useState(true);
  useEffect(() => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setCardVisible(entry.isIntersecting));
    observer.observe(card);
    return () => observer.disconnect();
  }, []);
  const controls = (size: string) =>
    shown && (
      <div className="flex gap-1">
        <Button
          variant="ghost"
          className={`grid place-items-center p-0! ${size}`}
          disabled={busy}
          onClick={() => onAct("/api/player/previous")}
          aria-label="Previous"
        >
          <Icon name="previous" />
        </Button>
        <Button
          className={`grid place-items-center p-0! ${size}`}
          disabled={busy}
          onClick={() => onAct("/api/player/play-pause")}
          aria-label={shown.is_playing ? "Pause" : "Play"}
        >
          <Icon name={shown.is_playing ? "pause" : "play"} />
        </Button>
        <Button
          variant="ghost"
          className={`grid place-items-center p-0! ${size}`}
          disabled={busy}
          onClick={() => onAct("/api/player/next")}
          aria-label="Next"
        >
          <Icon name="next" />
        </Button>
      </div>
    );

  return (
    <>
      <Card
        ref={cardRef}
        className="relative z-10 sm:sticky sm:top-2 flex flex-col gap-3 bg-zinc-900! p-3"
        pad={false}
      >
        {/* On a phone the genres and chips run full width under the cover; from tablet width they stay beside it. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          {track?.image ? (
            <CoverButton
              image={track.image}
              album={track.album}
              className="size-14 self-start rounded-xl sm:row-span-2 sm:size-16 sm:self-center"
            />
          ) : (
            <div className="size-14 shrink-0 self-start rounded-xl bg-white/5 sm:row-span-2 sm:size-16 sm:self-center" />
          )}
          <div className="min-w-0">
            <p className="truncate font-bold">
              {playback.hidden ? "A round is in progress" : (track?.name ?? "Nothing playing")}
            </p>
            {track && !playback.hidden ? (
              // Icons tell artist, album and year apart; the hidden labels say it for screen readers.
              <dl className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
                <div title="Artists" className="flex min-w-0 items-center gap-1 text-zinc-200">
                  <dt className="sr-only">Artists</dt>
                  <Icon name="artist" className="size-3.5 text-zinc-500" />
                  <dd className="truncate">{track.artists.join(", ")}</dd>
                </div>
                <div title="Album" className="flex min-w-0 items-center gap-1 text-zinc-400">
                  <dt className="sr-only">Album</dt>
                  <Icon name="album" className="size-3.5 text-zinc-500" />
                  <dd className="truncate">{track.album}</dd>
                </div>
                {(firstYear ?? track.year) && (
                  <div
                    title={
                      firstYear && firstYear !== track.year
                        ? `First released ${released?.date ?? firstYear}; this edition ${track.year}`
                        : "Released"
                    }
                    className="flex shrink-0 items-center gap-1 text-zinc-400 tabular-nums"
                  >
                    <dt className="sr-only">Released</dt>
                    <Icon name="year" className="size-3.5 text-zinc-500" />
                    <dd>
                      {firstYear ?? track.year}
                      {firstYear && track.year && firstYear !== track.year && (
                        <span className="text-zinc-500"> · edition {track.year}</span>
                      )}
                    </dd>
                  </div>
                )}
                {bpm && (
                  <div
                    title="Tempo, measured by Deezer: now and then double or half the beat you feel"
                    className="flex shrink-0 items-center gap-1 text-zinc-400 tabular-nums"
                  >
                    <dt className="sr-only">Tempo</dt>
                    <Icon name="tempo" className="size-3.5 text-zinc-500" />
                    <dd>{Math.round(bpm)} BPM</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="truncate text-sm text-zinc-400">
                {playback.hidden
                  ? "The song shows up again once the answer is revealed"
                  : "Start Spotify on any device"}
              </p>
            )}
          </div>
          {shown && (
            <div className="hidden sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:flex">
              {controls("size-10")}
            </div>
          )}
          <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
            {!playback.hidden && <GenrePills genres={genres} from={genresFrom} {...genre} />}
            {track && !playback.hidden && (
              <div className="flex flex-wrap gap-x-2">
                <VersionOf track={track} busy={busy} onAct={onAct} />
                <PlayOriginal trackId={track.id} busy={busy} onAct={onAct} />
              </div>
            )}
          </div>
        </div>

        <GenrePanel genres={genres} {...genre} />

        {track && <SeekBar positionMs={position} durationMs={track.duration_ms} onSeek={onSeek} />}

        <VolumeSlider volumePercent={shown?.device?.volume_percent ?? null} onAct={onAct} />

        {/* On a phone the buttons get their own row under the slider, larger for thumbs. */}
        {shown && (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center sm:hidden">
            <div>
              <DevicePicker
                compact
                current={shown.device}
                busy={busy}
                onSelect={(deviceId) => onAct("/api/transfer", { device_id: deviceId })}
              />
            </div>
            {controls("size-12")}
            <div className="justify-self-end">
              {track && <LibraryButton busy={busy} onAct={onAct} currentTrackId={track.id} />}
            </div>
          </div>
        )}

        {shown && (
          <div className="hidden items-start gap-2 sm:flex">
            <div className="min-w-0 flex-1">
              <DevicePicker
                current={shown.device}
                busy={busy}
                onSelect={(deviceId) => onAct("/api/transfer", { device_id: deviceId })}
              />
            </div>
            {track && <LibraryButton busy={busy} onAct={onAct} currentTrackId={track.id} />}
          </div>
        )}
      </Card>

      {shown && track && (
        <MiniPlayer
          track={track}
          isPlaying={shown.is_playing}
          positionMs={position}
          cardVisible={cardVisible}
          busy={busy}
          onAct={onAct}
        />
      )}
    </>
  );
}
