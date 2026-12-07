import { expect, test } from "vitest";
import type { LyricsData } from "../../entities/song/model";
import { currentLine } from "./currentLine";

const lyrics = (synced: boolean, times: Array<number | null>) =>
  ({ synced, lines: times.map((t_ms) => ({ t_ms, text: "" })) }) as LyricsData;

test("the last line started, a little early", () => {
  const data = lyrics(true, [1000, 5000, 9000]);
  expect(currentLine(data, 0)).toBe(-1);
  expect(currentLine(data, 1000)).toBe(0);
  expect(currentLine(data, 4800)).toBe(1); // 300 ms early
  expect(currentLine(data, 4600)).toBe(0);
  expect(currentLine(data, 60_000)).toBe(2);
});

test("untimed lines are skipped, and unsynced lyrics have no current line", () => {
  expect(currentLine(lyrics(true, [1000, null, 9000]), 5000)).toBe(0);
  expect(currentLine(lyrics(false, [1000]), 5000)).toBe(-1);
});
