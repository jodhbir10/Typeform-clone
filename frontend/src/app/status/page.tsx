"use client";
import { Logo } from "../../components/ui";

import { useQuery } from "@tanstack/react-query";
import { checkHealth } from "../../lib/api/client";

export default function Home() {
  const health = useQuery({ queryKey: ["health"], queryFn: checkHealth, retry: false });
  const status = health.isSuccess && health.data ? "API and database connected" : "Connection unavailable";

  return (
    <main className="grid min-h-dvh place-content-center gap-4 bg-stone-50 text-stone-900">
      <h1 className="text-4xl font-semibold tracking-tight"><Logo /></h1>
      <p role="status">{health.isFetching ? "Checking connection…" : status}</p>
      <button
        className="rounded-lg bg-stone-900 px-4 py-2 text-white disabled:opacity-50"
        disabled={health.isFetching}
        onClick={() => health.refetch()}
      >
        Check again
      </button>
    </main>
  );
}
