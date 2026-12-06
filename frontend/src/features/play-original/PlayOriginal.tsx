import { useInfoSettings } from "../../shared/lib/infoSettings";
import { Play } from "lucide-react";
import { useOriginal } from "../../entities/song/queries";
import type { Body } from "../../shared/api/client";

// "First release": shown only when an edition from a later year is playing (a compilation, a reissue); plays the
// song's first release on Spotify within its album.
export function PlayOriginal({
  trackId,
  busy,
  onAct,
}: {
  trackId: string;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
}) {
  const [info] = useInfoSettings();
  const { data: original } = useOriginal(info.firstRelease ? trackId : null);
  if (!original) {
    return null;
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        void onAct("/api/play-in-context", {
          track_uri: original.uri,
          context_uri: original.album_uri,
        })
      }
      title={`Play the first release: “${original.name}” from ${original.album} (${original.year})`}
      className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-emerald-400/10 py-0.5 pr-2.5 pl-0.5 text-xs ring-1 ring-emerald-400/30 transition hover:bg-emerald-400/20 disabled:opacity-50"
    >
      <span className="grid size-4 shrink-0 place-items-center rounded-full bg-emerald-400 text-emerald-950">
        <Play className="ml-px size-2.5" fill="currentColor" />
      </span>
      <span className="shrink-0 font-semibold text-emerald-200">First release</span>
      <span className="truncate text-zinc-300">
        {original.album} · {original.year}
      </span>
    </button>
  );
}
