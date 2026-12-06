import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Play, X } from "lucide-react";
import { useState } from "react";
import type { OriginalVersion } from "../../entities/song/queries";
import { api, type Body } from "../../shared/api/client";

// Beside a sample or cover: looks it up on Spotify only when tapped (a song can list dozens), then plays it with
// the song it was found from just before it, so Previous goes back there; or says it isn't on Spotify.
export function PlayFound({
  name,
  artist,
  busy,
  onAct,
  backUri,
}: {
  name: string;
  artist: string;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
  // The song whose card lists this one.
  backUri: string;
}) {
  const client = useQueryClient();
  const [state, setState] = useState<"idle" | "looking" | "missing" | "failed">("idle");
  if (state === "missing") {
    return (
      <span
        role="img"
        aria-label="Not on Spotify"
        title="Not on Spotify"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-white/5 text-zinc-500"
      >
        <X className="size-3.5" />
      </span>
    );
  }
  const play = async () => {
    setState("looking");
    try {
      const found = await client.fetchQuery({
        queryKey: ["find", name, artist],
        queryFn: () =>
          api<{ track: OriginalVersion }>(
            `/api/find?${new URLSearchParams({ title: name, artist })}`,
          ).then((d) => d.track),
        staleTime: Infinity,
      });
      if (!found) {
        setState("missing");
        return;
      }
      await onAct("/api/play-after", { track_uri: found.uri, back_uri: backUri });
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <button
      type="button"
      disabled={busy || state === "looking"}
      onClick={() => void play()}
      title={
        state === "failed"
          ? "Couldn’t look it up, tap to retry"
          : `Play “${name}” by ${artist} on Spotify`
      }
      aria-label={`Play ${name} by ${artist}`}
      className={`grid size-8 shrink-0 place-items-center rounded-full text-emerald-950 transition disabled:opacity-50 ${state === "failed" ? "bg-red-400 hover:bg-red-300" : "bg-emerald-400 hover:bg-emerald-300"}`}
    >
      {state === "looking" ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Play className="ml-0.5 size-3.5" fill="currentColor" />
      )}
    </button>
  );
}
