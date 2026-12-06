import { Settings2, X } from "lucide-react";
import { useRef } from "react";
import { type InfoSettings, useInfoSettings } from "../../shared/lib/infoSettings";

// User-facing: what each shows and what turning it off changes. Ordered by how much each slows a new song: cover
// artists' genres (one look-up per new artist, 10 or more on a well-covered song), then the album (one per new
// album), the artist (once per artist), and First release (one quick Spotify search). Behind them: the album and the artists from
// MusicBrainz (one request a second for everyone), the artist's bio from Genius, First release a Spotify search.
// How much each slows a new song: 3 a lot, 2 some, 1 a little.
type Impact = 1 | 2 | 3;
const IMPACT: Record<Impact, { label: string; bar: string }> = {
  3: { label: "Slows loading a lot", bar: "bg-amber-400" },
  2: { label: "Slows loading some", bar: "bg-yellow-300" },
  1: { label: "Slows loading a little", bar: "bg-emerald-400" },
};

const OPTIONS: Array<{
  key: keyof InfoSettings;
  label: string;
  note: string;
  from: string;
  impact: Impact;
}> = [
  {
    key: "coverGenres",
    label: "Genres of covers and samples",
    note: "Genre tags next to each cover and sample. Turn off for quicker loading on songs with many covers.",
    from: "MusicBrainz",
    impact: 3,
  },
  {
    key: "genres",
    label: "Genres and album links",
    note: "Genre tags under the song, and links to read about the album and its reviews.",
    from: "MusicBrainz",
    impact: 2,
  },
  {
    key: "artist",
    label: "About the artist",
    note: "Where they're from, band members and a short bio, and which writers are in the band.",
    from: "MusicBrainz and Genius",
    impact: 2,
  },
  {
    key: "firstRelease",
    label: "First release",
    note: "On a reissue or compilation, a button to play the song's original release.",
    from: "Spotify",
    impact: 1,
  },
];

// Three small bars, filled up to the impact, beside its words for screen readers and a quick read.
function ImpactMeter({ impact }: { impact: Impact }) {
  const { label, bar } = IMPACT[impact];
  return (
    <span className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
      <span className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`w-1 rounded-sm ${n <= impact ? bar : "bg-white/15"}`}
            style={{ height: `${4 + n * 3}px` }}
          />
        ))}
      </span>
      {label}
    </span>
  );
}

// A gear beside Log out: which optional facts Now playing shows; one switched off isn't requested at all.
export function InfoSettingsButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [settings, set] = useInfoSettings();
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        title="What to show"
        aria-label="What to show"
        onClick={() => dialog.current?.showModal()}
        className="grid size-8 shrink-0 place-items-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
      >
        <Settings2 className="size-4" />
      </button>
      {/* A modal <dialog>: Escape or a tap outside closes it. */}
      <dialog
        ref={dialog}
        aria-labelledby="info-settings-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-zinc-900 p-4 text-sm text-zinc-100 ring-1 ring-white/10 backdrop:bg-black/60"
      >
        <div className="flex items-center gap-2">
          <h2 id="info-settings-title" className="flex-1 text-base font-bold">
            What to show
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full bg-white/5 hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          Lyrics and song facts always show. Turn off what you don’t need: it won’t be loaded, so
          the page has less to fetch. Saved on this device.
        </p>
        <ul className="mt-3 flex flex-col gap-1">
          {OPTIONS.map((o) => (
            <li key={o.key}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2 transition hover:bg-white/5">
                <input
                  type="checkbox"
                  checked={settings[o.key]}
                  onChange={(e) => set({ [o.key]: e.target.checked })}
                  className="mt-0.5 size-4 shrink-0 accent-emerald-400"
                />
                <span>
                  <span className="block font-semibold">{o.label}</span>
                  <span className="block text-xs text-zinc-400">{o.note}</span>
                  <span className="mt-0.5 block text-xs text-zinc-400">From {o.from}</span>
                  <ImpactMeter impact={o.impact} />
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-zinc-400">
          Most of the wait is MusicBrainz, which answers one request a second for everyone. Genius
          and Spotify are quick. What’s loaded once is kept, so songs you’ve played before load fast
          either way.
        </p>
      </dialog>
    </>
  );
}
