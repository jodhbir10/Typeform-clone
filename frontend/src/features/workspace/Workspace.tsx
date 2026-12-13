"use client";
import { useState, useEffect } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Search,
  Folder,
  LayoutGrid,
  List,
  PanelsTopLeft,
  CalendarDays,
  FileText,
  ArrowUpRight,
  MessageSquareText,
  ChevronDown,
  Layers,
  FilePenLine,
} from "lucide-react";
import { forms } from "../../lib/api/forms";
import { Logo, Menu, Modal, Toast } from "../../components/ui";
import type { Summary } from "../../types/form";
import "./workspace.css";

type Action =
  | { type: "Create" }
  | { type: "Rename" | "Delete" | "Duplicate"; form: Summary };

export default function Workspace() {
  const router = useRouter();
  const cache = useQueryClient();
  const [grid, setGrid] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("updated_at");
  const [dialog, setDialog] = useState<Action | null>(null);
  const [title, setTitle] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setTerm(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);
  const result = useQuery({
    queryKey: ["workspace", term, page, sort],
    queryFn: () => forms.list(term, page, sort),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const data = result.data;
  const changes = useMutation({
    mutationFn: async (action: Action) => {
      switch (action.type) {
        case "Create":
          return forms.create(title.trim());
        case "Rename":
          return forms.rename(action.form, title.trim());
        case "Duplicate":
          return forms.duplicate(action.form);
        case "Delete":
          return forms.remove(action.form);
      }
    },
    onSuccess: (saved, action) => {
      setDialog(null);
      if (action.type === "Create" && saved) {
        router.push("/forms/" + saved.id + "/create");
        return;
      }
      if (action.type === "Delete" && data?.items.length === 1 && page > 1)
        setPage(page - 1);
      if (action.type === "Duplicate") {
        setPage(1);
        setSort("updated_at");
      }
      setNotice(
        action.type === "Rename"
          ? "Form renamed"
          : action.type === "Delete"
            ? "Form deleted"
            : "Form duplicated",
      );
    },
    onSettled: () => cache.invalidateQueries({ queryKey: ["workspace"] }),
  });
  function open(action: Action) {
    changes.reset();
    setTitle(action.type === "Rename" ? action.form.title : "");
    setDialog(action);
  }
  const create = (
    <button className="primary" onClick={() => open({ type: "Create" })}>
      <Plus />
      Create form
    </button>
  );
  const count = data?.total ?? 0;
  return (
    <main className="workspace">
      <header className="bar mast">
        <Logo />
        <span className="avatar" title="Demo Creator">
          DC
        </span>
      </header>
      <section className="hub">
        <div className="tabs">
          <span>
            <PanelsTopLeft />
            Forms
          </span>
        </div>
        <aside className="rail">
          <div>{create}</div>
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="Search forms"
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="folders">
            <h2>
              <Folder />
              Workspaces
            </h2>
            <div className="bar">
              Private <ChevronDown />
            </div>
            <button
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="bar"
            >
              My workspace{!term && data && <span>{count}</span>}
            </button>
          </div>
          <Link href="/status" className="health">
            Connection status <ArrowUpRight />
          </Link>
        </aside>
        <section className="library">
          <header className="bar heading">
            <h1>My workspace</h1>
            <div className="flex gap-3 flex-wrap">
              <label className="sort">
                <CalendarDays />
                <select
                  aria-label="Sort forms"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="updated_at">Last updated</option>
                  <option value="title">Title</option>
                  <option value="response_count">Responses</option>
                </select>
              </label>
              <div className="segments">
                <button aria-pressed={!grid} onClick={() => setGrid(false)}>
                  <List />
                  List
                </button>
                <button aria-pressed={grid} onClick={() => setGrid(true)}>
                  <LayoutGrid />
                  Grid
                </button>
              </div>
            </div>
          </header>
          {result.isPending ? (
            <div
              className="skeleton animate-pulse"
              role="status"
              aria-label="Loading forms"
            />
          ) : result.isError ? (
            <div className="empty" role="alert">
              Couldn’t load forms. Check that the API is running.
              <button className="primary" onClick={() => result.refetch()}>
                Retry
              </button>
            </div>
          ) : (
            data && (
              <>
                {count > 0 ? (
                  <>
                    <div className="stats" aria-busy={result.isFetching}>
                      <div>
                        <div className="tile lilac">
                          <Layers />
                        </div>
                        <div>
                          <span>
                            {result.isPlaceholderData
                              ? "Updating forms…"
                              : term
                                ? "Matching forms"
                                : "Total forms"}
                          </span>
                          <strong>{count}</strong>
                        </div>
                      </div>
                      <div>
                        <div className="tile mint">
                          <MessageSquareText />
                        </div>
                        <div>
                          <span>
                            Responses
                            {count > 12
                              ? " on this page"
                              : term
                                ? " in matches"
                                : ""}
                          </span>
                          <strong>
                            {data.items.reduce(
                              (sum, f) => sum + f.response_count,
                              0,
                            )}
                          </strong>
                        </div>
                      </div>
                    </div>
                    <div className={grid ? "cards" : "rows"}>
                      {!grid && (
                        <div className="row headings">
                          <span>Form name</span>
                          <span>Status</span>
                          <span>Responses</span>
                          <span>Updated</span>
                        </div>
                      )}
                      {data.items.map((form, i) => (
                        <article className="row" key={form.id}>
                          <Link href={"/forms/" + form.id + "/create"}>
                            <span
                              className={
                                "tile " + ["lilac", "mint", "sand"][i % 3]
                              }
                            >
                              {form.is_published ? (
                                <FileText />
                              ) : (
                                <FilePenLine />
                              )}
                            </span>
                            <b>{form.title}</b>
                          </Link>
                          <span>
                            <span
                              className={
                                form.is_published ? "badge live" : "badge"
                              }
                            >
                              {form.is_published ? "Published" : "Draft"}
                            </span>
                          </span>
                          <span>
                            <Link
                              className="resultCount"
                              aria-label={
                                form.response_count +
                                " responses · Results for " +
                                form.title
                              }
                              href={"/forms/" + form.id + "/results"}
                            >
                              {form.response_count}
                              {grid && " responses"}
                            </Link>
                          </span>
                          <time
                            dateTime={form.updated_at}
                            title={new Date(form.updated_at).toLocaleString()}
                          >
                            {new Date(form.updated_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )}
                          </time>
                          <Menu
                            label={"Actions for " + form.title}
                            actions={{
                              Results: () =>
                                router.push("/forms/" + form.id + "/results"),
                              Rename: () => open({ type: "Rename", form }),
                              Duplicate: () =>
                                changes.mutate({ type: "Duplicate", form }),
                              Delete: () => open({ type: "Delete", form }),
                            }}
                          />
                        </article>
                      ))}
                    </div>
                    {count > 12 && (
                      <div className="bar my-5">
                        <button
                          disabled={page === 1}
                          onClick={() => setPage(page - 1)}
                        >
                          Previous
                        </button>
                        Page {page} of {Math.ceil(count / 12)}
                        <button
                          disabled={page * 12 >= count}
                          onClick={() => setPage(page + 1)}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="empty">
                    <FileText />
                    {term ? (
                      <>
                        <h2>No matching forms</h2>
                        <button
                          className="outlineBtn"
                          onClick={() => setSearch("")}
                        >
                          Clear search
                        </button>
                      </>
                    ) : (
                      <>
                        <h2>Create your first form</h2>
                        {create}
                      </>
                    )}
                  </div>
                )}
              </>
            )
          )}
          {!dialog && changes.error && (
            <p role="alert">{changes.error.message}</p>
          )}
        </section>
      </section>
      {dialog && (
        <Modal
          title={dialog.type + " form"}
          close={() => {
            if (!changes.isPending) setDialog(null);
          }}
        >
          <form
            className="sheet"
            onSubmit={(e) => {
              e.preventDefault();
              changes.mutate(dialog);
            }}
          >
            {dialog.type === "Delete" ? (
              <p>
                Delete “{dialog.form.title}”? It will disappear from your
                workspace and its link will close.
              </p>
            ) : (
              <label>
                Form name
                <input
                  data-focus
                  required
                  className="field"
                  placeholder="New form"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
            )}
            {changes.error && <p role="alert">{changes.error.message}</p>}
            <footer>
              <button
                type="button"
                disabled={changes.isPending}
                onClick={() => setDialog(null)}
              >
                Cancel
              </button>
              <button
                className={dialog.type === "Delete" ? "destructive" : "primary"}
                disabled={
                  changes.isPending ||
                  (dialog.type !== "Delete" && !title.trim())
                }
              >
                {dialog.type} form
              </button>
            </footer>
          </form>
        </Modal>
      )}
      {notice && <Toast message={notice} clear={() => setNotice("")} />}
    </main>
  );
}
