import { Plus, X, Star } from "lucide-react";
import type { Question, Screen } from "../../types/form";
import { hasOptions } from "./questions";
import { Sortable } from "./Sortable";

export function QuestionCanvas({
  q,
  index,
  update,
}: {
  q: Question;
  index: number;
  update: (fields: Partial<Question>) => void;
}) {
  return (
    <div className="prompt">
      <span className="counter">{index + 1}</span>
      <div className="titleLine">
        <textarea
          rows={1}
          className="promptTitle"
          aria-label="Question title"
          value={q.title}
          placeholder="Your question here"
          onChange={(e) => update({ title: e.target.value })}
        />
        {q.required && <span>*</span>}
      </div>
      <textarea
        rows={1}
        aria-label="Description"
        placeholder="Description (optional)"
        value={q.description ?? ""}
        onChange={(e) => update({ description: e.target.value })}
      />
      <div className="sample">
        {hasOptions(q.type) ? (
          <>
            <Sortable
              label="choice"
              items={q.choices}
              move={(choices) => update({ choices })}
            >
              {(choice, i) => (
                <div className="option">
                  <span>{i < 26 ? String.fromCharCode(65 + i) : i + 1}</span>
                  <input
                    aria-label={"Choice " + (i + 1)}
                    placeholder="Type a choice"
                    value={choice.label}
                    onChange={(e) =>
                      update({
                        choices: q.choices.map((c) =>
                          c.id === choice.id
                            ? { ...c, label: e.target.value }
                            : c,
                        ),
                      })
                    }
                  />
                  <button
                    aria-label={"Remove choice " + (i + 1)}
                    className="icon"
                    onClick={() =>
                      update({
                        choices: q.choices.filter((c) => c.id !== choice.id),
                      })
                    }
                  >
                    <X />
                  </button>
                </div>
              )}
            </Sortable>
            <button
              className="mt-2 text-sm"
              onClick={() =>
                update({
                  choices: [
                    ...q.choices,
                    { id: crypto.randomUUID(), label: "" },
                  ],
                })
              }
            >
              <Plus />
              Add choice
            </button>
          </>
        ) : q.type === "rating" ? (
          <div className="flex gap-2 flex-wrap">
            {Array.from(
              { length: Math.min(20, Math.max(0, q.rating_scale ?? 0)) },
              (_, i) => (
                <Star key={i} />
              ),
            )}
            {(q.rating_scale ?? 0) > 20 && " / " + q.rating_scale}
          </div>
        ) : q.type === "yes_no" ? (
          <div className="flex gap-3">
            <span className="option">Y · Yes</span>
            <span className="option">N · No</span>
          </div>
        ) : (
          <div className="underlineSample">
            {q.type === "email"
              ? "name@example.com"
              : q.type === "number"
                ? "123"
                : "Type your answer here…"}
            {q.type === "long_text" && (
              <p className="text-sm">Shift + Enter for a new line</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export function ScreenCanvas({
  screen,
  welcome,
  update,
}: {
  screen: Screen;
  welcome: boolean;
  update: (next: Screen) => void;
}) {
  return (
    <div className="prompt text-center">
      <textarea
        rows={1}
        className="promptTitle"
        aria-label="Screen title"
        placeholder={welcome ? "Welcome" : "Thank you!"}
        value={screen.title ?? ""}
        onChange={(e) => update({ ...screen, title: e.target.value })}
      />
      <textarea
        rows={1}
        aria-label="Screen description"
        placeholder="Description (optional)"
        value={screen.description ?? ""}
        onChange={(e) => update({ ...screen, description: e.target.value })}
      />
      {welcome && (
        <input
          className="startLabel"
          aria-label="Start button label"
          placeholder="Start"
          value={screen.button ?? ""}
          onChange={(e) => update({ ...screen, button: e.target.value })}
        />
      )}
    </div>
  );
}
