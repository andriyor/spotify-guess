import { AudioLines, Check, Gamepad2, Headphones, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { roomHref, useMe, useNewRoom } from "../../entities/host/queries";
import { OwnAppLogin } from "../../features/login-own-app/OwnAppLogin";
import { ShareRoom } from "../../features/share-room/ShareRoom";
import { GITHUB_PATH } from "../../shared/ui/brandIcons";
import { Button, Card, ErrorBox, HeroIcon, IconTile, Title } from "../../shared/ui/ui";

const LISTEN_FEATURES = [
  "Lyrics synced to the song, tap a line to jump there",
  "What the lines mean, from Genius",
  "Writers, producers, samples and covers",
  "The artist: where from, members, bio and genres",
  "The first release when a reissue or compilation plays",
  "The music video, and links to every source",
  "Play from your own playlists and albums",
];

const GAME_FEATURES = [
  "Songs from any playlist, on any Spotify speaker",
  "Buzz in with the title, the artist or both",
  "Points drop the longer you wait",
  "Players judge each answer, the scoreboard keeps count",
  "Players join with the link and a name, no login",
];

// What one feature card offers, ticked off.
function Features({ items }: { items: Array<string> }) {
  return (
    <ul className="flex flex-col gap-1 text-sm text-zinc-300">
      {items.map((f) => (
        <li key={f} className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" />
          {f}
        </li>
      ))}
    </ul>
  );
}

function Section({
  icon: Icon,
  title,
  text,
  children,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
  // Buttons, kept at the card's bottom so cards side by side line them up.
  actions?: ReactNode;
}) {
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="flex items-start gap-3">
        <IconTile>
          <Icon className="size-5" />
        </IconTile>
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-sm text-zinc-400">{text}</p>
        </div>
      </div>
      {children}
      {actions && <div className="mt-auto flex flex-col gap-3 pt-1">{actions}</div>}
    </Card>
  );
}

// Hosts log in with Spotify to listen closely or start a game; guests come in through the room link instead.
export function HomePage() {
  const me = useMe();
  const newRoom = useNewRoom();
  if (me.isPending) {
    return (
      <main className="grid min-h-dvh place-items-center text-zinc-400" aria-busy="true">
        Loading…
      </main>
    );
  }
  const host = me.data;
  const room = host?.room ?? null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-10 lg:max-w-4xl lg:gap-8 lg:py-16">
      <div className="text-center">
        <HeroIcon icon={Headphones} />
        <Title className="lg:text-5xl">Listen closer, play together</Title>
        <p className="mx-auto mt-2 max-w-xl text-zinc-400 lg:text-lg">
          {host
            ? "Everything plays on your Spotify. Listen closely, or start a game for friends."
            : "A Spotify companion for hearing what a song is about, and a guessing game for friends."}
        </p>
      </div>

      {me.error && <ErrorBox message={me.error.message} />}
      {newRoom.error && <ErrorBox message={newRoom.error.message} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section
          icon={AudioLines}
          title="Now playing"
          text="For listening closely, one song at a time: everything known about the song playing, and no feeds, recommendations or autoplay pulling you to the next thing."
          actions={
            host && (
              <a
                href="#now"
                className="rounded-2xl bg-emerald-400 px-4 py-3 text-center font-semibold text-emerald-950 transition hover:bg-emerald-300"
              >
                Open Now playing
              </a>
            )
          }
        >
          <Features items={LISTEN_FEATURES} />
        </Section>

        <Section
          icon={Gamepad2}
          title="Guessing game"
          text="Songs from a playlist play on your speaker; friends buzz in from any phone or computer. Players don’t need Spotify, just the room link."
          actions={
            <>
              {host &&
                (room ? (
                  <>
                    <a
                      href={roomHref(room)}
                      className="rounded-2xl bg-emerald-400 px-4 py-3 text-center font-semibold text-emerald-950 transition hover:bg-emerald-300"
                    >
                      Back to your room
                    </a>
                    <ShareRoom code={room} />
                    <Button
                      variant="ghost"
                      className="text-sm"
                      disabled={newRoom.isPending}
                      onClick={() =>
                        window.confirm("Start a new room? The old link and its scores end.") &&
                        newRoom.mutate()
                      }
                    >
                      New room
                    </Button>
                  </>
                ) : (
                  <Button disabled={newRoom.isPending} onClick={() => newRoom.mutate()}>
                    Create a room
                  </Button>
                ))}
              {!host && (
                <p className="text-sm text-zinc-500">
                  Got a link from the host? Just open it to join.
                </p>
              )}
            </>
          }
        >
          <Features items={GAME_FEATURES} />
        </Section>
      </div>

      {!host && (
        <div className="flex w-full flex-col gap-3 lg:mx-auto lg:max-w-md">
          <a
            href="/api/login"
            className="rounded-2xl bg-emerald-400 px-4 py-3 text-center font-semibold text-emerald-950 transition hover:bg-emerald-300"
          >
            Log in with Spotify
          </a>
          <p className="text-center text-xs text-zinc-400">
            For Now playing and hosting a game. Login is by invitation: the app’s owner adds your
            Spotify account first. Joining a game with a link needs no login.
          </p>
          <OwnAppLogin />
        </div>
      )}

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
    </main>
  );
}
