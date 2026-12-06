import { useQuery } from "@tanstack/react-query";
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

// The playing album's genres (MusicBrainz); [] when it has none, and the page shows the artist's instead.
export const useAlbumGenres = (artist: string | null, album: string | null) =>
  useQuery({
    queryKey: ["album-genres", artist, album],
    queryFn: () =>
      api<{ genres: Array<string> }>(
        `/api/album-genres?${new URLSearchParams({ artist: artist ?? "", album: album ?? "" })}`,
      ).then((d) => d.genres),
    enabled: artist !== null && album !== null,
    staleTime: Infinity,
    retry: 3,
    retryDelay: 5000,
  });
