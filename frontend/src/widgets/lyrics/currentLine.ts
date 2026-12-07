import type { LyricsData } from "../../entities/song/model";

// Highlight a line slightly early: the eye reads ahead of the voice.
const LEAD_MS = 300;

// The line being sung (the last one started by now), or -1 before the first or for unsynced lyrics.
export function currentLine(data: LyricsData, positionMs: number): number {
  if (!data.synced) {
    return -1;
  }
  let current = -1;
  data.lines.forEach((line, i) => {
    if (line.t_ms !== null && line.t_ms <= positionMs + LEAD_MS) {
      current = i;
    }
  });
  return current;
}
