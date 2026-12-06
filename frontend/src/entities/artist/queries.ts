import { useIsFetching, useQueries, useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import type { ArtistInfo } from "./model";

// MusicBrainz fails now and then; try again a few times, then go without genres and facts.
export const useArtist = (name: string | null) =>
  useQuery({
    queryKey: ["artist", name],
    queryFn: () => api<ArtistInfo>(`/api/artist?name=${encodeURIComponent(name ?? "")}`),
    enabled: name !== null,
    staleTime: Infinity,
    retry: 3,
    retryDelay: 5000,
  });

// The playing album's links worth reading, from MusicBrainz; each only when MusicBrainz has it.
export type AlbumLinks = {
  allmusic?: string;
  bbc?: string;
  rateyourmusic?: string;
  wikipedia?: string;
};
export type Genres = {
  genres: Array<string>;
  from: "album" | "artist" | null;
  album_links: AlbumLinks;
};

// The playing album's genres (MusicBrainz), else the artist's; the server picks and says which.
export const useGenres = (artist: string | null, album: string | null) =>
  useQuery({
    queryKey: ["genres", artist, album],
    queryFn: () =>
      api<Genres>(
        `/api/genres?${new URLSearchParams({ artist: artist ?? "", album: album ?? "" })}`,
      ),
    enabled: artist !== null && album !== null,
    staleTime: Infinity,
    retry: 3,
    retryDelay: 5000,
  });

// Genres of the artists of shown samples and covers (MusicBrainz): the artist's, not the song's. MusicBrainz takes
// one request a second, so these wait until the page's own artist and genre look-ups are done, then go one artist
// at a time behind them. null while waiting, loading, or when MusicBrainz didn't answer.
export function useArtistsGenres(names: Array<string | null>) {
  const pageBusy =
    useIsFetching({ queryKey: ["artist"] }) + useIsFetching({ queryKey: ["genres"] }) > 0;
  return useQueries({
    queries: names.map((name) => ({
      queryKey: ["artist-genres", name],
      queryFn: () =>
        api<{ genres: Array<string> }>(
          `/api/artist-genres?name=${encodeURIComponent(name ?? "")}`,
        ).then((d) => d.genres),
      enabled: name !== null && !pageBusy,
      staleTime: Infinity,
      retry: false, // a cover's genres aren't worth a retry queue on the shared one-a-second limit
    })),
    combine: (results) => results.map((r) => r.data ?? null),
  });
}
