import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Play, X } from "lucide-react";
import { useState } from "react";
import { findQuery } from "../../entities/song/queries";
import type { Body } from "../../shared/api/client";

// Beside a sample or cover: looks it up on Spotify only when tapped (a song can list dozens), then plays it with
// the song it was found from just before it, so Previous goes back there; or says it isn't on Spotify.
export function PlayFound({
  name,
  artists,
  busy,
  onAct,
  backUri,
  small = false,
}: {
  name: string;
  // Credited artists, the first one shown. All are tried: "Cry For You - Acoustic" is Petra Marklund's, its
  // studio original only September's.
  artists: Array<string>;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
  // The song whose card lists this one.
  backUri: string;
  // Inside a chip (the player's "Live version of") rather than beside a list row.
  small?: boolean;
}) {
  const artist = artists[0];
  const size = small ? "size-5" : "size-8";
  const icon = small ? "size-2.5" : "size-3.5";
  const client = useQueryClient();
  const [state, setState] = useState<"idle" | "looking" | "missing" | "failed">("idle");
  if (state === "missing") {
    return (
      <span
        role="img"
        aria-label="Not on Spotify"
        title="Not on Spotify"
        className={`grid ${size} shrink-0 place-items-center rounded-full bg-white/5 text-zinc-500`}
      >
        <X className={icon} />
      </span>
    );
  }
  const play = async () => {
    setState("looking");
    try {
      const found = await client.fetchQuery(findQuery(name, artists));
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
      className={`grid ${size} shrink-0 place-items-center rounded-full text-emerald-950 transition disabled:opacity-50 ${state === "failed" ? "bg-red-400 hover:bg-red-300" : "bg-emerald-400 hover:bg-emerald-300"}`}
    >
      {state === "looking" ? (
        <Loader2 className={`${icon} animate-spin`} />
      ) : (
        <Play className={`ml-0.5 ${icon}`} fill="currentColor" />
      )}
    </button>
  );
}
