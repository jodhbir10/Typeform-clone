import {
  contrast,
  defaults,
  readableInk,
  resolveTheme,
} from "../../styles/theme";
import { useState } from "react";
import { Search, DoorOpen, Flag } from "lucide-react";
import { Modal } from "../../components/ui";
import { kinds, types, hasLength, changeType } from "./questions";
import type { Kind, Theme, Question } from "../../types/form";

export function TypeIcon({ type, number }: { type: Kind; number?: number }) {
  const info = kinds[type];
  return (
    <span className={"typeIcon " + info.color}>
      <info.icon />
      {number}
    </span>
  );
}
const groups: Record<string, Kind[]> = {
  "Contact info": ["email"],
  Choice: ["multiple_choice", "dropdown", "yes_no"],
  "Rating & ranking": ["rating"],
  Text: ["long_text", "short_text"],
  Other: ["number"],
};
export function Picker({
  close,
  add,
  welcome,
  ending,
}: {
  close: () => void;
  add: (type: Kind) => void;
  welcome: () => void;
  ending: () => void;
}) {
  const [term, setTerm] = useState("");
  const matches = (text: string) =>
    text.toLowerCase().includes(term.toLowerCase().trim());
  return (
    <Modal title="Add form elements" styleName="picker" close={close}>
      <div className="pickGrid">
        <div className="recommended">
          <label>
            <Search />
            <input
              type="search"
              placeholder="Search form elements"
              aria-label="Search form elements"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </label>
          <h3>Screens</h3>
          {matches("Welcome Screen") && (
            <button onClick={welcome}>
              <DoorOpen />
              Welcome Screen
            </button>
          )}
          {matches("End Screen Thank you") && (
            <button onClick={ending}>
              <Flag />
              End Screen
            </button>
          )}
        </div>
        {Object.entries(groups).map(([name, list]) => {
          const visible = list.filter((k) => matches(kinds[k].name));
          return (
            visible.length > 0 && (
              <section key={name}>
                <h3>{name}</h3>
                {visible.map((k) => (
                  <button key={k} onClick={() => add(k)}>
                    <TypeIcon type={k} />
                    {kinds[k].name}
                  </button>
                ))}
              </section>
            )
          );
        })}
        {!types.some((k) => matches(kinds[k].name)) &&
          !matches("Welcome Screen") &&
          !matches("End Screen Thank you") && (
            <p role="status">No matching elements</p>
          )}
      </div>
    </Modal>
  );
}
const palettes = [
  ["Pearl white", "#fafafa", "#2b232e", "#2b232e"],
  ["Classic blue", "#ffffff", "#17171a", "#0948b6"],
  ["Inky black", "#2b232e", "#fafafa", "#fafafa"],
  ["Forest green", "#ffffff", "#383838", "#116d6b"],
  ["Apricot", "#fff0cf", "#483328", "#9b4116"],
  ["Blush", "#fce7e3", "#432b37", "#933356"],
];
export function Design({
  theme,
  update,
  close,
}: {
  theme: Theme;
  update: (theme: Theme) => void;
  close: () => void;
}) {
  const [gallery, setGallery] = useState(true);
  const colors = resolveTheme(theme);
  const textRatio = contrast(colors.background, colors.text);
  const accentRatio = contrast(colors.background, colors.accent);
  const lowContrast = textRatio < 4.5 || accentRatio < 4.5;
  function improveContrast() {
    const ink = readableInk(colors.background);
    update({
      ...colors,
      text: textRatio < 4.5 ? ink : colors.text,
      accent: accentRatio < 4.5 ? ink : colors.accent,
    });
  }
  return (
    <Modal title="Design" styleName="design" close={close}>
      <div className="designBody">
        <div className="segments">
          <button aria-pressed={!gallery} onClick={() => setGallery(false)}>
            Custom theme
          </button>
          <button aria-pressed={gallery} onClick={() => setGallery(true)}>
            Gallery
          </button>
        </div>
        {gallery ? (
          <div className="palettes">
            {palettes.map(([name, background, text, accent]) => (
              <button
                key={name}
                aria-pressed={
                  background === colors.background &&
                  accent === colors.accent &&
                  text === colors.text
                }
                onClick={() => update({ ...theme, background, text, accent })}
              >
                <span
                  style={{
                    background,
                    color: text,
                    fontFamily: colors.font + ", sans-serif",
                  }}
                >
                  Question<span style={{ color: accent }}>Answer</span>
                  <i style={{ background: accent }} />
                </span>
                <b>{name}</b>
              </button>
            ))}
          </div>
        ) : (
          <div className="sheet">
            {(["background", "text", "accent"] as const).map((field) => (
              <label className="bar capitalize" key={field}>
                {field}
                <span className="flex gap-3 items-center">
                  {colors[field]}
                  <input
                    type="color"
                    aria-label={field + " colour"}
                    value={colors[field]}
                    onChange={(e) =>
                      update({ ...colors, [field]: e.target.value })
                    }
                  />
                </span>
              </label>
            ))}
            <label>
              Font
              <select
                className="field"
                value={colors.font}
                onChange={(e) => update({ ...colors, font: e.target.value })}
              >
                {[
                  "Segoe UI",
                  "Arial",
                  "Georgia",
                  "Verdana",
                  "Courier New",
                  "Trebuchet MS",
                ].map((font) => (
                  <option key={font}>{font}</option>
                ))}
              </select>
            </label>
            <div
              className="p-5 rounded-lg"
              style={{
                color: colors.text,
                background: colors.background,
                fontFamily: colors.font + ", sans-serif",
              }}
            >
              Question<div style={{ color: colors.accent }}>Answer</div>
            </div>
            <p role="status" className="contrastNote">
              Text contrast {textRatio.toFixed(2)} to 1 · Accent{" "}
              {accentRatio.toFixed(2)} to 1
              {lowContrast && " — Aim for at least 4.5 to 1 for both colours."}
            </p>
            {lowContrast && (
              <button className="primary" onClick={improveContrast}>
                Improve contrast
              </button>
            )}
            <button className="outlineBtn" onClick={() => update(defaults)}>
              Reset theme
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
function Toggle({
  label,
  on,
  toggle,
}: {
  label: string;
  on: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className="bar toggle"
      role="switch"
      aria-checked={on}
      onClick={toggle}
    >
      {label}
      <span />
    </button>
  );
}
export function Settings({
  q,
  update,
}: {
  q: Question;
  update: (fields: Partial<Question>) => void;
}) {
  const [confirm, setConfirm] = useState<Kind | null>(null);
  function select(type: Kind) {
    if (
      q.choices.some((c) => c.label) &&
      !["dropdown", "multiple_choice"].includes(type)
    )
      setConfirm(type);
    else update(changeType(q, type));
  }
  function limit(
    key: "min_value" | "max_value" | "max_length" | "rating_scale",
    label: string,
  ) {
    const positive = key === "rating_scale" || key === "max_length";
    return (
      <label>
        {label}
        <input
          className="field"
          type="number"
          step={positive ? 1 : "any"}
          min={positive ? 1 : undefined}
          value={q[key] ?? ""}
          placeholder="No limit"
          onChange={(e) =>
            update({
              [key]: e.target.value === "" ? null : e.target.valueAsNumber,
            })
          }
        />
      </label>
    );
  }
  return (
    <>
      <h2>Answer</h2>
      <label className="typeSelect">
        <TypeIcon type={q.type} />
        <select
          aria-label="Question type"
          value={q.type}
          onChange={(e) => select(e.target.value as Kind)}
        >
          {types.map((k) => (
            <option key={k} value={k}>
              {kinds[k].name}
            </option>
          ))}
        </select>
      </label>
      <hr />
      <Toggle
        label="Required"
        on={q.required}
        toggle={() => update({ required: !q.required })}
      />
      {q.type === "multiple_choice" && (
        <Toggle
          label="Multiple selections"
          on={q.allow_multiple}
          toggle={() => update({ allow_multiple: !q.allow_multiple })}
        />
      )}
      {hasLength(q.type) && limit("max_length", "Maximum length")}
      {q.type === "number" && (
        <>
          {limit("min_value", "Minimum")}
          {limit("max_value", "Maximum")}
        </>
      )}
      {q.type === "rating" && limit("rating_scale", "Rating scale")}
      {confirm && (
        <Modal title="Change question type?" close={() => setConfirm(null)}>
          <div className="sheet">
            This will remove the choices from your draft. Published answers are
            preserved.
            <footer>
              <button onClick={() => setConfirm(null)}>Cancel</button>
              <button
                className="primary"
                onClick={() => {
                  update(changeType(q, confirm));
                  setConfirm(null);
                }}
              >
                Change type
              </button>
            </footer>
          </div>
        </Modal>
      )}
    </>
  );
}
