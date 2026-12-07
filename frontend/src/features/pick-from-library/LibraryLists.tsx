import { useInfiniteQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../shared/api/client";
import { ErrorBox } from "../../shared/ui/ui";

export type Collection = { uri: string; name: string; image: string | null; by: string | null };
type LibraryPage = { items: Array<Collection>; next: number | null };

export const LIBRARY_STALE_MS = 5 * 60_000;

// In the library dialog: kept at the top on a solid band while the list under it scrolls.
export const STICKY =
  "in-[dialog]:sticky in-[dialog]:-top-3 in-[dialog]:z-10 in-[dialog]:-mx-3 in-[dialog]:-mt-3 in-[dialog]:bg-zinc-900 in-[dialog]:p-3";

// The end of a list that has more: asks for the next page whenever it's in view (again after each page, if a short
// page leaves it in view), and says so while one loads.
export function LoadMore({ onVisible, loading }: { onVisible: () => void; loading: boolean }) {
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
    <p ref={ref} className="py-2 text-center text-xs text-zinc-400">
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

export function Section({
  kind,
  first,
  next,
  onPick,
}: {
  kind: "playlists" | "albums";
  first: Array<Collection>;
  next: number | null;
  onPick: (c: Collection) => void;
}) {
  // Pages after the first, asked for once the end of the list scrolls into view.
  const [wanted, setWanted] = useState(false);
  const more = useInfiniteQuery({
    queryKey: ["library", "more", kind, next],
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
      {items.length === 0 && <p className="text-zinc-400">None saved.</p>}
      <div className="flex flex-col">
        {items.map((c) => (
          <Row key={c.uri} item={c} onClick={() => onPick(c)} />
        ))}
        {more.error && <ErrorBox message={more.error.message} />}
        {hasMore && !more.error && <LoadMore onVisible={loadMore} loading={more.isFetching} />}
      </div>
    </div>
  );
}
