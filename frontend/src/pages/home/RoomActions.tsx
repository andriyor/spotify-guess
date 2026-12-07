import { roomHref, useNewRoom } from "../../entities/host/queries";
import { ShareRoom } from "../../features/share-room/ShareRoom";
import { Button, ErrorBox } from "../../shared/ui/ui";

// The game card's buttons for a logged-in host: back to their room (with its link to share) or a new one.
export function RoomActions({ room }: { room: string | null }) {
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
