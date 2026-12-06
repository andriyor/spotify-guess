import { X } from "lucide-react";
import { useRef } from "react";

// The album cover as a thumbnail that opens full size (Spotify's 640 px) in a modal <dialog>: Escape, a tap
// anywhere or the close button shut it.
export function CoverButton({
  image,
  album,
  className,
}: {
  image: string;
  album: string;
  className: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Show the cover of ${album}`}
        title="Show the cover"
        onClick={() => dialog.current?.showModal()}
        className={`shrink-0 overflow-hidden transition hover:opacity-80 ${className}`}
      >
        <img src={image} alt="" className="size-full object-cover" />
      </button>
      <dialog
        ref={dialog}
        aria-label={`Cover of ${album}`}
        onClick={() => dialog.current?.close()}
        className="m-auto max-h-none max-w-none bg-transparent p-4 backdrop:bg-black/80"
      >
        <figure className="relative flex flex-col items-center gap-2">
          <img
            src={image}
            alt={`Cover of ${album}`}
            className="max-h-[80dvh] w-[min(640px,90vw)] rounded-2xl object-contain shadow-2xl"
          />
          <figcaption className="text-sm text-zinc-300">{album}</figcaption>
          <button
            type="button"
            aria-label="Close the cover"
            className="absolute -top-3 -right-3 grid size-9 place-items-center rounded-full bg-zinc-800 text-zinc-100 ring-1 ring-white/10 hover:bg-zinc-700"
          >
            <X className="size-4" />
          </button>
        </figure>
      </dialog>
    </>
  );
}
