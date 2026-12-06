import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Play } from "lucide-react";
import { useState } from "react";
import type { OriginalVersion } from "../../entities/song/queries";
import { api, type Body } from "../../shared/api/client";

// Beside a sample or cover: looks it up on Spotify only when tapped (a song can list dozens), then plays it
// within its album, or says it isn't on Spotify.
export function PlayFound({
  name,
  artist,
  busy,
  onAct,
}: {
  name: string;
  artist: string;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
}) {
  const client = useQueryClient();
  const [state, setState] = useState<"idle" | "looking" | "missing" | "failed">("idle");
  if (state === "missing") {
    return <span className="ml-1 text-xs text-zinc-500">not on Spotify</span>;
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
      await onAct("/api/play-in-context", { track_uri: found.uri, context_uri: found.album_uri });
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
      className={`mr-1 inline-grid size-4 translate-y-0.5 place-items-center rounded-full bg-emerald-400 text-emerald-950 transition hover:bg-emerald-300 disabled:opacity-50 ${state === "failed" ? "bg-red-400" : ""}`}
    >
      {state === "looking" ? (
        <Loader2 className="size-2.5 animate-spin" />
      ) : (
        <Play className="ml-px size-2.5" fill="currentColor" />
      )}
    </button>
  );
}
