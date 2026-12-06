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

export type Genres = { genres: Array<string>; from: "album" | "artist" | null };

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
