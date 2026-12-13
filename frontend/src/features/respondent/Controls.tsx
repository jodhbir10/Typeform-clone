import { useEffect, useId, useState } from "react";
import { Check, ChevronDown, Star } from "lucide-react";
import type { Question } from "../../types/form";
import type { AnswerValue } from "../../lib/api/publication";

type Props = {
  q: Question;
  value?: AnswerValue;
  change: (value: AnswerValue, advance?: boolean) => void;
  invalid: boolean;
};

function Dropdown({ q, value, change, invalid }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [index, setIndex] = useState(0);
  const selected = q.choices.find(
    (c) => Array.isArray(value) && c.id === value[0],
  );
  const items = q.choices.filter((c) =>
    c.label.toLowerCase().includes(term.toLowerCase()),
  );
  function choose(key: string) {
    setOpen(false);
    setTerm("");
    setIndex(0);
    change([key], true);
  }
  useEffect(() => {
    if (open)
      document
        .getElementById(id + "-" + index)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, id, index]);
  return (
    <div className="dropdownInput">
      <div className="dropLine">
        <input
          data-focus
          role="combobox"
          aria-autocomplete="list"
          aria-required={q.required}
          aria-labelledby={"prompt-" + q.id}
          aria-invalid={invalid}
          aria-describedby={"description-" + q.id + " feedback-" + q.id}
          aria-expanded={open}
          aria-controls={id}
          aria-activedescendant={
            open && items[index] ? id + "-" + index : undefined
          }
          placeholder="Search or select an option"
          value={open ? term : (selected?.label ?? "")}
          onClick={() => setOpen(true)}
          onFocus={(e) => e.target.select()}
          onBlur={() => {
            setOpen(false);
            setTerm("");
          }}
          onChange={(e) => {
            setTerm(e.target.value);
            setOpen(true);
            setIndex(0);
            if (selected && !e.target.value) change([]);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              setTerm("");
              return;
            }
            if (e.key === "Enter" && open) {
              e.preventDefault();
              e.stopPropagation();
              if (items[index]) choose(items[index].id);
              return;
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              e.stopPropagation();
              setIndex(
                open
                  ? Math.max(
                      0,
                      Math.min(
                        items.length - 1,
                        index + (e.key === "ArrowDown" ? 1 : -1),
                      ),
                    )
                  : 0,
              );
              setOpen(true);
            }
          }}
        />
        <ChevronDown aria-hidden />
      </div>
      <div
        id={id}
        role="listbox"
        aria-labelledby={"prompt-" + q.id}
        hidden={!open}
      >
        {items.map((c, i) => (
          <div
            key={c.id}
            id={id + "-" + i}
            role="option"
            aria-selected={selected?.id === c.id}
            data-highlight={index === i}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => choose(c.id)}
          >
            {c.label}
          </div>
        ))}
        {!items.length && <span role="status">No matching choices</span>}
      </div>
    </div>
  );
}

export function Controls(props: Props) {
  const { q, value, change, invalid } = props;
  const common = {
    "aria-labelledby": "prompt-" + q.id,
    "aria-invalid": invalid,
    "aria-describedby": "description-" + q.id + " feedback-" + q.id,
    "data-focus": true,
  };
  if (q.type === "dropdown") return <Dropdown {...props} />;
  if (q.type === "yes_no" || q.type === "multiple_choice") {
    const options =
      q.type === "yes_no"
        ? [
            { id: "yes", label: "Yes" },
            { id: "no", label: "No" },
          ]
        : q.choices;
    return (
      <div {...common} tabIndex={-1} role="group" className="answers">
        {q.allow_multiple && <small>Choose as many as you like</small>}
        {options.map((option, i) => {
          const active =
            q.type === "yes_no"
              ? value === (i === 0)
              : Array.isArray(value) && value.includes(option.id);
          return (
            <button
              key={option.id}
              aria-pressed={active}
              onClick={() => pick(q, i, value, change)}
            >
              <kbd>
                {q.type === "yes_no"
                  ? option.label[0]
                  : i < 26
                    ? String.fromCharCode(65 + i)
                    : i + 1}
              </kbd>
              <span>{option.label}</span>
              {active && <Check />}
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "rating") {
    const scale = q.rating_scale ?? 5;
    if (scale > 20)
      return (
        <input
          {...common}
          aria-required={q.required}
          type="number"
          min={1}
          max={scale}
          placeholder={"1 to " + scale}
          value={typeof value === "number" ? value : ""}
          onChange={(e) => change(e.target.value ? Number(e.target.value) : "")}
        />
      );
    return (
      <div role="group" {...common} tabIndex={-1} className="ratingChoices">
        {Array.from({ length: scale }, (_, i) => (
          <button
            key={i}
            aria-label={"Rate " + (i + 1) + " out of " + scale}
            aria-pressed={value === i + 1}
            onClick={() => change(value === i + 1 ? "" : i + 1)}
          >
            <Star
              fill={
                typeof value === "number" && value > i ? "currentColor" : "none"
              }
            />
            {i + 1}
          </button>
        ))}
      </div>
    );
  }
  const text = String(value ?? "");
  if (q.type === "long_text")
    return (
      <>
        <textarea
          {...common}
          aria-required={q.required}
          rows={3}
          placeholder="Type your answer here…"
          value={text}
          onChange={(e) => change(e.target.value)}
        />
        <small>Shift + Enter for a new line</small>
      </>
    );
  return (
    <input
      {...common}
      aria-required={q.required}
      type={q.type === "email" ? "email" : "text"}
      inputMode={q.type === "number" ? "decimal" : undefined}
      autoComplete={q.type === "email" ? "email" : "off"}
      value={text}
      onChange={(e) => change(e.target.value)}
      placeholder={
        q.type === "email"
          ? "name@example.com"
          : q.type === "number"
            ? "Type a number…"
            : "Type your answer here…"
      }
    />
  );
}

export function pick(
  q: Question,
  i: number,
  value: AnswerValue | undefined,
  change: Props["change"],
) {
  if (q.type === "yes_no") {
    change(i === 0, true);
    return;
  }
  const option = q.choices[i];
  if (!option) return;
  const selected = Array.isArray(value) ? value : [];
  if (!q.allow_multiple) {
    change([option.id], true);
    return;
  }
  change(
    selected.includes(option.id)
      ? selected.filter((id) => id !== option.id)
      : [...selected, option.id],
  );
}
