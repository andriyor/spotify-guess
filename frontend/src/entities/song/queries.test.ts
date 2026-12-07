import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { expected, type Playing } from "./queries";

const RECEIVED_AT = 1_000_000;
const playing: Playing = {
  hidden: false,
  is_playing: true,
  progress_ms: 10_000,
  device: { id: "pi", name: "Pi", volume_percent: 50 },
  track: null,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(RECEIVED_AT + 2000); // two seconds since the last poll
});
afterEach(() => {
  vi.useRealTimers();
});

test("pause keeps the position counted since the poll; play from a pause keeps it as is", () => {
  expect(expected(playing, RECEIVED_AT, "/api/player/play-pause", {})).toMatchObject({
    is_playing: false,
    progress_ms: 12_000,
  });
  const paused = { ...playing, is_playing: false };
  expect(expected(paused, RECEIVED_AT, "/api/player/play-pause", {})).toMatchObject({
    is_playing: true,
    progress_ms: 10_000,
  });
});

test("a skip plays from the start", () => {
  const paused = { ...playing, is_playing: false };
  for (const path of ["/api/player/next", "/api/player/previous"]) {
    expect(expected(paused, RECEIVED_AT, path, {})).toMatchObject({
      is_playing: true,
      progress_ms: 0,
    });
  }
});

test("seek and volume take the asked value", () => {
  expect(expected(playing, RECEIVED_AT, "/api/seek", { position_ms: 30_000 }).progress_ms).toBe(
    30_000,
  );
  expect(
    expected(playing, RECEIVED_AT, "/api/volume", { volume_percent: 80 }).device?.volume_percent,
  ).toBe(80);
});

test("volume without a device, or an unknown control, changes nothing", () => {
  const noDevice = { ...playing, device: null };
  expect(expected(noDevice, RECEIVED_AT, "/api/volume", { volume_percent: 80 })).toBe(noDevice);
  expect(expected(playing, RECEIVED_AT, "/api/transfer", { device_id: "x" })).toBe(playing);
});
