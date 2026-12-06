import { useSyncExternalStore } from "react";

// Which optional facts the Now playing tab looks up. Each switched off is a request the page doesn't make: to
// MusicBrainz (one a second for everyone, often busy) or Spotify. Lyrics and the song's Genius facts always load.
export type InfoSettings = {
  genres: boolean; // the album's genres and links (MusicBrainz)
  artist: boolean; // the artist card (MusicBrainz and Genius)
  coverGenres: boolean; // genres of sample and cover artists (MusicBrainz, one look-up per artist)
  firstRelease: boolean; // the First release button (a Spotify search per song)
  tempo: boolean; // the BPM (Deezer, two to four requests per song)
};

const KEY = "info-settings";
const CHANGED = "info-settings-changed";
export const DEFAULT_INFO: InfoSettings = {
  genres: true,
  artist: true,
  // Off unless asked for: the slowest, a MusicBrainz look-up per new artist, 10 or more on a well-covered song.
  coverGenres: false,
  firstRelease: true,
  // Off unless asked for: from an outside API (Deezer), and now and then double or half the felt beat.
  tempo: false,
};

let cached: { raw: string | null; value: InfoSettings } | null = null;

function read(): InfoSettings {
  const raw = localStorage.getItem(KEY);
  if (cached?.raw !== raw) {
    let saved: Partial<InfoSettings> = {};
    try {
      saved = raw ? (JSON.parse(raw) as Partial<InfoSettings>) : {};
    } catch {
      // A broken value means the defaults.
    }
    // The same object while nothing changed, as useSyncExternalStore needs; a setting never saved takes its default.
    cached = { raw, value: { ...DEFAULT_INFO, ...saved } };
  }
  return cached.value;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab changed them
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Shared by every component that asks, and remembered in the browser.
export function useInfoSettings() {
  const settings = useSyncExternalStore(subscribe, read);
  const set = (change: Partial<InfoSettings>) => {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change }));
    window.dispatchEvent(new Event(CHANGED));
  };
  return [settings, set] as const;
}
