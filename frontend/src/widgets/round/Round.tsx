import { Music } from "lucide-react";
import { TrackCard } from "../../entities/game/TrackCard";
import {
  CLAIM_TEXT,
  claimPoints,
  pointsAt,
  type Claim,
  type GameState,
} from "../../entities/game/model";
import type { Act } from "../../entities/game/useGame";
import { Countdown } from "./Countdown";
import { Avatar, Button, Card } from "../../shared/ui/ui";

const CLAIMS: Array<[Claim, string]> = [
  ["title", "Title"],
  ["artist", "Artist"],
  ["both", "Both"],
];

type Props = { state: GameState; busy: boolean; act: Act };

// The main card: what this round looks like in each phase.
export function Round({ state, elapsed, busy, act }: Props & { elapsed: number }) {
  return (
    <Card className="stage flex flex-col gap-5 text-center">
      {state.phase === "idle" && <Idle state={state} busy={busy} act={act} />}
      {state.phase === "playing" && (
        <Playing state={state} elapsed={elapsed} busy={busy} act={act} />
      )}
      {state.phase === "buzzed" && <Buzzed state={state} busy={busy} act={act} />}
      {state.phase === "revealed" && <Revealed state={state} busy={busy} act={act} />}
    </Card>
  );
}

function Idle({ state, busy, act }: Props) {
  return (
    <>
      <Music className="size-12 text-emerald-300" strokeWidth={1.75} />
      <p className="text-lg text-zinc-300">
        {state.playlist ? "Ready when you are." : "Add a playlist in the settings below to start."}
      </p>
      {state.playlist && (
        <Button onClick={() => act("next")} disabled={busy} className="py-4 text-lg">
          {busy ? "Starting…" : "Play a song"}
        </Button>
      )}
    </>
  );
}

function Playing({ state, elapsed, busy, act }: Props & { elapsed: number }) {
  const points = pointsAt(elapsed, state.config);
  return (
    <>
      <Countdown elapsed={elapsed} points={points} config={state.config} />
      <p className="sr-only">
        {points} points left, {Math.floor(elapsed)} seconds played.
      </p>
      {state.you_passed ? (
        <p className="rounded-2xl bg-white/5 px-4 py-3 text-zinc-300">
          You gave up. Waiting for the others…
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-zinc-400 uppercase">
            I know the…
          </p>
          <div className="buzz-row grid grid-cols-3 gap-2">
            {CLAIMS.map(([claim, label]) => (
              <Button
                key={claim}
                variant="buzz"
                className="flex flex-col items-center gap-0.5 py-5 text-lg"
                onClick={() => act("buzz", { claim })}
                disabled={busy || points === 0}
              >
                {label}
                <span className="text-xs font-medium opacity-90">
                  +{claimPoints(points, claim)}
                </span>
              </Button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => act("pass")} disabled={busy || points === 0}>
            I don’t know
          </Button>
        </div>
      )}
      {state.passed > 0 && (
        <p className="text-sm text-zinc-400" aria-live="polite">
          {state.passed} of {state.players.length} gave up
        </p>
      )}
    </>
  );
}

function Buzzed({ state, busy, act }: Props) {
  const canJudge = !state.is_buzzer || state.players.length === 1;
  return (
    <>
      <div className="flex flex-col items-center gap-2" aria-live="polite">
        <Avatar name={state.buzzer ?? "?"} size="size-14 text-2xl" />
        <p className="text-2xl font-bold">
          {state.is_buzzer ? "You know" : `${state.buzzer} knows`} the{" "}
          {state.claim && CLAIM_TEXT[state.claim]}
        </p>
        <p className="text-sm text-zinc-400">
          Buzzed at {state.elapsed.toFixed(1)}s for {state.buzz_points}{" "}
          {state.buzz_points === 1 ? "point" : "points"}
        </p>
      </div>
      {state.is_buzzer && !canJudge && (
        <p className="animate-pulse rounded-2xl bg-fuchsia-500/15 px-4 py-4 text-xl font-semibold text-fuchsia-200">
          Say your answer out loud!
        </p>
      )}
      {state.track && <TrackCard track={state.track} />}
      {canJudge && (
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="good"
            className="py-4 text-lg"
            onClick={() => act("judge", { correct: true })}
            disabled={busy}
          >
            Correct
          </Button>
          <Button
            variant="bad"
            className="py-4 text-lg"
            onClick={() => act("judge", { correct: false })}
            disabled={busy}
          >
            Wrong
          </Button>
        </div>
      )}
    </>
  );
}

function Revealed({ state, busy, act }: Props) {
  return (
    <>
      <ResultBanner state={state} />
      {state.track && <TrackCard track={state.track} large />}
      <Button onClick={() => act("next")} disabled={busy} className="py-4 text-lg">
        {busy ? "Starting…" : "Next song"}
      </Button>
    </>
  );
}

function ResultBanner({ state }: { state: GameState }) {
  const [text, tone] =
    state.result === "correct"
      ? [
          `${state.buzzer} got the ${state.claim && CLAIM_TEXT[state.claim]}! +${state.buzz_points}`,
          "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30",
        ]
      : state.result === "wrong"
        ? [`${state.buzzer} was wrong. −1`, "bg-rose-500/15 text-rose-300 ring-rose-500/30"]
        : state.result === "passed"
          ? ["Everyone gave up.", "bg-white/5 text-zinc-300 ring-white/10"]
          : ["Nobody got it.", "bg-white/5 text-zinc-300 ring-white/10"];
  return (
    <p aria-live="polite" className={`rounded-2xl px-4 py-3 text-xl font-bold ring-1 ${tone}`}>
      {text}
    </p>
  );
}
