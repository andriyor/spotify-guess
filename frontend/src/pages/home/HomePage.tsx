import { AudioLines, Gamepad2, Headphones } from "lucide-react";
import { useMe } from "../../entities/host/queries";
import { OwnAppLogin } from "../../features/login-own-app/OwnAppLogin";
import { ErrorBox, HeroIcon, Title } from "../../shared/ui/ui";
import { FeatureCard, Features } from "./FeatureCard";
import { Footer } from "./Footer";
import { RoomActions } from "./RoomActions";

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

// Hosts log in with Spotify to listen closely or start a game; guests come in through the room link instead.
export function HomePage() {
  const me = useMe();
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <FeatureCard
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
        </FeatureCard>

        <FeatureCard
          icon={Gamepad2}
          title="Guessing game"
          text="Songs from a playlist play on your speaker; friends buzz in from any phone or computer. Players don’t need Spotify, just the room link."
          actions={
            <>
              {host && <RoomActions room={room} />}
              {!host && (
                <p className="text-sm text-zinc-500">
                  Got a link from the host? Just open it to join.
                </p>
              )}
            </>
          }
        >
          <Features items={GAME_FEATURES} />
        </FeatureCard>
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

      <Footer />
    </main>
  );
}
