export type Kind =
  | "short_text"
  | "long_text"
  | "multiple_choice"
  | "dropdown"
  | "email"
  | "number"
  | "yes_no"
  | "rating";
export type Choice = { id: string; label: string };
export type Question = {
  id: string;
  type: Kind;
  title: string;
  description: string | null;
  required: boolean;
  choices: Choice[];
  allow_multiple: boolean;
  max_length: number | null;
  min_value: number | null;
  max_value: number | null;
  rating_scale: number | null;
};
export type Theme = {
  background?: string;
  text?: string;
  accent?: string;
  font?: string;
};
export type Screen = { title?: string; description?: string; button?: string };
export type Summary = {
  id: string;
  title: string;
  is_published: boolean;
  draft_revision: number;
  response_count: number;
  updated_at: string;
};
export type Draft = Summary & {
  theme: Theme;
  welcome_screen: Screen | null;
  thank_you_screen: Screen;
  questions: Question[];
};
export type FormPage = {
  items: Summary[];
  total: number;
  page: number;
  page_size: number;
};
