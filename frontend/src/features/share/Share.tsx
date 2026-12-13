"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Link2,
  Check,
  Globe,
  LockKeyhole,
} from "lucide-react";
import { publication } from "../../lib/api/publication";
import { forms } from "../../lib/api/forms";
import { Modal } from "../../components/ui";
import "./share.css";

export default function Share({ id }: { id: string }) {
  const cache = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const query = useQuery({
    queryKey: ["publication", id],
    queryFn: () => publication.status(id),
    retry: false,
    gcTime: 0,
  });
  const form = useQuery({
    queryKey: ["shareTitle", id],
    queryFn: () => forms.get(id),
    retry: false,
  });
  const change = useMutation({
    mutationFn: (live: boolean) =>
      publication.change(id, query.data!.draft_revision, live),
    onSuccess: (data) => {
      setConfirm(false);
      setCopied(false);
      setManual(false);
      cache.setQueryData(["publication", id], data);
      void cache.invalidateQueries({ queryKey: ["workspace"] });
    },
    onError: () => {
      setConfirm(false);
      void query.refetch();
    },
  });
  const data = query.data;
  if (!data)
    return (
      <main className="empty">
        {query.isError ? (
          <>
            <p role="alert">{query.error.message}</p>
            <button onClick={() => query.refetch()}>Retry</button>
          </>
        ) : (
          "Loading publication…"
        )}
      </main>
    );
  const url = data.slug ? window.location.origin + "/to/" + data.slug : "";
  const live = data.is_published;
  const pending =
    data.latest && data.draft_revision !== data.latest.draft_revision;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setManual(false);
    } catch {
      input.current?.select();
      setManual(true);
    }
  }
  const create = "/forms/" + id + "/create";
  return (
    <main className="sharing">
      <header className="bar">
        <Link href={create}>
          <ArrowLeft />
          Create
        </Link>
        <strong>Share</strong>
        <Link href={"/forms/" + id + "/results"}>Results</Link>
        <Link href="/">Forms</Link>
      </header>
      <section>
        <div className="shareIntro">
          <span className="tile">
            <Link2 />
          </span>
          <h1>{form.data?.title ?? "Share form"}</h1>
        </div>
        <div className="shareCard">
          <h2>
            {live ? <Globe /> : <LockKeyhole />}
            {live
              ? "Your form is live"
              : url
                ? "This form is closed"
                : "Ready to share?"}
          </h2>
          <p>
            {live
              ? "Anyone with the link can fill out the published form."
              : url
                ? "Reopening publishes the current draft at the same address."
                : "Publish your draft to create a public link."}
          </p>
          {url && (
            <>
              <div className="linkLine">
                <input
                  readOnly
                  aria-label="Public link"
                  ref={input}
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
                <button className="primary" onClick={copy}>
                  {copied ? <Check /> : <Copy />}
                  {copied ? "Copied" : "Copy link"}
                </button>
              </div>
              {manual && (
                <p role="status">
                  The link is selected. Copy it with Ctrl+C or ⌘C.
                </p>
              )}
              <a
                className="external"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open public link <ExternalLink />
              </a>
            </>
          )}
        </div>
        {data.latest && (
          <div className="shareVersion">
            Version {data.latest.version_number} · Published{" "}
            {new Date(data.latest.published_at).toLocaleString()}
            {pending && <p>You have unpublished changes.</p>}
          </div>
        )}
        <footer>
          {live && (
            <button
              className="outlineBtn danger"
              onClick={() => setConfirm(true)}
              disabled={change.isPending}
            >
              Unpublish
            </button>
          )}
          {(!live || pending) && (
            <button
              className="primary"
              disabled={change.isPending}
              onClick={() => change.mutate(true)}
            >
              {change.isPending
                ? "Updating…"
                : live
                  ? "Publish changes"
                  : url
                    ? "Republish"
                    : "Publish"}
            </button>
          )}
        </footer>
        {change.error && <p role="alert">{change.error.message}</p>}
      </section>
      {confirm && (
        <Modal title="Unpublish form?" close={() => setConfirm(false)}>
          <div className="sheet">
            The link will close immediately, including for people already
            answering. Existing responses will stay saved.
            <footer>
              <button onClick={() => setConfirm(false)}>Cancel</button>
              <button
                className="destructive"
                disabled={change.isPending}
                onClick={() => change.mutate(false)}
              >
                Close form
              </button>
            </footer>
          </div>
        </Modal>
      )}
    </main>
  );
}
