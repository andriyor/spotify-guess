import { Repeat } from "lucide-react";
import { useLyrics } from "../../entities/song/queries";

// Genius's relations that make the playing song another artist's or another take's version of a song.
const VERSION_OF = ["Cover of", "Remix of", "Live version of"];

// "Cover of · I Go to Sleep (Demo) · The Kinks" under the title, so a cover reads as one at a glance. From the
// lyrics the page already loads (same query, no extra request); the Song card lists it with a play button.
export function VersionOf({ trackId }: { trackId: string }) {
  const { data } = useLyrics(trackId);
  const relation = data?.relations.find((r) => VERSION_OF.includes(r.type));
  const song = relation?.songs[0];
  if (!relation || !song) {
    return null;
  }
  // No year: Genius dates the release, which for an original can be decades after the recording (the Kinks demo
  // of 1965 came out in 1998), so it read as older covers coming before their original.
  const what = [song.name ?? song.title, song.artist].filter(Boolean).join(" · ");
  return (
    <p
      title={`${relation.type} ${song.title}`}
      className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-amber-400/10 py-0.5 pr-2.5 pl-1.5 text-xs ring-1 ring-amber-400/30"
    >
      <Repeat className="size-3 shrink-0 text-amber-300" aria-hidden />
      <span className="shrink-0 font-semibold text-amber-200">{relation.type}</span>
      <span className="truncate text-zinc-300">{what}</span>
    </p>
  );
}
