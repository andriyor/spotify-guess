import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, Settings2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ME_KEY, type Me } from "../../entities/host/queries";
import { InfoSettingsDialog } from "../../features/info-settings/InfoSettingsDialog";
import { forgetLibrary } from "../../features/pick-from-library/libraryCache";
import { api } from "../../shared/api/client";
import { Avatar } from "../../shared/ui/ui";

const ITEM =
  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-zinc-200 transition hover:bg-white/10 hover:text-white disabled:opacity-50";

// Who is logged in, on every page: the picture (and name, from tablet width) opens a menu with the settings and the
// way out, so the header stays one line on a phone.
export function AccountBar({ host }: { host: Me }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const logout = useMutation({
    mutationFn: () => api("/api/logout", {}),
    onSuccess: async () => {
      forgetLibrary();
      // Every library query is under "library", so the next account sees none of this one's.
      queryClient.removeQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
      location.hash = "";
    },
  });

  // A tap outside the menu or Escape closes it.
  useEffect(() => {
    if (!open) {
      return;
    }
    const outside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${host.name}`}
        onClick={() => setOpen(!open)}
        className="flex min-w-0 items-center gap-2 rounded-full bg-white/5 p-1 ring-1 ring-white/10 transition hover:bg-white/10 sm:pr-3"
      >
        {host.image ? (
          <img src={host.image} alt="" className="size-8 shrink-0 rounded-full object-cover" />
        ) : (
          <Avatar name={host.name} />
        )}
        <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{host.name}</span>
        <ChevronDown className="hidden size-4 shrink-0 text-zinc-400 sm:block" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-2 w-56 rounded-2xl bg-zinc-900 p-1.5 shadow-2xl ring-1 ring-white/10"
        >
          <p className="truncate px-3 pt-1.5 pb-2 text-xs text-zinc-400">{host.name}</p>
          <button
            type="button"
            role="menuitem"
            className={ITEM}
            onClick={() => {
              setOpen(false);
              settings.current?.showModal();
            }}
          >
            <Settings2 className="size-4 text-zinc-400" />
            What to show
          </button>
          <button
            type="button"
            role="menuitem"
            className={ITEM}
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut className="size-4 text-zinc-400" />
            Log out
          </button>
        </div>
      )}
      <InfoSettingsDialog dialogRef={settings} />
    </div>
  );
}
