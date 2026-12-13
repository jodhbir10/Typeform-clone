import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { forms } from "../../lib/api/forms";
import { ApiError } from "../../lib/api/client";
import type { Draft } from "../../types/form";

type Status = "Saved" | "Saving" | "Failed";
type Backup = { key: string; draft: Draft };

function findBackup(id: string): Backup | null {
  try {
    const key = Object.keys(localStorage).find((k) =>
      k.startsWith("formora:" + id + ":"),
    );
    return key ? { key, draft: JSON.parse(localStorage.getItem(key)!) } : null;
  } catch {
    return null;
  }
}

export function useAutosave(initial: Draft) {
  const cache = useQueryClient();
  const [draft, setDraft] = useState(initial);
  const [backup, setBackup] = useState(() => findBackup(initial.id));
  const [status, setStatus] = useState<Status>("Saved");
  const [error, setError] = useState("");
  const [storageFailed, setStorageFailed] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [key] = useState(
    () => "formora:" + initial.id + ":" + crypto.randomUUID(),
  );
  const latest = useRef(initial);
  const revision = useRef(initial.draft_revision);
  const dirty = useRef(false);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function persist() {
    try {
      if (dirty.current)
        localStorage.setItem(
          key,
          JSON.stringify({
            ...latest.current,
            draft_revision: revision.current,
          }),
        );
      else localStorage.removeItem(key);
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  }

  async function drain(): Promise<boolean> {
    try {
      while (dirty.current) {
        const sending = latest.current;
        if (!sending.title.trim())
          throw new Error("Enter a form name to save.");
        const saved = await forms.save({
          ...sending,
          draft_revision: revision.current,
        });
        revision.current = saved.draft_revision;
        // A newer keystroke replaces the draft object. Never overwrite it with this response.
        if (sending === latest.current) {
          dirty.current = false;
          latest.current = saved;
          setDraft(saved);
        }
        persist();
      }
      setStatus("Saved");
      setError("");
      void cache.invalidateQueries({ queryKey: ["workspace"] });
      return true;
    } catch (reason) {
      setStatus("Failed");
      setConflict(reason instanceof ApiError && reason.status === 409);
      setError(
        reason instanceof Error ? reason.message : "Could not save changes.",
      );
      return false;
    }
  }

  function flush() {
    clearTimeout(timer.current);
    if (running.current) return running.current;
    if (!dirty.current) return Promise.resolve(true);
    setStatus("Saving");
    running.current = drain().finally(() => {
      running.current = null;
    });
    return running.current;
  }

  function change(next: Draft) {
    latest.current = next;
    dirty.current = true;
    setDraft(next);
    persist();
    clearTimeout(timer.current);
    if (conflict) return;
    setStatus("Saving");
    setError("");
    timer.current = setTimeout(flush, 500);
  }

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clearTimeout(timer.current);
    };
  }, []);

  function recover(restore: boolean) {
    if (!backup) return;
    if (restore) change(backup.draft);
    if (!restore || localStorage.getItem(key))
      localStorage.removeItem(backup.key);
    setBackup(null);
  }

  return {
    draft,
    change,
    flush,
    savedRevision: () => revision.current,
    status,
    error,
    storageFailed,
    conflict,
    backup,
    recover,
  };
}
