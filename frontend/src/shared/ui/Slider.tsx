import { type PointerEvent, useRef } from "react";

type Props = {
  value: number;
  min?: number;
  max: number;
  step?: number;
  label: string;
  // muted: grey and smaller, for a control less used than the green one beside it.
  muted?: boolean;
  valueText: string;
  disabled?: boolean;
  // While dragging or stepping with the keyboard.
  onChange: (value: number) => void;
  // Once the drag or key press ends: the place to send the value.
  onCommit: () => void;
};

// A thin bar with a 24px touch area that jumps to where it's tapped (an iOS range input only moves by its handle).
// The real range input sits invisible on top for the keyboard and screen readers; pointers are handled here.
export function Slider({
  value,
  min = 0,
  max,
  step = 1,
  label,
  muted,
  valueText,
  disabled,
  onChange,
  onCommit,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;

  function seekTo(e: PointerEvent) {
    const rect = ref.current!.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onChange(min + Math.round((fraction * (max - min)) / step) * step);
  }

  return (
    <div
      ref={ref}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) {
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        seekTo(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seekTo(e)}
      onPointerUp={onCommit}
      onPointerCancel={onCommit}
      // touch-none: a swipe starting on the bar moves it instead of scrolling the page and seeking by accident.
      className={`group relative flex h-6 flex-1 touch-none items-center ${disabled ? "opacity-50" : "cursor-pointer"}`}
    >
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className={`h-full ${muted ? "bg-zinc-400" : "bg-emerald-400"}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div
        aria-hidden
        className={`absolute ${muted ? "size-3" : "size-3.5"} -translate-x-1/2 rounded-full bg-white shadow ring-emerald-400 transition-transform group-active:scale-125 group-has-focus-visible:ring-2`}
        style={{ left: `${percent}%` }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
        onKeyUp={onCommit}
        onBlur={onCommit}
        className="pointer-events-none absolute inset-0 w-full opacity-0"
      />
    </div>
  );
}
