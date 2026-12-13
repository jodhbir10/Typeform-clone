import { request } from "./client";
import type { Draft, Summary, FormPage } from "../../types/form";
const root = "/creator/forms";
export const forms = {
  list: (search: string, page: number, sort: string) =>
    request<FormPage>(
      root +
        "?" +
        new URLSearchParams({
          search,
          page: String(page),
          page_size: "12",
          sort,
          direction: sort === "title" ? "asc" : "desc",
        }),
    ),
  get: (id: string) => request<Draft>(root + "/" + id),
  create: (title: string) => request<Draft>(root, "POST", { title }),
  rename: (form: Summary, title: string) =>
    request<Draft>(
      root + "/" + form.id + "?expected_revision=" + form.draft_revision,
      "PATCH",
      { title },
    ),
  duplicate: (form: Summary) =>
    request<Draft>(
      root +
        "/" +
        form.id +
        "/duplicate?expected_revision=" +
        form.draft_revision,
      "POST",
    ),
  remove: (form: Summary) =>
    request<void>(
      root + "/" + form.id + "?expected_revision=" + form.draft_revision,
      "DELETE",
    ),
  save: (draft: Draft) =>
    request<Draft>(
      root +
        "/" +
        draft.id +
        "/draft?expected_revision=" +
        draft.draft_revision,
      "PUT",
      content(draft),
    ),
};

// The server derives positions from array order. Omit server-managed columns.
export function content(draft: Draft) {
  const { title, theme, welcome_screen, thank_you_screen } = draft;
  return {
    title,
    theme,
    welcome_screen,
    thank_you_screen,
    questions: draft.questions.map((q) => ({
      id: q.id,
      type: q.type,
      title: q.title,
      description: q.description,
      required: q.required,
      allow_multiple: q.allow_multiple,
      min_value: q.min_value,
      max_value: q.max_value,
      max_length: q.max_length,
      rating_scale: q.rating_scale,
      choices: q.choices.map(({ id, label }) => ({ id, label })),
    })),
  };
}
