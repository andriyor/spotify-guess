import { expect, test } from "vitest";
import { clock } from "./clock";

test.each([
  [0, "0:00"],
  [9999, "0:09"],
  [65_000, "1:05"],
  [3_600_000, "60:00"],
  [-500, "0:00"],
])("%i ms is %s", (ms, shown) => {
  expect(clock(ms)).toBe(shown);
});
