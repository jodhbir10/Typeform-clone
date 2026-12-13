import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { Modal } from "../../components/ui";
import { results, type ResponsePage, type Value } from "../../lib/api/results";
import { kinds } from "../builder/questions";

export function display(value: Value | undefined) {
  if (value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return Array.isArray(value) ? value.join(", ") : String(value);
}
function date(utc: string) {
  return new Date(utc).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function ResponseDialog({
  id,
  responseId,
  close,
}: {
  id: string;
  responseId: string;
  close: () => void;
}) {
  const query = useQuery({
    queryKey: ["response", id, responseId],
    queryFn: () => results.detail(id, responseId),
    retry: false,
  });
  const detail = query.data;
  return (
    <Modal title="Individual response" close={close} styleName="responseDialog">
      {query.isError ? (
        <div className="sheet" role="alert">
          {query.error.message}
          <button onClick={() => query.refetch()}>Retry</button>
        </div>
      ) : !detail ? (
        <p role="status" className="sheet">
          Loading response…
        </p>
      ) : (
        <div className="sheet">
          <div>
            <h3>{detail.title}</h3>
            <p>
              {date(detail.response.submitted_at)} · Version{" "}
              {detail.response.version}
            </p>
          </div>
          <dl>
            {detail.questions.map((q, i) => {
              const answer = detail.response.answers[q.id];
              return (
                <div key={q.id}>
                  <dt>
                    {i + 1}. {q.title}
                  </dt>
                  <dd>
                    {answer === undefined ? (
                      <em>Not answered</em>
                    ) : Array.isArray(answer) ? (
                      <ul>
                        {answer.map((label, index) => (
                          <li key={index}>{label}</li>
                        ))}
                      </ul>
                    ) : (
                      display(answer)
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </Modal>
  );
}
export function Responses({
  id,
  data,
  setPage,
}: {
  id: string;
  data: ResponsePage;
  setPage: (value: number) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const pages = Math.ceil(data.total / data.page_size);
  return (
    <>
      <div
        className="resultScroll"
        tabIndex={0}
        role="region"
        aria-label="Scrollable responses"
      >
        <table aria-label="Form responses">
          <thead>
            <tr>
              <th scope="col">
                <span>
                  <Clock3 /> Submitted
                </span>
              </th>
              {data.columns.map((q, i) => {
                const kind = kinds[q.type];
                return (
                  <th key={q.id} scope="col">
                    <span>
                      <i style={{ background: "var(--" + kind.color + ")" }}>
                        <kind.icon />
                        {i + 1}
                      </i>
                      {q.title}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={item.id} onClick={() => setSelected(item.id)}>
                <th scope="row">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(item.id);
                    }}
                    aria-label={
                      "View response submitted " + date(item.submitted_at)
                    }
                  >
                    <span>
                      {date(item.submitted_at)}
                      <small>Version {item.version}</small>
                    </span>
                    <ChevronRight />
                  </button>
                </th>
                {data.columns.map((q) => {
                  const answer = display(item.answers[q.id]);
                  return (
                    <td key={q.id}>
                      <div title={answer}>{answer}</div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bar pagination">
        <span aria-live="polite">
          Page {data.page} of {pages}
        </span>
        <div>
          <button
            className="outlineBtn"
            disabled={data.page === 1}
            onClick={() => setPage(data.page - 1)}
          >
            <ChevronLeft />
            Previous
          </button>
          <button
            className="outlineBtn"
            disabled={data.page >= pages}
            onClick={() => setPage(data.page + 1)}
          >
            Next
            <ChevronRight />
          </button>
        </div>
      </div>
      {selected && (
        <ResponseDialog
          id={id}
          responseId={selected}
          close={() => setSelected(null)}
        />
      )}
    </>
  );
}
