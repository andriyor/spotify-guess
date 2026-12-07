import { useQuery } from "@tanstack/react-query";
import { Library, X } from "lucide-react";
import { useRef, useState } from "react";
import { api, type Body } from "../../shared/api/client";
import { useStoredState } from "../../shared/lib/useStoredState";
import { ErrorBox } from "../../shared/ui/ui";
import { KEPT_LIBRARY, keptQuery } from "./libraryCache";
import { type Collection, LIBRARY_STALE_MS, STICKY, Section } from "./LibraryLists";
import { Tracks } from "./LibraryTracks";

// albums is null for a login from before saved albums were asked for. *_next: the offset of the next page, null at
// the end.
type LibraryData = {
  playlists: Array<Collection>;
  playlists_next: number | null;
  albums: Array<Collection> | null;
  albums_next: number | null;
};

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
  // One list at a time on every screen, switched by the tabs above it.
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
          <div className={STICKY}>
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
                  onClick={(e) => {
                    setTab(t);
                    // The other list starts at its top, not where this one was scrolled to.
                    e.currentTarget.closest("[data-library-scroll]")?.scrollTo({ top: 0 });
                  }}
                  className={`flex-1 rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${tab === t ? "bg-white/15 text-white" : "text-zinc-400"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          {tab === "playlists" ? (
            <Section
              kind="playlists"
              first={library.data.playlists}
              next={library.data.playlists_next}
              onPick={setPicked}
            />
          ) : library.data.albums ? (
            <Section
              kind="albums"
              first={library.data.albums}
              next={library.data.albums_next}
              onPick={setPicked}
            />
          ) : (
            <p className="text-zinc-400">Log out and in again to see your saved albums.</p>
          )}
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
        className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-zinc-900 text-sm text-zinc-100 backdrop:bg-black/60 open:flex sm:m-auto sm:h-auto sm:max-h-[80vh] sm:max-w-lg sm:rounded-2xl sm:ring-1 sm:ring-white/10"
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
