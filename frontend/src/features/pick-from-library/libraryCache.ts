// The last library and the last songs list opened, kept in this browser: after a reload they show at once, and a
// fresh copy loads behind them once they're stale (LibraryPicker's staleTime). One songs list only, as a big one is ~100 KB.
export const KEPT_LIBRARY = "library-cache";
export const KEPT_TRACKS = "library-tracks-cache";

type Kept<T> = { at: number; key: string; data: T };

export function keptQuery<T>(storeKey: string, key: string, fetch: () => Promise<T>) {
  const read = (): Kept<T> | undefined => {
    try {
      const kept = JSON.parse(localStorage.getItem(storeKey) ?? "null") as Kept<T> | null;
      return kept?.key === key ? kept : undefined;
    } catch {
      return undefined;
    }
  };
  return {
    queryFn: async () => {
      const data = await fetch();
      try {
        localStorage.setItem(storeKey, JSON.stringify({ at: Date.now(), key, data }));
      } catch {
        // Storage full: it just isn't kept.
      }
      return data;
    },
    initialData: () => read()?.data,
    initialDataUpdatedAt: () => read()?.at,
  };
}

// On logout: the next account in this browser mustn't see this one's library.
export function forgetLibrary() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("library-")) {
      localStorage.removeItem(key);
    }
  }
}
