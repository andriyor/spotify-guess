import {
  Calendar,
  Disc3,
  Metronome,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  UserRound,
} from "lucide-react";

// Transport icons are filled, like Spotify's; the small labels stay outlined.
const ICONS = {
  previous: SkipBack,
  next: SkipForward,
  play: Play,
  pause: Pause,
  artist: UserRound,
  album: Disc3,
  year: Calendar,
  tempo: Metronome,
};
const FILLED = new Set(["previous", "next", "play", "pause"]);

export function Icon({
  name,
  className = "size-5",
}: {
  name: keyof typeof ICONS;
  className?: string;
}) {
  const Glyph = ICONS[name];
  return (
    <Glyph className={`shrink-0 ${className}`} fill={FILLED.has(name) ? "currentColor" : "none"} />
  );
}
