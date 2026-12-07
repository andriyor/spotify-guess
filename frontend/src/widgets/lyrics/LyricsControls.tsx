import {
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
  TextAlignStart,
  Timer,
  WholeWord,
} from "lucide-react";

const OFFSET_STEP_MS = 500;

// The pill both lyrics controls sit in, styled like the page tabs.
const PILL = "flex items-center rounded-full bg-white/5 p-1 ring-1 ring-white/10";
const SEGMENT =
  "flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold transition disabled:cursor-default";

// Lines or Words: how the line being sung lights up, for songs with word times. Kept in this browser.
export function HighlightToggle({
  byWord,
  onChange,
}: {
  byWord: boolean;
  onChange: (on: boolean) => void;
}) {
  const option = (on: boolean, Icon: LucideIcon, label: string) => (
    <button
      type="button"
      aria-pressed={byWord === on}
      title={label}
      onClick={() => onChange(on)}
      className={`${SEGMENT} ${byWord === on ? "bg-white/15 text-white" : "text-zinc-400 hover:text-zinc-200"}`}
    >
      <Icon className="size-4" />
      {/* Icons alone on a phone, so both pills fit one row. */}
      <span className="sr-only sm:not-sr-only">{label}</span>
    </button>
  );
  return (
    <div className={PILL} role="group" aria-label="Highlight the song by">
      {option(false, TextAlignStart, "Lines")}
      {option(true, WholeWord, "Words")}
    </div>
  );
}

// ‹ and › move the lyrics earlier or later against the song (left is earlier, like a timeline); the middle shows
// the shift and resets it.
export function OffsetControl({
  offset,
  onChange,
}: {
  offset: number;
  onChange: (ms: number) => void;
}) {
  const step = (sign: 1 | -1, Icon: LucideIcon, label: string) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => onChange(offset + sign * OFFSET_STEP_MS)}
      className={`${SEGMENT} px-2 text-zinc-300 hover:bg-white/10 hover:text-white`}
    >
      <Icon className="size-4" />
    </button>
  );
  const shift = `${Math.abs(offset / 1000)} s ${offset > 0 ? "early" : "late"}`;
  return (
    <div className={PILL} role="group" aria-label="Lyrics timing">
      {step(1, ChevronLeft, "Show lyrics earlier")}
      <button
        type="button"
        title={offset === 0 ? "Lyrics timing" : "Reset timing"}
        disabled={offset === 0}
        onClick={() => onChange(0)}
        className={`${SEGMENT} min-w-28 justify-center tabular-nums ${offset === 0 ? "text-zinc-400" : "bg-white/15 text-white hover:bg-white/20"}`}
      >
        <Timer className="size-4" />
        {offset === 0 ? "In sync" : shift}
      </button>
      {step(-1, ChevronRight, "Show lyrics later")}
    </div>
  );
}
