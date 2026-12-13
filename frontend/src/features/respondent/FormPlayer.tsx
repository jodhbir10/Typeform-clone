"use client";
import { Logo } from "../../components/ui";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ArrowRight,
  Check,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";
import { ApiError } from "../../lib/api/client";
import type { AnswerValue, Definition, Entry } from "../../lib/api/publication";
import { Controls, pick } from "./Controls";
import { entries, validate, type Answers } from "./validation";
import { resolveTheme } from "../../styles/theme";
import "./player.css";

type Props = {
  form: Definition;
  submit?: (answers: Entry[], key: string) => Promise<unknown>;
};
export default function FormPlayer({ form, submit }: Props) {
  const { questions } = form;
  const theme = resolveTheme(form.theme);
  const [step, setStep] = useState(form.welcome_screen ? -1 : 0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  const locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);

  const reduced = useReducedMotion();
  const q = questions[step];
  const last = step === questions.length - 1;
  const done = step === questions.length;
  const first = form.welcome_screen ? -1 : 0;
  const screen = done ? form.thank_you_screen : form.welcome_screen;
  const value = q ? answers[q.id] : undefined;
  useLayoutEffect(() => {
    // Exiting slides remain mounted during the animation.
    const node = root.current?.querySelector<HTMLElement>(
      '[data-step="' + step + '"]',
    );
    root.current?.querySelectorAll<HTMLElement>(".slide").forEach((item) => {
      item.inert = item !== node;
    });
    if (node) {
      node.scrollTop = 0;
      const control = node.querySelector<HTMLElement>("[data-focus]");
      control?.focus({ preventScroll: true });
      // Long descriptions can push the input below a small viewport.
      if (
        control &&
        control.getBoundingClientRect().top >=
          node.getBoundingClientRect().bottom
      ) {
        control.scrollIntoView({ block: "nearest" });
      }
    }
    return () => clearTimeout(timer.current);
  }, [step]);
  useEffect(() => {
    const viewport = window.visualViewport;
    const node = root.current;
    if (!viewport || !node || !submit) return;
    function resize() {
      if (node && viewport) {
        node.style.height = viewport.height + "px";
        node.style.top = viewport.offsetTop + "px";
        if (
          node.contains(document.activeElement) &&
          viewport.scale === 1 &&
          viewport.height < window.innerHeight
        ) {
          document.activeElement?.scrollIntoView({ block: "nearest" });
        }
      }
    }
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [submit]);
  function go(index: number) {
    clearTimeout(timer.current);
    if (locked.current || index < first || index >= questions.length) return;
    setError("");
    setFailed(false);
    setDirection(index > step ? 1 : -1);
    setStep(index);
  }
  function change(next: AnswerValue, auto = false) {
    if (locked.current) return;
    clearTimeout(timer.current);
    setAnswers((prev) => ({ ...prev, [q.id]: next }));
    setError("");
    setFailed(false);
    if (auto && !last) timer.current = setTimeout(() => go(step + 1), 300);
  }
  async function next() {
    if (locked.current || done) return;
    clearTimeout(timer.current);
    if (!q) {
      go(0);
      return;
    }
    const issue = validate(q, value);
    if (issue) {
      setError(issue);
      root.current
        ?.querySelector<HTMLElement>(".slide:not([inert]) [data-focus]")
        ?.focus();
      return;
    }
    if (!last) {
      go(step + 1);
      return;
    }
    locked.current = true;
    setBusy(true);
    setError("");
    setFailed(false);
    try {
      if (submit) await submit(entries(form, answers), key);
      setDirection(1);
      setStep(questions.length);
    } catch (reason) {
      const field = reason instanceof ApiError ? reason.field : undefined;
      const index = questions.findIndex(
        (item) => field === "answers." + item.id,
      );
      if (index >= 0) {
        setDirection(-1);
        setStep(index);
        setError(
          reason instanceof Error ? reason.message : "Check this answer.",
        );
      } else {
        setFailed(true);
        setError(
          reason instanceof ApiError
            ? reason.message
            : "Couldn’t submit. Your answers are still here. Please retry.",
        );
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (
      e.nativeEvent.isComposing ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.repeat ||
      locked.current ||
      done
    )
      return;
    const target = e.target as HTMLElement;
    if (e.key === "Enter") {
      if (target.closest("button") || (e.shiftKey && q?.type === "long_text"))
        return;
      e.preventDefault();
      void next();
      return;
    }
    if (
      (e.key === "ArrowUp" || e.key === "ArrowDown") &&
      !target.matches("textarea,input[type=number],[role=combobox]")
    ) {
      e.preventDefault();
      if (e.key === "ArrowUp") go(step - 1);
      else if (!last) void next();
      return;
    }
    if (!q || target.matches("input,textarea")) return;
    const k = e.key.toLowerCase();
    if (q.type === "multiple_choice" && /^[a-z]$/.test(k))
      pick(q, k.charCodeAt(0) - 97, value, change);
    if (q.type === "yes_no" && (k === "y" || k === "n"))
      pick(q, k === "y" ? 0 : 1, value, change);
    if (q.type === "rating" && /^\d$/.test(k)) {
      const n = Number(k) || 10;
      if (n <= (q.rating_scale ?? 5)) change(n);
    }
  }
  const progress = done
    ? 100
    : (Math.max(0, step) * 100) / Math.max(1, questions.length);
  return (
    <div
      ref={root}
      role={submit ? "main" : "group"}
      aria-label={form.title}
      className={"player " + (submit ? "publicPlayer" : "")}
      onKeyDown={keyboard}
      style={
        {
          "--paper": theme.background,
          "--question": theme.text,
          "--answer": theme.accent,
          fontFamily: theme.font + ", system-ui,sans-serif",
        } as CSSProperties
      }
    >
      <div
        className="progressTrack"
        role="progressbar"
        aria-label="Form progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <div style={{ width: progress + "%" }} />
      </div>
      <div className="playerTop">
        <span>{form.title}</span>
        {q && (
          <span>
            {step + 1} / {questions.length}
          </span>
        )}
      </div>
      <div className="slides">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            className="slide"
            key={step}
            data-step={step}
            custom={direction}
            variants={{
              start: (d: number) => ({
                y: reduced ? 0 : d * 65 + "%",
                opacity: 0,
              }),
              show: { y: 0, opacity: 1 },
              end: (d: number) => ({
                y: reduced ? 0 : -d * 65 + "%",
                opacity: 0,
              }),
            }}
            initial="start"
            animate="show"
            exit="end"
            transition={{
              duration: reduced ? 0 : 0.32,
              ease: [0.22, 0.78, 0.25, 1],
            }}
          >
            {q ? (
              <section className="promptBody">
                <h1 id={"prompt-" + q.id}>
                  <span className="ordinal">
                    {step + 1}
                    <ArrowRight />
                  </span>
                  {q.title || "Untitled question"}
                  {q.required && (
                    <>
                      <span aria-hidden="true">&#8288;*</span>
                      <span className="sr-only"> (required)</span>
                    </>
                  )}
                </h1>
                <p id={"description-" + q.id}>{q.description}</p>
                <fieldset disabled={busy}>
                  <Controls
                    q={q}
                    value={value}
                    change={change}
                    invalid={!!error}
                  />
                </fieldset>
                <div id={"feedback-" + q.id} role="alert">
                  {error && (
                    <>
                      <AlertCircle />
                      {error}
                    </>
                  )}
                </div>
                <div className="actionLine">
                  <button className="proceed" disabled={busy} onClick={next}>
                    {busy ? (
                      <>
                        <LoaderCircle className="animate-spin" />
                        Submitting…
                      </>
                    ) : failed ? (
                      "Retry"
                    ) : last ? (
                      "Submit"
                    ) : (
                      <>
                        OK <Check />
                      </>
                    )}
                  </button>
                  <small>
                    press <b>Enter ↵</b>
                  </small>
                  {!q.required && value !== undefined && (
                    <button
                      className="clearAnswer"
                      onClick={() => {
                        clearTimeout(timer.current);
                        const rest = { ...answers };
                        delete rest[q.id];
                        setAnswers(rest);
                        setFailed(false);
                        setError("");
                      }}
                      disabled={busy}
                    >
                      Clear answer
                    </button>
                  )}
                </div>
              </section>
            ) : (
              <section className="bookend">
                {done && (
                  <div className="completeMark">
                    <Check />
                  </div>
                )}
                <h1 data-focus={done ? true : undefined} tabIndex={-1}>
                  {screen?.title || (done ? "Thank you!" : form.title)}
                </h1>
                <p>{screen?.description}</p>
                {!done && (
                  <button data-focus className="proceed" onClick={next}>
                    {screen?.button || "Start"} <ArrowRight />
                  </button>
                )}
                {done && !submit && (
                  <small>Preview complete. No response was saved.</small>
                )}
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="playerFoot">
        <Logo />
        {q && (
          <div className="navPair">
            <button
              aria-label="Previous question"
              disabled={busy || step === first}
              onClick={() => go(step - 1)}
            >
              <ArrowUp />
            </button>
            <button
              aria-label="Next question"
              disabled={busy || last}
              onClick={next}
            >
              <ArrowDown />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
