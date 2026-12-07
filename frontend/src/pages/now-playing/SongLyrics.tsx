import type { ArtistInfo } from "../../entities/artist/model";
import type { AlbumLinks } from "../../entities/artist/queries";
import type { LyricsData } from "../../entities/song/model";
import type { Body } from "../../shared/api/client";
import { useStoredState } from "../../shared/lib/useStoredState";
import { SourceLink } from "../../shared/ui/SourceLink";
import { YouTubeVideo } from "../../shared/ui/YouTubeVideo";
import { ArtistCard } from "../../widgets/artist-info/ArtistCard";
import { Lyrics } from "../../widgets/lyrics/Lyrics";
import { HighlightToggle, OffsetControl } from "../../widgets/lyrics/LyricsControls";
import { SongInfo } from "../../widgets/song-info/SongInfo";

// The lyrics card with the song's facts above the lines, and its video and sources below.
export function SongLyrics({
  trackId,
  data,
  artist,
  albumLinks,
  search,
  positionMs,
  onSeek,
  busy,
  onAct,
}: {
  trackId: string;
  data: LyricsData;
  artist: ArtistInfo | null;
  albumLinks: AlbumLinks;
  // What to look for on YouTube when Genius knows no playable video.
  search: string;
  positionMs: number;
  onSeek: (ms: number) => void;
  busy: boolean;
  onAct: (path: string, body?: Body) => Promise<boolean>;
}) {
  const video = data.youtube_id;
  // LRCLIB lyrics sometimes run early or late: a per-song shift. Positive shows the lyrics ahead of the song, and a
  // tapped line seeks back by the same amount.
  const [offset, setOffset] = useStoredState(`lyrics-offset:${trackId}`, 0);
  const hasWords = data.lines.some((line) => line.words?.length);
  const [byWord, setByWord] = useStoredState("lyrics-by-word", true);
  return (
    <>
      {/* About the song and its artist, apart from the lyrics; side by side from tablet width. */}
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <SongInfo data={data} artist={artist} trackId={trackId} busy={busy} onAct={onAct} />
        {artist && <ArtistCard artist={artist} />}
      </div>
      <Lyrics
        data={data}
        positionMs={positionMs + offset}
        onSeek={(ms) => onSeek(ms - offset)}
        byWord={byWord}
        controls={
          data.synced && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {hasWords && <HighlightToggle byWord={byWord} onChange={setByWord} />}
              <OffsetControl offset={offset} onChange={setOffset} />
            </div>
          )
        }
        after={
          <>
            {video && <YouTubeVideo id={video} />}
            <div className="flex flex-wrap gap-4">
              {data.genius_url && (
                <SourceLink href={data.genius_url} source="genius" label="This song on Genius" />
              )}
              {data.lrclib_url && (
                <SourceLink href={data.lrclib_url} source="lrclib" label="Lyrics on LRCLIB" />
              )}
              {video ? (
                <SourceLink
                  href={`https://www.youtube.com/watch?v=${video}`}
                  source="youtube"
                  label="Video on YouTube"
                />
              ) : (
                <SourceLink
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(search)}`}
                  source="youtube"
                  label="Search on YouTube"
                />
              )}
              {/* The album's, from MusicBrainz; each only when MusicBrainz has it. */}
              {albumLinks.wikipedia && (
                <SourceLink
                  href={albumLinks.wikipedia}
                  source="wikipedia"
                  label="Album on Wikipedia"
                  note="How the album was made and received"
                />
              )}
              {albumLinks.allmusic && (
                <SourceLink
                  href={albumLinks.allmusic}
                  source="allmusic"
                  label="Review on AllMusic"
                  note="A critic's review and rating; AllMusic covers nearly every album"
                />
              )}
              {albumLinks.bbc && (
                <SourceLink
                  href={albumLinks.bbc}
                  source="bbc"
                  label="Review on BBC Music"
                  note="BBC Music's review; it stopped reviewing around 2013, so only older albums have one"
                />
              )}
              {albumLinks.rateyourmusic && (
                <SourceLink
                  href={albumLinks.rateyourmusic}
                  source="rateyourmusic"
                  label="Ratings on RateYourMusic"
                  note="Listeners' ratings and reviews; the site may ask you to pass a bot check first"
                />
              )}
            </div>
          </>
        }
      />
    </>
  );
}
