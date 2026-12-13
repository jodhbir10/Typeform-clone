import type { AnswerValue, Definition, Entry } from "../../lib/api/publication";
import type { Question } from "../../types/form";
export type Answers = Record<string, AnswerValue>;
function blank(value: AnswerValue | undefined) {
  return (
    value === undefined ||
    (typeof value === "string" && !value.trim()) ||
    (Array.isArray(value) && !value.length)
  );
}
export function validate(q: Question, value: AnswerValue | undefined) {
  if (blank(value)) return q.required ? "Please answer this question." : "";
  const text = String(value);
  if (q.max_length && Array.from(text).length > q.max_length)
    return "Use at most " + q.max_length + " characters.";
  switch (q.type) {
    case "email":
      if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(text))
        return "Enter a valid email address.";
      break;
    case "number": {
      const n = Number(value);
      if (
        !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text.trim()) ||
        !Number.isFinite(n)
      )
        return "Enter a number.";
      if (q.min_value !== null && n < q.min_value)
        return "Enter at least " + q.min_value + ".";
      if (q.max_value !== null && n > q.max_value)
        return "Enter at most " + q.max_value + ".";
      break;
    }
    case "rating":
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > (q.rating_scale ?? 5)
      )
        return "Choose a rating.";
      break;
    case "yes_no":
      if (typeof value !== "boolean") return "Choose Yes or No.";
      break;
    case "dropdown":
    case "multiple_choice":
      if (
        !Array.isArray(value) ||
        (!q.allow_multiple && value.length > 1) ||
        new Set(value).size !== value.length ||
        value.some((id) => !q.choices.some((c) => c.id === id))
      )
        return "Select an available option.";
  }
  return "";
}
export function entries(form: Definition, answers: Answers): Entry[] {
  return form.questions
    .filter((q) => !blank(answers[q.id]))
    .map((q) => ({
      question_id: q.id,
      value: q.type === "number" ? Number(answers[q.id]) : answers[q.id],
    }));
}
