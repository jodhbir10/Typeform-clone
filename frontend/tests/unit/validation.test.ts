import { test, expect } from "vitest";
import { newQuestion } from "../../src/features/builder/questions";
import { validate, entries } from "../../src/features/respondent/validation";

test("skip blanks while preserving zero and No", () => {
  const questions = [
    newQuestion("number"),
    newQuestion("yes_no"),
    newQuestion("short_text"),
  ];
  const [n, b, t] = questions;
  const form = {
    title: "Survey",
    questions,
    theme: {},
    welcome_screen: null,
    thank_you_screen: {},
  };
  expect(entries(form, { [n.id]: "0", [b.id]: false, [t.id]: "  " })).toEqual([
    { question_id: n.id, value: 0 },
    { question_id: b.id, value: false },
  ]);
  expect(validate({ ...b, required: true }, false)).toBe("");
  expect(validate({ ...t, required: true }, "  ")).toMatch(/answer/);
});
test("count code points and reject invalid ranges", () => {
  const text = { ...newQuestion("short_text"), max_length: 1 };
  expect(validate(text, "🙂")).toBe("");
  expect(validate(text, "🙂!")).toMatch(/at most/);
  const n = { ...newQuestion("number"), min_value: -1, max_value: 2 };
  for (const value of ["NaN", "1e999", "-2", "3", "0x1"])
    expect(validate(n, value)).toBeTruthy();
  expect(validate(n, "-0.5")).toBe("");
  expect(
    validate({ ...newQuestion("rating"), rating_scale: 3 }, 4),
  ).toBeTruthy();
});
test("accept only distinct available choices and enforce single selection", () => {
  const q = {
    ...newQuestion("multiple_choice"),
    choices: [
      { id: "a", label: "Apple" },
      { id: "b", label: "Pear" },
    ],
  };
  expect(validate(q, ["a", "b"])).toBeTruthy();
  const multi = { ...q, allow_multiple: true };
  expect(validate(multi, ["a", "b"])).toBe("");
  expect(validate(multi, ["b", "b"])).toBeTruthy();
  expect(validate(multi, ["x"])).toBeTruthy();
});
