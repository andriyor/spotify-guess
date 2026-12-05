import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { AudioLines, ChevronLeft, Heart, Library, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, type Body } from "../../shared/api/client";
import { clock } from "../../shared/lib/clock";
import { useStoredState } from "../../shared/lib/useStoredState";
import { KEPT_LIBRARY, KEPT_TRACKS, kept, keptQuery } from "./libraryCache";
import { Button, ErrorBox } from "../../shared/ui/ui";

type Collection = { uri: string; name: string; image: string | null; by: string | null };
// albums is null for a login from before saved albums were asked for. *_next: the offset of the next page, null at
// the end.
type LibraryData = {
  playlists: Array<Collection>;
  playlists_next: number | null;
  albums: Array<Collection> | null;
  albums_next: number | null;
};
type LibraryPage = { items: Array<Collection>; next: number | null };
type TracksPage = { tracks: Array<LibraryTrack>; next: number | null };
// image: the song's album cover in a playlist; null in an album, whose own cover is shown instead.
type LibraryTrack = {
  uri: string;
  name: string;
  artists: string;
  duration_ms: number;
  image: string | null;
};

const LIBRARY_STALE_MS = 5 * 60_000;

// The end of a list that has more: asks for the next page whenever it's in view (again after each page, if a short
// page leaves it in view), and says so while one loads.
function LoadMore({ onVisible, loading }: { onVisible: () => void; loading: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const end = ref.current;
    if (!end) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onVisible());
    observer.observe(end);
    return () => observer.disconnect();
  }, [onVisible]);
  return (
    <p ref={ref} className="py-2 text-center text-xs text-zinc-500">
      {loading ? "Loading more…" : "\u00a0"}
    </p>
  );
}

function Row({ item, onClick }: { item: Collection; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/5"
    >
      {item.image ? (
        <img src={item.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
      ) : item.uri.endsWith(":collection") ? (
        // Liked Songs has no cover from Spotify.
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-linear-to-br from-fuchsia-500 to-emerald-400 text-white">
          <Heart className="size-4" fill="currentColor" />
        </span>
      ) : (
        <span className="size-10 shrink-0 rounded-lg bg-white/5" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-zinc-100">{item.name}</span>
        {item.by && <span className="block truncate text-xs text-zinc-400">{item.by}</span>}
      </span>
    </button>
  );
}

function Section({
  title,
  kind,
  first,
  next,
  onPick,
}: {
  title: string;
  kind: "playlists" | "albums";
  first: Array<Collection>;
  next: number | null;
  onPick: (c: Collection) => void;
}) {
  // Pages after the first, asked for once the end of the list scrolls into view.
  const [wanted, setWanted] = useState(false);
  const more = useInfiniteQuery({
    queryKey: ["library-more", kind, next],
    queryFn: ({ pageParam }) =>
      api<LibraryPage>(`/api/library/more?kind=${kind}&offset=${pageParam}`),
    initialPageParam: next ?? 0,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: wanted && next !== null,
    staleTime: LIBRARY_STALE_MS,
  });
  const items = [...first, ...(more.data?.pages.flatMap((p) => p.items) ?? [])];
  const hasMore = next !== null && (more.data === undefined || more.hasNextPage);
  const loadMore = () => {
    if (!wanted) {
      setWanted(true);
    } else if (more.hasNextPage && !more.isFetching) {
      void more.fetchNextPage();
    }
  };
  return (
    <div className="flex flex-col gap-1">
      {/* On a phone the Playlists | Albums switch names the list instead. */}
      <h3 className="px-2 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase max-sm:sr-only">
        {title}
      </h3>
      {items.length === 0 && <p className="text-zinc-400">None saved.</p>}
      {/* Its own scroll beside the other list; full length in the phone's full-screen library, which scrolls as one. */}
      <div className="flex max-h-72 flex-col overflow-y-auto max-sm:in-[dialog]:max-h-none">
        {items.map((c) => (
          <Row key={c.uri} item={c} onClick={() => onPick(c)} />
        ))}
        {more.error && <ErrorBox message={more.error.message} />}
        {hasMore && !more.error && <LoadMore onVisible={loadMore} loading={more.isFetching} />}
      </div>
    </div>
  );
}

// The songs of one playlist or album: a tap plays that song and the rest of the collection after it.
function Tracks({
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
    queryKey: ["library-tracks", collection.uri],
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
      <div className="flex items-center gap-2 in-[dialog]:sticky in-[dialog]:-top-3 in-[dialog]:z-10 in-[dialog]:-mx-3 in-[dialog]:-mt-3 in-[dialog]:bg-zinc-900 in-[dialog]:p-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to the library"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/5 hover:bg-white/10"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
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

type Props = {
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
  // The song playing, highlighted in its playlist or album.
  currentTrackId: string | null;
};

// The host's playlists and saved albums, then the songs of the one picked.
function LibraryBrowser({
  busy,
  onAct,
  onPlayed,
  currentTrackId,
}: Props & { onPlayed: () => void }) {
  // Kept in this browser, so the library opens again where it was left.
  const [picked, setPicked] = useStoredState<Collection | null>("library-picked", null);
  // A phone shows one list at a time (side by side on a wider screen), so albums aren't below every playlist.
  const [tab, setTab] = useStoredState<"playlists" | "albums">("library-tab", "playlists");
  // "paged": a library kept from before paging (without *_next) reads as nothing kept.
  const library = useQuery({
    queryKey: ["library"],
    ...keptQuery(KEPT_LIBRARY, "paged", () => api<LibraryData>("/api/library")),
    staleTime: LIBRARY_STALE_MS,
  });
  if (picked) {
    return (
      <Tracks
        collection={picked}
        busy={busy}
        onAct={onAct}
        onBack={() => setPicked(null)}
        onPlayed={onPlayed}
        currentTrackId={currentTrackId}
      />
    );
  }
  return (
    <>
      {library.isPending && <p className="text-zinc-400">Loading your library…</p>}
      {library.error && <ErrorBox message={library.error.message} />}
      {library.data && (
        <div className="flex flex-col gap-3">
          {/* Stays at the top of the library dialog, on a solid band so the list doesn't show above it. */}
          <div className="sm:hidden in-[dialog]:sticky in-[dialog]:-top-3 in-[dialog]:z-10 in-[dialog]:-mx-3 in-[dialog]:-mt-3 in-[dialog]:bg-zinc-900 in-[dialog]:p-3">
            <div
              role="tablist"
              aria-label="Library"
              className="flex gap-1 rounded-full bg-white/5 p-1 ring-1 ring-white/10"
            >
              {(["playlists", "albums"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`flex-1 rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${tab === t ? "bg-white/15 text-white" : "text-zinc-400"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={tab === "playlists" ? "" : "max-sm:hidden"}>
              <Section
                title="Playlists"
                kind="playlists"
                first={library.data.playlists}
                next={library.data.playlists_next}
                onPick={setPicked}
              />
            </div>
            <div className={tab === "albums" ? "" : "max-sm:hidden"}>
              {library.data.albums ? (
                <Section
                  title="Albums"
                  kind="albums"
                  first={library.data.albums}
                  next={library.data.albums_next}
                  onPick={setPicked}
                />
              ) : (
                <p className="text-zinc-400">Log out and in again to see your saved albums.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Nothing is playing: the library is the next step, so it shows in full.
export function LibraryInline(props: Props) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white/5 p-3 text-sm ring-1 ring-white/10">
      <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
        Play from your library
      </h2>
      <LibraryBrowser {...props} onPlayed={() => {}} />
    </section>
  );
}

// An icon button beside the speaker's; the library opens full screen on a phone (a centred panel on a wider screen)
// and closes once a song starts.
export function LibraryButton(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Play from your library"
        title="Your library"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
        className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/5 text-emerald-300 transition hover:bg-white/10"
      >
        <Library className="size-5" />
      </button>
      {/* A modal <dialog>: Escape closes it, and the page behind can't be tapped or scrolled. */}
      <dialog
        ref={dialog}
        aria-label="Your library"
        onClose={() => setOpen(false)}
        // A tap on the backdrop (outside the panel) closes it.
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-zinc-900 text-sm text-zinc-100 backdrop:bg-black/60 open:flex sm:m-auto sm:h-auto sm:max-h-[80vh] sm:max-w-2xl sm:rounded-2xl sm:ring-1 sm:ring-white/10"
      >
        <div className="flex items-center gap-2 border-b border-white/10 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <h2 className="flex-1 text-base font-bold">Your library</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close the library"
            className="grid size-9 place-items-center rounded-full bg-white/5 hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>
        <div
          data-library-scroll
          className="flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          {/* Mounted on opening, so the playing song is scrolled into view each time. */}
          {open && <LibraryBrowser {...props} onPlayed={() => dialog.current?.close()} />}
        </div>
      </dialog>
    </>
  );
}
