"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChartNoAxesColumn,
  Inbox,
  RefreshCw,
  Table2,
} from "lucide-react";
import { results } from "../../lib/api/results";
import { Responses } from "./Responses";
import { Overview } from "./Overview";
import "./results.css";

export default function Results({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [overview, setOverview] = useState(false);
  const list = useQuery({
    queryKey: ["responses", id, page],
    queryFn: () => results.list(id, page),
    enabled: !overview,
    retry: false,
  });
  const summary = useQuery({
    queryKey: ["summary", id],
    queryFn: () => results.summary(id),
    enabled: overview,
    retry: false,
  });
  const active = overview ? summary : list;
  const data = active.data;
  const base = "/forms/" + id;
  return (
    <main className="results">
      <header className="bar">
        <Link href="/">
          <ArrowLeft />
          Forms
        </Link>
        <nav aria-label="Form navigation">
          <Link href={base + "/create"}>Create</Link>
          <Link href={base + "/share"}>Share</Link>
          <strong aria-current="page">Results</strong>
        </nav>
        <span className="avatar" aria-label="Demo Creator">
          DC
        </span>
      </header>
      <div className="resultBody">
        <h1>
          {data?.title ?? list.data?.title ?? summary.data?.title ?? "Results"}
        </h1>
        <div className="bar resultTools">
          <div className="segments">
            <button aria-pressed={!overview} onClick={() => setOverview(false)}>
              <Table2 />
              Responses {data && <span>{data.total}</span>}
            </button>
            <button aria-pressed={overview} onClick={() => setOverview(true)}>
              <ChartNoAxesColumn />
              Summary
            </button>
          </div>
          <button
            aria-label="Refresh results"
            title="Refresh results"
            className="outlineBtn"
            disabled={active.isFetching}
            onClick={() => active.refetch()}
          >
            <RefreshCw className={active.isFetching ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
        {active.isError ? (
          <div className="empty" role="alert">
            {active.error.message}
            <button className="primary" onClick={() => active.refetch()}>
              Retry
            </button>
          </div>
        ) : !data ? (
          <div
            className="skeleton animate-pulse"
            role="status"
            aria-label="Loading results"
          />
        ) : !data.total ? (
          <div className="resultEmpty">
            <Inbox />
            <h2>No responses yet</h2>
            <p>Share your published form to start collecting answers.</p>
            <Link href={base + "/share"}>Go to Share</Link>
          </div>
        ) : overview && summary.data ? (
          <Overview questions={summary.data.questions} />
        ) : (
          list.data && <Responses id={id} data={list.data} setPage={setPage} />
        )}
      </div>
    </main>
  );
}
