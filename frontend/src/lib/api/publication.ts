import { request } from "./client";
import type { Draft } from "../../types/form";
export type Definition = Pick<
  Draft,
  "title" | "questions" | "theme" | "welcome_screen" | "thank_you_screen"
>;
export type Publication = {
  slug: string | null;
  is_published: boolean;
  draft_revision: number;
  latest: null | {
    version_number: number;
    draft_revision: number;
    published_at: string;
  };
};
export type Issued = { version_id: string; token: string; form: Definition };
export type AnswerValue = string | string[] | boolean | number;
export type Entry = { question_id: string; value: AnswerValue };
export const publication = {
  status: (id: string) =>
    request<Publication>("/creator/forms/" + id + "/publication"),
  change: (id: string, revision: number, live: boolean) =>
    request<Publication>(
      "/creator/forms/" +
        id +
        (live ? "/publish" : "/unpublish") +
        "?expected_revision=" +
        revision,
      "POST",
    ),
  read: (slug: string) =>
    request<Issued>("/public/forms/" + encodeURIComponent(slug)),
  submit: (slug: string, issued: Issued, key: string, answers: Entry[]) =>
    request<{ accepted: true }>(
      "/public/forms/" + encodeURIComponent(slug) + "/responses",
      "POST",
      {
        version_id: issued.version_id,
        token: issued.token,
        submission_key: key,
        answers,
      },
    ),
};
