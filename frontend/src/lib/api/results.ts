import type { Kind } from "../../types/form";
import { request } from "./client";

export type Column = { id: string; title: string; type: Kind };
export type Value = string | string[] | number | boolean;
export type Submission = {
  id: string;
  submitted_at: string;
  version: number;
  answers: Record<string, Value | undefined>;
};
export type ResponsePage = {
  title: string;
  total: number;
  versions: number[];
  page: number;
  page_size: number;
  columns: Column[];
  items: Submission[];
};
export type Detail = {
  title: string;
  questions: Column[];
  response: Submission;
};
export type QuestionStats = Column & {
  count: number;
  multiple: boolean;
  recent: string[];
  minimum: number | null;
  maximum: number | null;
  average: number | null;
  scale: number | null;
  distribution: { label: string; count: number; percentage: number }[];
};
export type Summary = {
  title: string;
  total: number;
  questions: QuestionStats[];
};

function path(id: string) {
  return "/creator/forms/" + id;
}
export const results = {
  list: (
    id: string,
    page: number,
    search: string,
    days: string,
    version: string,
  ) => {
    const params = new URLSearchParams({ page: String(page) });
    if (search) params.set("search", search);
    if (days) params.set("days", days);
    if (version) params.set("version", version);
    return request<ResponsePage>(path(id) + "/responses?" + params);
  },
  detail: (id: string, responseId: string) =>
    request<Detail>(path(id) + "/responses/" + responseId),
  summary: (id: string) => request<Summary>(path(id) + "/summary"),
};
