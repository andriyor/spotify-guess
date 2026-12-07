import type { NowPlayingTrack } from "../../entities/song/model";
import type { Body } from "../../shared/api/client";
import { Button } from "../../shared/ui/ui";
import { Icon } from "./Icon";

// A phone's mini player: the song and play/pause stay in reach at the bottom while the lyrics scroll. Slides away
// while the full card is on screen.
export function MiniPlayer({
  track,
  isPlaying,
  positionMs: position,
  cardVisible,
  busy,
  onAct,
}: {
  track: NowPlayingTrack;
  isPlaying: boolean;
  positionMs: number;
  cardVisible: boolean;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
}) {
  return (
    <div
      inert={cardVisible}
      className={`fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-zinc-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-300 sm:hidden ${cardVisible ? "translate-y-full" : "translate-y-0"}`}
    >
      <div
        aria-hidden="true"
        className="h-0.5 bg-emerald-400"
        style={{ width: `${Math.min(100, (position / track.duration_ms) * 100)}%` }}
      />
      <div className="flex items-center gap-3 px-4 py-2">
        {track.image && (
          <img src={track.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">{track.name}</p>
          <p className="truncate text-xs text-zinc-400">{track.artists.join(", ")}</p>
        </div>
        <Button
          className="grid size-11 shrink-0 place-items-center rounded-full p-0!"
          disabled={busy}
          onClick={() => onAct("/api/player/play-pause")}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          <Icon name={isPlaying ? "pause" : "play"} />
        </Button>
      </div>
    </div>
  );
}
