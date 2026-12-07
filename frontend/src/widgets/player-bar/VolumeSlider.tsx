import { Volume1, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import type { Body } from "../../shared/api/client";
import { Slider } from "../../shared/ui/Slider";

// The speaker's volume; a web page can't hear the phone's volume buttons, so this stands in for them. Nothing for a
// speaker that doesn't take volume from the Web API (volumePercent null).
export function VolumeSlider({
  volumePercent,
  onAct,
}: {
  volumePercent: number | null;
  onAct: (path: string, body?: Body) => Promise<boolean>;
}) {
  // One request on release, not one per step of the drag.
  const [dragVolume, setDragVolume] = useState<number | null>(null);
  function commitVolume() {
    if (dragVolume === null) {
      return;
    }
    void onAct("/api/volume", { volume_percent: dragVolume });
    setDragVolume(null);
  }
  const volume = dragVolume ?? volumePercent;
  if (volume === null) {
    return null;
  }
  const VolumeIcon = volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;
  return (
    <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
      <span className="w-9 shrink-0" aria-hidden="true">
        <VolumeIcon className="size-4" />
      </span>
      <Slider
        value={volume}
        max={100}
        label="Speaker volume"
        muted
        valueText={`${volume}%`}
        onChange={setDragVolume}
        onCommit={commitVolume}
      />
      <span className="w-9 text-right">{volume}%</span>
    </div>
  );
}
