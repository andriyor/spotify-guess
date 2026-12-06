// What the Now playing tab knows about the song playing: Spotify's state and the looked-up lyrics and facts.
export type NowPlayingTrack = {
  id: string;
  name: string;
  artists: Array<string>;
  album: string;
  year: string | null;
  image: string | null;
  duration_ms: number;
};

export type NowPlayingState =
  | { hidden: true }
  | {
      hidden: false;
      is_playing: boolean;
      progress_ms: number;
      // volume_percent: null where the speaker doesn't take volume from the Web API.
      device: { id: string; name: string; volume_percent: number | null } | null;
      track: NowPlayingTrack | null;
    };

// words: each word's start time, when LRCLIB has the song word by word.
export type LyricLine = {
  t_ms: number | null;
  text: string;
  words?: Array<{ t_ms: number; text: string }>;
};
export type Annotation = {
  id: number;
  start: number;
  end: number;
  text: string;
  url: string | null;
  by: string | null; // the artist, when they wrote this explanation themselves (verified on Genius)
};
export type OtherNote = {
  id: number;
  fragment: string;
  text: string;
  url: string | null;
  by: string | null;
};

export type LyricsData = {
  lines: Array<LyricLine>;
  synced: boolean;
  annotations: Array<Annotation>;
  other_notes: Array<OtherNote>;
  description: string | null;
  genius_url: string | null;
  lrclib_url: string | null;
  youtube_id: string | null;
  credits: Array<{ label: string; names: Array<string> }>;
  released: { date: string | null; year: string } | null;
  pageviews: number | null; // views of the song's lyrics page on Genius; null where Genius leaves out a small count
  relations: Array<{
    type: string;
    // Most viewed on Genius first. name and artist look the song up on Spotify; pageviews is null where Genius
    // leaves out a small count.
    songs: Array<{
      title: string;
      url: string | null;
      name: string | null;
      artist: string | null;
      pageviews: number | null;
      year: number | null; // first release, from Genius; often missing
    }>;
  }>;
};
