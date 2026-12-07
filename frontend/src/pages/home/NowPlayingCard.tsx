import { AudioLines } from "lucide-react";
import { FeatureCard, Features } from "./FeatureCard";

const LISTEN_FEATURES = [
  "Lyrics synced to the song, tap a line to jump there",
  "What the lines mean, from Genius",
  "Writers, producers, samples and covers",
  "The artist: where from, members, bio and genres",
  "The first release when a reissue or compilation plays",
  "The music video, and links to every source",
  "Play from your own playlists and albums",
];

// What Now playing offers, and the way in for a logged-in host.
export function NowPlayingCard({ loggedIn }: { loggedIn: boolean }) {
  return (
    <FeatureCard
      icon={AudioLines}
      title="Now playing"
      text="For listening closely, one song at a time: everything known about the song playing, and no feeds, recommendations or autoplay pulling you to the next thing."
      actions={
        loggedIn && (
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
  );
}
