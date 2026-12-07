import { useState } from "react";
import { useArtistsGenres } from "../../entities/artist/queries";
import type { LyricsData } from "../../entities/song/model";
import { PlayFound } from "../../features/play-original/PlayFound";
import type { Body } from "../../shared/api/client";
import { useInfoSettings } from "../../shared/lib/infoSettings";
const SHOWN_RELATED = 3;

// trackId: the song whose card this is, for Previous to go back to from a sample or cover played here.
export type Act = {
  trackId: string;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
};

const compact = new Intl.NumberFormat("en", { notation: "compact" });

// One relation ("Covered by"): a row per song, most viewed on Genius first (the server sorts), each with a play
// button, the song over its artist, and its page views as a bar.
export function Related({
  type,
  songs,
  trackId,
  busy,
  onAct,
}: LyricsData["relations"][number] & Act) {
  const [all, setAll] = useState(false);
  const top = Math.max(0, ...songs.map((s) => s.pageviews ?? 0));
  const shown = all ? songs : songs.slice(0, SHOWN_RELATED);
  // Only for the rows on screen: each artist costs MusicBrainz requests at one a second.
  const [info] = useInfoSettings();
  const artistGenres = useArtistsGenres(shown.map((s) => (info.coverGenres ? s.artist : null)));
  return (
    <section className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-label font-semibold tracking-wider text-emerald-300 uppercase">
          {type} <span className="text-zinc-500">· {songs.length}</span>
        </h3>
        {/* Above the numbers: they count people reading the lyrics, not plays. */}
        {top > 0 && (
          <span
            title="Views of each song's lyrics page on Genius, not plays"
            className="text-xs text-zinc-400"
          >
            Genius lyrics views
          </span>
        )}
      </div>
      <ol className="-mx-2 flex flex-col">
        {shown.map((s, i) => (
          <li
            key={`${s.title}-${s.url}`}
            className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-white/5"
          >
            {s.name && s.artist ? (
              <PlayFound
                name={s.name}
                artists={[s.artist]}
                busy={busy}
                onAct={onAct}
                backUri={`spotify:track:${trackId}`}
              />
            ) : (
              <span className="size-8 shrink-0" />
            )}
            <span className="min-w-0 flex-1 leading-tight">
              {s.url ? (
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  title="Open on Genius"
                  className="block truncate font-medium text-zinc-100 hover:underline"
                >
                  {s.name ?? s.title}
                </a>
              ) : (
                <span className="block truncate font-medium text-zinc-100">
                  {s.name ?? s.title}
                </span>
              )}
              {s.artist && (
                <span className="block truncate text-xs text-zinc-300">
                  {s.artist}
                  {s.year && <span className="tabular-nums"> · {s.year}</span>}
                  {artistGenres[i]?.length ? (
                    <span
                      className="text-zinc-400"
                      title={`${s.artist}'s genres on MusicBrainz (the artist's, not this song's)`}
                    >
                      {" · "}
                      {artistGenres[i]?.join(", ")}
                    </span>
                  ) : null}
                </span>
              )}
            </span>
            {s.pageviews != null && top > 0 && (
              <span
                className="flex shrink-0 items-center gap-2"
                title={`${s.pageviews.toLocaleString()} views of the lyrics page on Genius (not plays)`}
              >
                <span className="h-1 w-10 overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-emerald-400/70"
                    style={{ width: `${Math.max(6, (s.pageviews / top) * 100)}%` }}
                  />
                </span>
                <span className="w-10 text-right text-xs text-zinc-400 tabular-nums">
                  <span className="sr-only">Genius lyrics page views: </span>
                  {compact.format(s.pageviews)}
                </span>
              </span>
            )}
          </li>
        ))}
      </ol>
      {songs.length > SHOWN_RELATED && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="self-start rounded-full px-2 py-1 text-xs font-semibold text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
        >
          {all ? "Show fewer" : `Show all ${songs.length}`}
        </button>
      )}
    </section>
  );
}
