import { Gamepad2 } from "lucide-react";
import { FeatureCard, Features } from "./FeatureCard";
import { RoomActions } from "./RoomActions";

const GAME_FEATURES = [
  "Songs from any playlist, on any Spotify speaker",
  "Buzz in with the title, the artist or both",
  "Points drop the longer you wait",
  "Players judge each answer, the scoreboard keeps count",
  "Players join with the link and a name, no login",
];

// What the guessing game offers: the host's room buttons, or how a player joins.
export function GameCard({ loggedIn, room }: { loggedIn: boolean; room: string | null }) {
  return (
    <FeatureCard
      icon={Gamepad2}
      title="Guessing game"
      text="Songs from a playlist play on your speaker; friends buzz in from any phone or computer. Players don’t need Spotify, just the room link."
      actions={
        loggedIn ? (
          <RoomActions room={room} />
        ) : (
          <p className="text-sm text-zinc-500">Got a link from the host? Just open it to join.</p>
        )
      }
    >
      <Features items={GAME_FEATURES} />
    </FeatureCard>
  );
}
