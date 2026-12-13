import { test, expect } from "vitest";
import {
  newQuestion,
  duplicate,
  changeType,
  types,
} from "../../src/features/builder/questions";

test("new questions have unique identities and matching settings", () => {
  const items = types.map(newQuestion);
  expect(new Set(items.map((i) => i.id)).size).toBe(8);
  expect(items.filter((q) => q.choices.length)).toHaveLength(2);
  expect(items.find((q) => q.type === "rating")?.rating_scale).toBe(5);
});

test("copies keep content but use new identities", () => {
  const original = newQuestion("multiple_choice");
  original.choices[0].label = "Yes";
  const copy = duplicate(original);
  expect(copy.id).not.toBe(original.id);
  expect(copy.choices[0].id).not.toBe(original.choices[0].id);
  expect(copy.choices[0].label).toBe("Yes");
});

test("compatible type changes keep choices and drop invalid settings", () => {
  const original = { ...newQuestion("multiple_choice"), allow_multiple: true };
  const dropdown = changeType(original, "dropdown");
  expect(dropdown.choices).toEqual(original.choices);
  expect(dropdown.allow_multiple).toBe(false);
  expect(changeType(dropdown, "number").choices).toEqual([]);
});
