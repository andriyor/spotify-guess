import { Check, ChevronDown, Copy, ExternalLink, KeyRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useStoredState } from "../../shared/lib/useStoredState";
import { Button, IconTile, Input } from "../../shared/ui/ui";

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      {/* As wide as the header's icon tile, so numbers sit under it and the text lines up with the title. */}
      <span className="flex w-10 shrink-0 justify-center">
        <span className="grid size-6 place-items-center rounded-full bg-emerald-400/15 text-xs font-bold text-emerald-300 tabular-nums">
          {n}
        </span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">{children}</div>
    </li>
  );
}

// The redirect URI to paste into the dashboard, copied in one tap.
function CopyRedirect({ uri }: { uri: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(uri);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="flex items-center gap-2 rounded-xl bg-zinc-950/60 p-1.5 pl-3 ring-1 ring-white/10">
      <code className="min-w-0 flex-1 truncate text-xs text-zinc-100" title={uri}>
        {uri}
      </code>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label="Copy the redirect URI"
        className="flex shrink-0 items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs text-zinc-200 transition hover:bg-white/10"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

// Login through the host's own Spotify app, for accounts not on this app's allowlist (Spotify allows it 5).
export function OwnAppLogin() {
  // Kept in this browser, so logging in again needs no pasting.
  const [clientId, setClientId] = useStoredState("own-client-id", "");
  return (
    <details className="group overflow-hidden rounded-2xl bg-white/5 text-sm text-zinc-300 ring-1 ring-white/10">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-3 transition hover:bg-white/5 [&::-webkit-details-marker]:hidden">
        <IconTile>
          <KeyRound className="size-5" />
        </IconTile>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-zinc-100">Not on the list?</span>
          <span className="block text-xs text-zinc-400">
            Log in through a Spotify app of your own, in about two minutes.
          </span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/5 text-zinc-300 transition group-open:rotate-180">
          <ChevronDown className="size-4" />
        </span>
      </summary>
      <ol className="flex flex-col gap-4 border-t border-white/10 p-3 pt-4">
        <Step n={1}>
          <p>
            {/* Spotify's form takes no prefilled values from the link (only ?snackbar), so it opens empty. */}
            Open Spotify’s{" "}
            <a
              href="https://developer.spotify.com/dashboard/create"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-emerald-300 hover:text-emerald-200"
            >
              Create app
              <ExternalLink className="size-3.5" />
            </a>{" "}
            form and give the app any name and description. It needs Spotify Premium.
          </p>
        </Step>
        <Step n={2}>
          <p>
            Add this redirect URI and tick <span className="text-zinc-100">Web API</span>:
          </p>
          <CopyRedirect uri={`${location.origin}/api/callback`} />
        </Step>
        <Step n={3}>
          <p>Paste the app’s Client ID:</p>
          <form action="/api/login" className="flex flex-col gap-2 sm:flex-row">
            <Input
              name="client_id"
              required
              pattern="[0-9a-f]{32}"
              title="32 letters and digits, from the app's page in the dashboard"
              placeholder="Client ID"
              autoComplete="off"
              spellCheck={false}
              value={clientId}
              onChange={(e) => setClientId(e.target.value.trim())}
            />
            <Button type="submit" className="shrink-0">
              Log in
            </Button>
          </form>
        </Step>
      </ol>
    </details>
  );
}
