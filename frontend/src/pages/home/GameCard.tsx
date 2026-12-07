import { Gamepad2 } from "lucide-react";
import { roomHref, useNewRoom } from "../../entities/host/queries";
import { ShareRoom } from "../../features/share-room/ShareRoom";
import { Button, ErrorBox } from "../../shared/ui/ui";
import { FeatureCard, Features } from "./FeatureCard";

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

// The game card's buttons for a logged-in host: back to their room (with its link to share) or a new one.
function RoomActions({ room }: { room: string | null }) {
  const newRoom = useNewRoom();
  return (
    <>
      {newRoom.error && <ErrorBox message={newRoom.error.message} />}
      {room ? (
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
      )}
    </>
  );
}
