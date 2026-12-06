import { useInfoSettings } from "../../shared/lib/infoSettings";
import { Calendar, Eye, Music } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { ArtistInfo } from "../../entities/artist/model";
import { useArtistsGenres } from "../../entities/artist/queries";
import type { LyricsData } from "../../entities/song/model";
import { PlayFound } from "../../features/play-original/PlayFound";
import type { Body } from "../../shared/api/client";
import { FoldCard, LongText } from "../../shared/ui/ui";

const SHOWN_RELATED = 3;

// trackId: the song whose card this is, for Previous to go back to from a sample or cover played here.
type Act = {
  trackId: string;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
};

const compact = new Intl.NumberFormat("en", { notation: "compact" });

// One relation ("Covered by"): a row per song, most viewed on Genius first (the server sorts), each with a play
// button, the song over its artist, and its page views as a bar.
function Related({ type, songs, trackId, busy, onAct }: LyricsData["relations"][number] & Act) {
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
                artist={s.artist}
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

type Row = { label: string; value: ReactNode };

function Rows({ rows }: { rows: Array<Row> }) {
  return (
    <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-1.5">
      {rows.map((r, i) => (
        <div key={`${i}-${r.label}`} className="contents">
          <dt className="text-zinc-500">{r.label}</dt>
          <dd className="text-zinc-200">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Writing credits only: on a band's performance rows (guitar, drums) every name would be a member.
const WRITING = /writ|compos|lyric/i;
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" }) === 0;

// Who a writer is to the artist playing, from the artist card's MusicBrainz look-up: the artist, a band member, or
// from outside. Nothing when MusicBrainz doesn't know who is in the act (an unknown artist, a band without members
// listed), so a writer isn't called outside for want of data.
type Role = { label: string; title: string; outside?: boolean };

function role(name: string, artist: ArtistInfo | null): Role | null {
  if (!artist) {
    return null;
  }
  if (same(name, artist.name)) {
    return { label: "the artist", title: "The artist playing" };
  }
  const members = artist.members ?? [];
  if (members.some((m) => same(m.name, name))) {
    return { label: "band member", title: `A member of ${artist.name} (MusicBrainz)` };
  }
  if (artist.type === "Person" || members.length > 0) {
    return {
      label: "outside writer",
      title: `Not ${artist.name} or a member (MusicBrainz)`,
      outside: true,
    };
  }
  return null;
}

const credit = (c: LyricsData["credits"][number], artist: ArtistInfo | null, cover: boolean) => ({
  label: c.label,
  value: (
    <>
      {c.names.map((name, i) => {
        const found = WRITING.test(c.label) ? role(name, artist) : null;
        // On a cover an outside writer goes without saying (the "Cover of" pill says it); the act writing it doesn't.
        const of = found?.outside && cover ? null : found;
        return (
          <span key={name}>
            {i > 0 && ", "}
            {name}
            {of && (
              // A pill, so who wrote it reads at a glance: green from the act, amber from outside it.
              <span
                title={of.title}
                className={`ml-1.5 inline-block rounded-full px-1.5 align-[1px] text-label font-semibold ring-1 ring-inset ${
                  of.outside
                    ? "bg-amber-400/10 text-amber-200 ring-amber-400/30"
                    : "bg-emerald-400/10 text-emerald-200 ring-emerald-400/30"
                }`}
              >
                {of.label}
              </span>
            )}
          </span>
        );
      })}
    </>
  ),
});

// "Sam Hardaker, Sia +2"
function names(list: Array<string>, shown = 2): string {
  return list.length > shown
    ? `${list.slice(0, shown).join(", ")} +${list.length - shown}`
    : list.join(", ");
}

// Credits, samples and covers, and the Genius description: what's behind the song. Folded to who wrote it and
// when it first came out.
export function SongInfo({
  data,
  artist,
  trackId,
  busy,
  onAct,
}: { data: LyricsData; artist: ArtistInfo | null } & Act) {
  const writers = data.credits.find((c) => c.label === "Written by")?.names ?? [];
  const cover = data.relations.some((r) => r.type === "Cover of");
  const rows = data.credits.map((c) => credit(c, artist, cover));
  if (
    rows.length === 0 &&
    data.relations.length === 0 &&
    !data.description &&
    !data.released?.date
  ) {
    return null;
  }
  const summary = [
    writers.length > 0 && names(writers),
    data.released?.date && `first released ${data.released.year}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <FoldCard
      id="song"
      icon={Music}
      label="Song"
      title="Credits and story"
      summary={summary || undefined}
      tone="emerald"
    >
      {(data.released?.date || data.pageviews != null) && (
        // Facts with an icon each, like the player's artist, album and year.
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-400">
          {data.released?.date && (
            <li className="flex items-center gap-1.5">
              <Calendar className="size-4 shrink-0 text-zinc-500" aria-hidden />
              First released {data.released.date}
            </li>
          )}
          {data.pageviews != null && (
            <li
              className="flex items-center gap-1.5"
              title={`${data.pageviews.toLocaleString()} views of the song's lyrics page on Genius, not plays`}
            >
              <Eye className="size-4 shrink-0 text-zinc-500" aria-hidden />
              <span>
                <span className="text-zinc-200 tabular-nums">{compact.format(data.pageviews)}</span>{" "}
                lyrics views on Genius
              </span>
            </li>
          )}
        </ul>
      )}
      {rows.length > 0 && <Rows rows={rows} />}
      {data.relations.map((r) => (
        <Related key={r.type} {...r} trackId={trackId} busy={busy} onAct={onAct} />
      ))}
      {/* Once for every list, rather than "released" on each row: a short line on a phone. */}
      {data.relations.some((r) => r.songs.some((s) => s.year)) && (
        <p className="-mt-1 text-xs text-zinc-400">
          Years are release dates on Genius, which can come long after the recording.
        </p>
      )}
      {data.description && <LongText text={data.description} />}
    </FoldCard>
  );
}
