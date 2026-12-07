import { Repeat } from "lucide-react";
import type { NowPlayingTrack } from "../../entities/song/model";
import { useLyrics } from "../../entities/song/queries";
import type { Body } from "../../shared/api/client";
import { PlayFound } from "../play-original/PlayFound";

// Genius's relations that make the playing song another artist's or another take's version of a song.
const VERSION_OF = ["Cover of", "Remix of", "Live version of"];
// The backend's OTHER_RECORDING words, in Spotify's suffix only ("I Go To Sleep - Live", "Song (Demo)").
const OTHER_RECORDING =
  /\b(live|demo|take|mix|remix|edit|version|acoustic|instrumental|karaoke|session|rehearsal)\b/i;

type Act = (path: string, body?: Body) => Promise<boolean>;

// "Cover of · I Go to Sleep (Demo) · The Kinks" under the title, so a cover reads as one at a glance. From the
// lyrics the page already loads (same query, no extra request), with the same play button the Song card has.
// A live or demo take that Genius files under the studio song gets "Live version of · I Go To Sleep · Sia" from
// Spotify's title instead, playing the studio recording (/api/find skips live albums for a plain title).
export function VersionOf({
  track,
  busy,
  onAct,
}: {
  track: NowPlayingTrack;
  busy: boolean;
  onAct: Act;
}) {
  const { data } = useLyrics(track.id);
  const relation = data?.relations.find((r) => VERSION_OF.includes(r.type));
  const song = relation?.songs[0];
  const studio = track.name
    .replaceAll(/\s*[([].*?[)\]]/g, "")
    .split(" - ")[0]
    .trim();
  const word = track.name.replace(studio, "").match(OTHER_RECORDING)?.[1];
  const back = `spotify:track:${track.id}`;
  // Genius naming a live version or remix already says it, with the right original.
  const take =
    word &&
    track.artists[0] &&
    relation?.type !== "Live version of" &&
    relation?.type !== "Remix of";
  return (
    <>
      {take && (
        <Chip
          type={`${word[0].toUpperCase()}${word.slice(1).toLowerCase()} version of`}
          name={studio}
          artist={track.artists[0]}
          {...{ busy, onAct, back }}
        />
      )}
      {relation && song && (
        <Chip
          type={relation.type}
          name={song.name ?? song.title}
          artist={song.artist}
          title={`${relation.type} ${song.title}`}
          playable={Boolean(song.name)}
          {...{ busy, onAct, back }}
        />
      )}
    </>
  );
}

function Chip({
  type,
  name,
  artist,
  title,
  playable = true,
  busy,
  onAct,
  back,
}: {
  type: string;
  name: string;
  artist: string | null;
  title?: string;
  playable?: boolean;
  busy: boolean;
  onAct: Act;
  back: string;
}) {
  // No year: Genius dates the release, which for an original can be decades after the recording (the Kinks demo
  // of 1965 came out in 1998), so it read as older covers coming before their original.
  const what = [name, artist].filter(Boolean).join(" · ");
  const canPlay = playable && artist;
  return (
    <p
      title={title ?? `${type} ${what}`}
      className={`mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-amber-400/10 py-0.5 pl-1.5 ${canPlay ? "pr-0.5" : "pr-2.5"} text-xs ring-1 ring-amber-400/30`}
    >
      <Repeat className="size-3 shrink-0 text-amber-300" aria-hidden />
      <span className="shrink-0 font-semibold text-amber-200">{type}</span>
      <span className="truncate text-zinc-300">{what}</span>
      {canPlay && (
        <PlayFound small name={name} artist={artist} busy={busy} onAct={onAct} backUri={back} />
      )}
    </p>
  );
}
