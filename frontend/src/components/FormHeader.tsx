import { PanelsTopLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import "./formHeader.css";

export function FormHeader({
  id,
  title,
  current,
}: {
  id: string;
  title: string;
  current: "Share" | "Results";
}) {
  const base = "/forms/" + id;
  return (
    <header className="formHeader">
      <div>
        <Link href="/">
          <PanelsTopLeft /> Forms
        </Link>
        <ChevronRight />
        <h1 title={title}>{title}</h1>
      </div>
      <nav aria-label="Form navigation">
        <Link href={base + "/create"}>Create</Link>
        {current === "Share" ? (
          <strong aria-current="page">Share</strong>
        ) : (
          <Link href={base + "/share"}>Share</Link>
        )}
        {current === "Results" ? (
          <strong aria-current="page">Results</strong>
        ) : (
          <Link href={base + "/results"}>Results</Link>
        )}
      </nav>
      <span className="avatar" aria-label="Demo Creator">
        DC
      </span>
    </header>
  );
}
