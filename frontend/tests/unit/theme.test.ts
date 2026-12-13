import { test, expect } from "vitest";
import {
  contrast,
  readableInk,
  defaults,
  resolveTheme,
} from "../../src/styles/theme";

test("calculate relative contrast for light, dark and mid-tone colours", () => {
  expect(contrast("#000000", "#ffffff")).toBe(21);
  expect(contrast("#fafafa", "#fafafa")).toBe(1);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  for (const bg of ["#0b1742", "#757575", "#23a6cf", "#fafafa"]) {
    expect(contrast(bg, readableInk(bg))).toBeGreaterThanOrEqual(4.5);
  }
});
test("partial themes preserve the other defaults", () => {
  expect(resolveTheme({ accent: "#153baa" })).toEqual({
    ...defaults,
    accent: "#153baa",
  });
});
