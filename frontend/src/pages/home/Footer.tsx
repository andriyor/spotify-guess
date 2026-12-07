import { GITHUB_PATH } from "../../shared/ui/brandIcons";

// The source code, the GetSongBPM credit and where to report bugs.
export function Footer() {
  return (
    <footer className="flex flex-col items-center gap-1 pt-4 text-center text-xs text-zinc-400">
      <a
        href="https://github.com/andriyor/spotify-guess"
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
          <path d={GITHUB_PATH} />
        </svg>
        andriyor/spotify-guess on GitHub
      </a>
      {/* GetSongBPM's API is free on condition of this link. */}
      <p>
        Song tempo and key by{" "}
        <a
          href="https://getsongbpm.com"
          target="_blank"
          rel="noreferrer"
          className="text-zinc-300 underline underline-offset-2 hover:text-white"
        >
          GetSongBPM
        </a>
      </p>
      <p>
        Found a bug or have an idea?{" "}
        <a
          href="https://github.com/andriyor/spotify-guess/issues/new"
          target="_blank"
          rel="noreferrer"
          className="text-zinc-300 underline underline-offset-2 hover:text-white"
        >
          Open an issue
        </a>
      </p>
    </footer>
  );
}
