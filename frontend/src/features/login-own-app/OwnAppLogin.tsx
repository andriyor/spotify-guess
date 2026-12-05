import { useStoredState } from "../../shared/lib/useStoredState";
import { Button, Input } from "../../shared/ui/ui";

// Login through the host's own Spotify app, for accounts not on this app's allowlist (Spotify allows it 5).
export function OwnAppLogin() {
  // Kept in this browser, so logging in again needs no pasting.
  const [clientId, setClientId] = useStoredState("own-client-id", "");
  const redirect = `${location.origin}/api/callback`;
  return (
    <details className="rounded-2xl bg-white/5 p-3 text-sm text-zinc-300 ring-1 ring-white/10">
      <summary className="cursor-pointer text-center text-zinc-300">
        Not invited? Use your own Spotify app
      </summary>
      <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5">
        <li>
          In the{" "}
          <a
            href="https://developer.spotify.com/dashboard"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-300 underline"
          >
            Spotify developer dashboard
          </a>
          , choose Create app. Spotify asks for Premium on the account that creates it.
        </li>
        <li>
          Add the redirect URI <code className="break-all text-zinc-100">{redirect}</code> and tick
          Web API.
        </li>
        <li>Paste the app’s Client ID here.</li>
      </ol>
      <form action="/api/login" className="mt-3 flex flex-col gap-2">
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
        <Button type="submit">Log in with your app</Button>
      </form>
    </details>
  );
}
