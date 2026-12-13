"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Calendar, Inbox, RefreshCw, Search, ListFilter } from "lucide-react";
import { results } from "../../lib/api/results";
import { FormHeader } from "../../components/FormHeader";
import { Responses } from "./Responses";
import { Overview } from "./Overview";
import "./results.css";

export default function Results({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [overview, setOverview] = useState(false);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [days, setDays] = useState("");
  const [version, setVersion] = useState("");
  useEffect(() => {
    if (search === term) return;
    const timer = setTimeout(() => {
      setTerm(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, term]);
  const list = useQuery({
    queryKey: ["responses", id, page, term, days, version],
    queryFn: () => results.list(id, page, term, days, version),
    enabled: !overview,
    retry: false,
    placeholderData: keepPreviousData,
  });
  const summary = useQuery({
    queryKey: ["summary", id],
    queryFn: () => results.summary(id),
    enabled: overview,
    retry: false,
  });
  const active = overview ? summary : list;
  const data = active.data;
  const filtered = !!(term || days || version);
  const total = overview && !filtered ? summary.data?.total : list.data?.total;
  function reset() {
    setSearch("");
    setTerm("");
    setDays("");
    setVersion("");
    setPage(1);
  }
  return (
    <main className="results">
      <FormHeader
        id={id}
        current="Results"
        title={
          data?.title ?? list.data?.title ?? summary.data?.title ?? "Results"
        }
      />
      <section className="resultBody" aria-label="Results">
        <div className="resultTabs">
          <button aria-pressed={overview} onClick={() => setOverview(true)}>
            Response summary
          </button>
          <button aria-pressed={!overview} onClick={() => setOverview(false)}>
            Responses {total !== undefined && "[" + total + "]"}
          </button>
        </div>
        <div className="resultTools">
          {overview ? (
            <strong>{summary.data?.total ?? "…"} responses · All time</strong>
          ) : (
            <>
              <label>
                <Search />
                <input
                  type="search"
                  placeholder="Search responses"
                  title="Search text and email answers"
                  aria-label="Search responses"
                  maxLength={200}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <label>
                <Calendar />
                <select
                  aria-label="Response time"
                  value={days}
                  onChange={(e) => {
                    setDays(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All time</option>
                  <option value="1">Last 24 hours</option>
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                </select>
              </label>
              <label>
                <ListFilter />
                <select
                  aria-label="Filter by version"
                  value={version}
                  onChange={(e) => {
                    setVersion(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All versions</option>
                  {list.data?.versions.map((n) => (
                    <option value={n} key={n}>
                      Version {n}
                    </option>
                  ))}
                </select>
              </label>
              {filtered && <button onClick={reset}>Reset</button>}
            </>
          )}
          <button
            aria-label="Refresh results"
            title="Refresh results"
            className="outlineBtn"
            disabled={active.isFetching}
            onClick={() => active.refetch()}
          >
            <RefreshCw className={active.isFetching ? "animate-spin" : ""} />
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
            {!overview && filtered ? (
              <>
                <h2>No matching responses</h2>
                <button className="primary" onClick={reset}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <h2>No responses yet</h2>
                <p>Share your published form to start collecting answers.</p>
                <Link href={"/forms/" + id + "/share"}>Go to Share</Link>
              </>
            )}
          </div>
        ) : overview && summary.data ? (
          <Overview questions={summary.data.questions} />
        ) : (
          list.data && <Responses id={id} data={list.data} setPage={setPage} />
        )}
      </section>
    </main>
  );
}
