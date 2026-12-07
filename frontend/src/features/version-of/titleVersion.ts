// The backend's OTHER_RECORDING words, in Spotify's suffix only ("I Go To Sleep - Live", "Song (Demo)").
const OTHER_RECORDING =
  /\b(live|demo|take|mix|remix|edit|version|acoustic|instrumental|karaoke|session|rehearsal)\b/i;

// "I Go To Sleep - Live": "I Go To Sleep" and "Live", capitalized the same way whatever the title's case ("- LIVE",
// "(live)"), for the pill's label. No versionWord for a plain title, a remaster, or a version word
// that's part of the song's own name ("Live For You").
export function titleVersion(name: string) {
  const studioTitle = name
    .replaceAll(/\s*[([].*?[)\]]/g, "")
    .split(" - ")[0]
    .trim();
  const asWritten = name.replace(studioTitle, "").match(OTHER_RECORDING)?.[1];
  return {
    studioTitle,
    versionWord: asWritten && asWritten[0].toUpperCase() + asWritten.slice(1).toLowerCase(),
  };
}
