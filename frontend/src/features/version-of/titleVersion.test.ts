import { expect, test } from "vitest";
import { titleVersion } from "./titleVersion";

test.each([
  ["I Go To Sleep - Live", "I Go To Sleep", "Live"],
  ["Song (Demo)", "Song", "Demo"],
  ["Song (Demo) - Remastered 2011", "Song", "Demo"],
  ["Song - Acoustic Version", "Song", "Acoustic"],
  ["Song - LIVE", "Song", "Live"],
  ["Song (live)", "Song", "Live"],
  // A remaster is the same recording, and a version word in the song's own name isn't a version.
  ["Song - Remastered 2011", "Song", undefined],
  ["Live For You", "Live For You", undefined],
  ["I Go To Sleep", "I Go To Sleep", undefined],
])("%s", (name, studioTitle, versionWord) => {
  expect(titleVersion(name)).toEqual({ studioTitle, versionWord });
});
