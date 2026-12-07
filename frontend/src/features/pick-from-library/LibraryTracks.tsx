import { useInfiniteQuery } from "@tanstack/react-query";
import { AudioLines, ChevronLeft, Play } from "lucide-react";
import { useEffect, useRef } from "react";
import { api, type Body } from "../../shared/api/client";
import { clock } from "../../shared/lib/clock";
import { Button, ErrorBox } from "../../shared/ui/ui";
import { KEPT_TRACKS, kept } from "./libraryCache";
import { type Collection, LIBRARY_STALE_MS, LoadMore, STICKY } from "./LibraryLists";

type TracksPage = { tracks: Array<LibraryTrack>; next: number | null };
// image: the song's album cover in a playlist; null in an album, whose own cover is shown instead.
type LibraryTrack = {
  uri: string;
  name: string;
  artists: string;
  duration_ms: number;
  image: string | null;
};

// The songs of one playlist or album: a tap plays that song and the rest of the collection after it.
export function Tracks({
  collection,
  busy,
  onAct,
  onBack,
  onPlayed,
  currentTrackId,
}: {
  collection: Collection;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
  onBack: () => void;
  onPlayed: () => void;
  currentTrackId: string | null;
}) {
  // Liked Songs comes a page at a time as it scrolls; the first page is kept for the next reload ("pages:" sets
  // these apart from songs lists kept whole before paging).
  const firstPage = kept<TracksPage>(KEPT_TRACKS, `pages:${collection.uri}`);
  const tracks = useInfiniteQuery({
    queryKey: ["library", "tracks", collection.uri],
    queryFn: async ({ pageParam }) => {
      const page = await api<TracksPage>(
        `/api/library/tracks?uri=${encodeURIComponent(collection.uri)}&offset=${pageParam}`,
      );
      if (pageParam === 0) {
        firstPage.save(page);
      }
      return page;
    },
    initialPageParam: 0,
    getNextPageParam: (last) => last.next ?? undefined,
    initialData: () => {
      const saved = firstPage.read();
      return saved && { pages: [saved.data], pageParams: [0] };
    },
    initialDataUpdatedAt: () => firstPage.read()?.at,
    staleTime: LIBRARY_STALE_MS,
  });
  const songs = tracks.data?.pages.flatMap((p) => p.tracks);
  const currentUri = currentTrackId && `spotify:track:${currentTrackId}`;
  // Bring the playing song into view inside the scrolling list, once per song (not on every re-render).
  const currentRow = useRef<HTMLButtonElement>(null);
  const hasData = tracks.data !== undefined;
  useEffect(() => {
    const row = currentRow.current;
    const list = row?.closest<HTMLElement>("[data-library-scroll]");
    if (row && list) {
      list.scrollTop =
        row.getBoundingClientRect().top -
        list.getBoundingClientRect().top +
        list.scrollTop -
        list.clientHeight / 2;
    }
  }, [hasData, currentUri]);
  const play = async (trackUri?: string) => {
    const ok = await onAct("/api/play-in-context", {
      context_uri: collection.uri,
      ...(trackUri && { track_uri: trackUri }),
    });
    if (ok) {
      onPlayed();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {/* In the library dialog, back and Play stay in reach while the songs scroll. */}
      <div className={`flex items-center gap-2 ${STICKY}`}>
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to the library"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/5 hover:bg-white/10"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-label font-semibold tracking-wider text-emerald-300 uppercase">
            {collection.uri.startsWith("spotify:album:") ? "Album" : "Playlist"}
          </span>
          <span className="block truncate text-base font-bold text-zinc-100">
            {collection.name}
          </span>
          {collection.by && (
            <span className="block truncate text-xs text-zinc-400">{collection.by}</span>
          )}
        </span>
        <Button
          className="flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-sm"
          disabled={busy}
          onClick={() => void play()}
        >
          <Play className="size-4" fill="currentColor" />
          Play
        </Button>
      </div>
      {tracks.isPending && <p className="text-zinc-400">Loading songs…</p>}
      {tracks.error && <ErrorBox message={tracks.error.message} />}
      {songs && (
        <ol className="flex flex-col">
          {songs.map((t, i) => {
            const isCurrent = t.uri === currentUri;
            return (
              <li key={`${t.uri}-${i}`}>
                <button
                  type="button"
                  ref={isCurrent ? currentRow : undefined}
                  aria-current={isCurrent ? "true" : undefined}
                  disabled={busy}
                  onClick={() => void play(t.uri)}
                  className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition enabled:hover:bg-white/5 disabled:opacity-50 ${isCurrent ? "bg-emerald-400/10 ring-1 ring-emerald-400/30" : ""}`}
                >
                  {(t.image ?? collection.image) ? (
                    <img
                      src={t.image ?? collection.image ?? undefined}
                      alt=""
                      className="size-10 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="w-10 shrink-0 text-center text-xs text-zinc-400 tabular-nums">
                      {i + 1}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate font-medium ${isCurrent ? "text-emerald-300" : "text-zinc-100"}`}
                    >
                      {t.name}
                    </span>
                    <span className="block truncate text-xs text-zinc-400">{t.artists}</span>
                  </span>
                  {isCurrent ? (
                    <AudioLines className="size-4 shrink-0 text-emerald-300" aria-label="Playing" />
                  ) : (
                    <span className="shrink-0 text-xs text-zinc-400 tabular-nums">
                      {clock(t.duration_ms)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {tracks.hasNextPage && !tracks.error && (
        <LoadMore
          onVisible={() => !tracks.isFetching && void tracks.fetchNextPage()}
          loading={tracks.isFetchingNextPage}
        />
      )}
    </div>
  );
}
