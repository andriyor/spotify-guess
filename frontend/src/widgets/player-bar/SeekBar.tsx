import { useState } from "react";
import { clock } from "../../shared/lib/clock";
import { Slider } from "../../shared/ui/Slider";

// The position in the song, with the time gone and the length; a drag seeks once, on release.
export function SeekBar({
  positionMs: position,
  durationMs,
  onSeek,
}: {
  positionMs: number;
  durationMs: number;
  onSeek: (ms: number) => void;
}) {
  // Where the progress slider is while it's being dragged; sent to Spotify on release.
  const [dragMs, setDragMs] = useState<number | null>(null);
  function commitDrag() {
    if (dragMs === null) {
      return;
    }
    onSeek(dragMs);
    setDragMs(null);
  }
  return (
    <div className="flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
      <span className="w-9">{clock(dragMs ?? position)}</span>
      <Slider
        value={dragMs ?? position}
        max={durationMs}
        step={1000}
        label="Position in the song"
        valueText={clock(dragMs ?? position)}
        onChange={setDragMs}
        onCommit={commitDrag}
      />
      <span className="w-9 text-right">{clock(durationMs)}</span>
    </div>
  );
}
