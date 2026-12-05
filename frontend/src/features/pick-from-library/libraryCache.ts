// The last library and the last songs list opened, kept in this browser: after a reload they show at once, and a
// fresh copy loads behind them once they're stale (LibraryPicker's staleTime). Only first pages, and one songs list.
export const KEPT_LIBRARY = "library-cache";
export const KEPT_TRACKS = "library-tracks-cache";

type Kept<T> = { at: number; key: string; data: T };

// One kept value under storeKey, for one key (a different key, or an older shape's key, reads as nothing).
export function kept<T>(storeKey: string, key: string) {
  return {
    read: (): Kept<T> | undefined => {
      try {
        const value = JSON.parse(localStorage.getItem(storeKey) ?? "null") as Kept<T> | null;
        return value?.key === key ? value : undefined;
      } catch {
        return undefined;
      }
    },
    save: (data: T) => {
      try {
        localStorage.setItem(storeKey, JSON.stringify({ at: Date.now(), key, data }));
      } catch {
        // Storage full: it just isn't kept.
      }
    },
  };
}

export function keptQuery<T>(storeKey: string, key: string, fetch: () => Promise<T>) {
  const store = kept<T>(storeKey, key);
  return {
    queryFn: async () => {
      const data = await fetch();
      store.save(data);
      return data;
    },
    initialData: () => store.read()?.data,
    initialDataUpdatedAt: () => store.read()?.at,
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
