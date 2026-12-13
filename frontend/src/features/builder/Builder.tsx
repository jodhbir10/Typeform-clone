"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  PanelsTopLeft,
  ChevronRight,
  Plus,
  Palette,
  Smartphone,
  Monitor,
  Lightbulb,
  Flag,
  Layers,
  Settings2,
  List,
  Check,
  LoaderCircle,
} from "lucide-react";
import { Preview } from "../respondent/Preview";
import { publication } from "../../lib/api/publication";
import { Play } from "lucide-react";
import { forms } from "../../lib/api/forms";
import type { Draft, Kind, Question } from "../../types/form";
import { Menu, Modal } from "../../components/ui";
import { useAutosave } from "./useAutosave";
import { newQuestion, kinds, duplicate } from "./questions";
import { Picker, Design, Settings, TypeIcon } from "./Panels";
import { QuestionCanvas, ScreenCanvas } from "./Canvas";
import { Sortable } from "./Sortable";
import { resolveTheme } from "../../styles/theme";
import "./builder.css";

export default function Builder({ id }: { id: string }) {
  const result = useQuery({
    queryKey: ["draft", id],
    queryFn: () => forms.get(id),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (result.isPending)
    return (
      <main className="skeleton animate-pulse" aria-label="Loading draft" />
    );
  if (result.isError)
    return (
      <main className="empty">
        <p role="alert">{result.error.message}</p>
        <button onClick={() => result.refetch()}>Retry</button>
        <Link href="/">Forms</Link>
      </main>
    );
  return <Editor initial={result.data} />;
}
function download(draft: Draft) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" }),
  );
  link.download = "typeform-draft.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function Editor({ initial }: { initial: Draft }) {
  const save = useAutosave(initial);
  const { draft } = save;
  const [preview, setPreview] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");
  async function navigate(destination: "share" | "results" | "publish") {
    if (publishing) return;
    setPublishError("");
    setPublishing(true);
    try {
      if (!(await save.flush())) return;
      if (destination === "publish")
        await publication.change(draft.id, save.savedRevision(), true);
      const view = destination === "results" ? "results" : "share";
      window.location.assign("/forms/" + draft.id + "/" + view);
    } catch (reason) {
      setPublishError(
        reason instanceof Error
          ? reason.message
          : "Unable to publish. Please retry.",
      );
    } finally {
      setPublishing(false);
    }
  }
  const [active, setActive] = useState(initial.questions[0]?.id ?? "");
  const [modal, setModal] = useState<"picker" | "design" | null>(
    initial.questions.length ? null : "picker",
  );
  const [deleting, setDeleting] = useState<Question | null>(null);
  const [deferred, setDeferred] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [panel, setPanel] = useState<"pages" | "answer" | "canvas">("canvas");
  const index = draft.questions.findIndex((q) => q.id === active);
  const q = draft.questions[index];
  const welcome = active === "welcome";
  const screen = welcome
    ? draft.welcome_screen
    : active === "ending"
      ? draft.thank_you_screen
      : null;
  const theme = resolveTheme(draft.theme);
  function change(fields: Partial<Draft>) {
    setPublishError("");
    save.change({ ...draft, ...fields });
  }
  function update(fields: Partial<Question>) {
    change({
      questions: draft.questions.map((item) =>
        item.id === active ? { ...item, ...fields } : item,
      ),
    });
  }
  function select(id: string) {
    setActive(id);
    setPanel("canvas");
    setModal(null);
  }
  function add(type: Kind) {
    const item = newQuestion(type);
    change({ questions: [...draft.questions, item] });
    select(item.id);
  }
  function copy(item: Question, i: number) {
    const questions = [...draft.questions];
    const next = duplicate(item);
    questions.splice(i + 1, 0, next);
    change({ questions });
    select(next.id);
  }
  function remove(item: Question) {
    const questions = draft.questions.filter((x) => x.id !== item.id);
    change({ questions });
    if (active === item.id)
      select(questions[Math.min(questions.length - 1, index)]?.id ?? "");
    setDeleting(null);
  }
  function start() {
    if (!draft.welcome_screen)
      change({ welcome_screen: { title: "Welcome", button: "Start" } });
    select("welcome");
  }
  const picker = () => setModal("picker");
  const ending = () => select("ending");
  const close = () => setModal(null);
  const pages = (
    <>
      <section className="pages card">
        <h2>Pages</h2>
        <div className="pageList">
          <Sortable
            items={draft.questions}
            move={(questions) => change({ questions })}
            label="question"
          >
            {(item, i) => (
              <div className="questionRow" data-active={item.id === active}>
                <button
                  className="selectQuestion"
                  aria-current={item.id === active ? "step" : undefined}
                  title={item.title || kinds[item.type].name}
                  onClick={() => select(item.id)}
                >
                  <TypeIcon type={item.type} number={i + 1} />
                  <span>{item.title || kinds[item.type].name}</span>
                </button>
                <Menu
                  label={"Actions for question " + (i + 1)}
                  actions={{
                    Duplicate: () => copy(item, i),
                    Delete: () => setDeleting(item),
                  }}
                />
              </div>
            )}
          </Sortable>
          <button className="w-full" onClick={picker}>
            <Plus />
            Add content
          </button>
        </div>
        <button className="welcome" onClick={start} aria-pressed={welcome}>
          <Lightbulb />
          {draft.welcome_screen ? "Welcome Screen" : "Add Welcome Screen"}
          {!draft.welcome_screen && <Plus />}
        </button>
      </section>
      <section className="card endings">
        <h2>Endings</h2>
        <button onClick={ending} aria-pressed={active === "ending"}>
          <Flag />
          Thank-you screen
        </button>
      </section>
    </>
  );
  const settings = (
    <section className="card controls">
      {q ? (
        <Settings key={q.id} q={q} update={update} />
      ) : screen ? (
        <>
          <h2>{welcome ? "Welcome Screen" : "Thank-you screen"}</h2>
          <p>Edit the title and description directly on the canvas.</p>
          {welcome && (
            <button
              className="outlineBtn danger"
              onClick={() => {
                change({ welcome_screen: null });
                select(draft.questions[0]?.id ?? "");
              }}
            >
              Remove welcome screen
            </button>
          )}
        </>
      ) : (
        <>
          <h2>Answer</h2>
          <p>Select a question to edit its settings.</p>
        </>
      )}
    </section>
  );
  return (
    <main className="builder">
      <h1 className="sr-only">Edit {draft.title}</h1>
      <header className="bar editorHeader">
        <div className="crumbs">
          <button
            onClick={async () => {
              if (await save.flush()) window.location.assign("/");
            }}
          >
            <PanelsTopLeft />
            Forms
          </button>
          <ChevronRight />
          <input
            aria-label="Form title"
            value={draft.title}
            onChange={(e) => change({ title: e.target.value })}
          />
        </div>
        <nav className="creatorNav" aria-label="Form navigation">
          <span aria-current="page">Create</span>
          <button onClick={() => navigate("share")}>Share</button>
          <button onClick={() => navigate("results")}>Results</button>
        </nav>
        <div className="saveState">
          <span role="status">
            {save.status === "Saved" ? (
              <Check />
            ) : save.status === "Saving" ? (
              <LoaderCircle className="animate-spin" />
            ) : null}
            {save.status}
          </span>
          <button
            className="outlineBtn"
            aria-label="Preview"
            onClick={() => setPreview(true)}
          >
            <Play />
            <span>Preview</span>
          </button>
          <button
            className="primary"
            disabled={publishing}
            onClick={() => navigate("publish")}
          >
            Publish
          </button>
        </div>
      </header>
      {preview && <Preview form={draft} close={() => setPreview(false)} />}
      {publishing && (
        <div className="publishing" role="status">
          Saving changes…
        </div>
      )}
      {publishError && (
        <div role="alert" className="bar warning">
          {publishError}
          <button onClick={() => setPublishError("")}>Dismiss</button>
        </div>
      )}
      {save.backup && deferred && (
        <button className="outlineBtn" onClick={() => setDeferred(false)}>
          Review unsaved copy
        </button>
      )}
      {save.storageFailed && (
        <p role="alert">
          Browser backup unavailable. Stay here until the server confirms your
          save.
        </p>
      )}
      {save.error && (
        <div role="alert" className="bar warning">
          {save.error}
          {save.conflict ? (
            <>
              <button onClick={() => download(draft)}>Download my edits</button>
              <button onClick={() => location.reload()}>Review recovery</button>
            </>
          ) : (
            <button onClick={() => save.flush()}>Retry</button>
          )}
        </div>
      )}
      <div className="editorGrid">
        <aside className="leftPane" aria-label="Form content">
          <div className="card mode">
            <Layers />
            One question at a time
          </div>
          {pages}
        </aside>
        <section className="center">
          <div className="card toolbar">
            <button
              aria-label="Open pages"
              className="icon narrow"
              onClick={() => setPanel("pages")}
            >
              <List />
            </button>
            <button className="primary" onClick={picker}>
              <Plus />
              Add content
            </button>
            <button onClick={() => setModal("design")}>
              <Palette />
              Design
            </button>
            <button
              className="icon"
              aria-label={mobile ? "Desktop canvas" : "Mobile canvas"}
              title={mobile ? "Desktop canvas" : "Mobile canvas"}
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <Monitor /> : <Smartphone />}
            </button>
            <button
              aria-label="Open settings"
              className="icon narrow"
              onClick={() => setPanel("answer")}
            >
              <Settings2 />
            </button>
          </div>
          <div className="stage">
            <div
              className={"paper " + (mobile ? "phone" : "")}
              style={
                {
                  background: theme.background,
                  color: theme.text,
                  fontFamily: theme.font + ", sans-serif",
                  "--accent": theme.accent,
                  "--paper": theme.background,
                } as React.CSSProperties
              }
            >
              {q ? (
                <QuestionCanvas
                  key={q.id}
                  q={q}
                  index={index}
                  update={update}
                />
              ) : screen ? (
                <ScreenCanvas
                  screen={screen}
                  welcome={welcome}
                  update={(next) =>
                    change(
                      welcome
                        ? { welcome_screen: next }
                        : { thank_you_screen: next },
                    )
                  }
                />
              ) : (
                <button className="primary" onClick={picker}>
                  <Plus />
                  Add your first question
                </button>
              )}
            </div>
          </div>
        </section>
        <aside className="rightPane" aria-label="Question settings">
          <section className="card">
            <h2>Question</h2>
            <div className="questionKind">
              {q ? (
                <>
                  <TypeIcon type={q.type} />
                  {kinds[q.type].name}
                </>
              ) : screen ? (
                "Screen"
              ) : (
                "No selection"
              )}
            </div>
          </section>
          {settings}
        </aside>
      </div>
      {panel !== "canvas" && (
        <Modal
          title={panel === "answer" ? "Settings" : "Form content"}
          close={() => setPanel("canvas")}
        >
          <div className="miniPanel">
            {panel === "answer" ? settings : pages}
          </div>
        </Modal>
      )}
      {modal === "picker" && (
        <Picker close={close} add={add} welcome={start} ending={ending} />
      )}
      {modal === "design" && (
        <Design
          theme={draft.theme}
          update={(theme) => change({ theme })}
          close={close}
        />
      )}
      {deleting && (
        <Modal title="Delete question" close={() => setDeleting(null)}>
          <div className="sheet">
            Remove “{deleting.title || kinds[deleting.type].name}” from the
            draft?
            <footer>
              <button onClick={() => setDeleting(null)}>Cancel</button>
              <button className="destructive" onClick={() => remove(deleting)}>
                Delete
              </button>
            </footer>
          </div>
        </Modal>
      )}
      {save.backup && !deferred && (
        <Modal title="Recover unsaved edits" close={() => setDeferred(true)}>
          <div className="sheet">
            <p>
              A local copy of “{save.backup.draft.title}” contains{" "}
              {save.backup.draft.questions.length} questions. Restoring it
              replaces the current server draft when saved.
            </p>
            {save.backup.draft.draft_revision !== initial.draft_revision && (
              <strong>
                The server revision has changed. Check both versions before
                replacing it.
              </strong>
            )}
            <button
              className="outlineBtn"
              onClick={() => download(save.backup!.draft)}
            >
              Download local copy
            </button>
            <button className="outlineBtn" onClick={() => download(initial)}>
              Download server copy
            </button>
            <footer>
              <button onClick={() => save.recover(false)}>
                Keep server copy
              </button>
              <button
                className="primary"
                onClick={() => {
                  select(save.backup!.draft.questions[0]?.id ?? "");
                  save.recover(true);
                }}
              >
                Restore local copy
              </button>
            </footer>
          </div>
        </Modal>
      )}
    </main>
  );
}
