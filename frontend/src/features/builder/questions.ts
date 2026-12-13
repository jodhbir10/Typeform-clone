import {
  AlignLeft,
  AlignJustify,
  Mail,
  ChevronDown,
  Star,
  Hash,
  ListChecks,
  ToggleLeft,
} from "lucide-react";
import type { Kind, Question } from "../../types/form";
export const kinds = {
  short_text: { name: "Short Text", color: "blue", icon: AlignLeft },
  long_text: { name: "Long Text", color: "blue", icon: AlignJustify },
  email: { name: "Email", color: "pink", icon: Mail },
  multiple_choice: {
    name: "Multiple Choice",
    color: "purple",
    icon: ListChecks,
  },
  dropdown: { name: "Dropdown", color: "purple", icon: ChevronDown },
  yes_no: { name: "Yes/No", color: "purple", icon: ToggleLeft },
  number: { name: "Number", color: "yellow", icon: Hash },
  rating: { name: "Rating", color: "green", icon: Star },
};
export const types = Object.keys(kinds) as Kind[];
export function hasOptions(type: Kind) {
  return type === "multiple_choice" || type === "dropdown";
}
export function hasLength(type: Kind) {
  return ["short_text", "long_text", "email"].includes(type);
}
export function changeType(q: Question, type: Kind): Question {
  return {
    ...q,
    type,
    max_length: hasLength(type) ? q.max_length : null,
    min_value: type === "number" ? q.min_value : null,
    max_value: type === "number" ? q.max_value : null,
    rating_scale: type === "rating" ? (q.rating_scale ?? 5) : null,
    allow_multiple: type === "multiple_choice" && q.allow_multiple,
    choices: hasOptions(type)
      ? hasOptions(q.type)
        ? q.choices
        : [{ id: crypto.randomUUID(), label: "" }]
      : [],
  };
}
export function newQuestion(type: Kind): Question {
  return changeType(
    {
      id: crypto.randomUUID(),
      type: "short_text",
      title: "",
      description: null,
      required: false,
      allow_multiple: false,
      min_value: null,
      max_value: null,
      max_length: null,
      rating_scale: null,
      choices: [],
    },
    type,
  );
}
export function duplicate(q: Question): Question {
  return {
    ...q,
    id: crypto.randomUUID(),
    choices: q.choices.map((c) => ({ ...c, id: crypto.randomUUID() })),
  };
}
