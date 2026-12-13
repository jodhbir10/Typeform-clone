import type { QuestionStats } from "../../lib/api/results";
import { kinds } from "../builder/questions";

function Stats({ q }: { q: QuestionStats }) {
  if (!q.count) return <p>No answers yet</p>;
  return (
    <>
      {q.average !== null && (
        <dl className="numericStats">
          <div>
            <dt>Average</dt>
            <dd>
              {q.average.toLocaleString(undefined, {
                maximumFractionDigits: 2,
              })}
              {q.scale !== null && <small> / {q.scale}</small>}
            </dd>
          </div>
          {q.minimum !== null && (
            <div>
              <dt>Minimum</dt>
              <dd>{q.minimum}</dd>
            </div>
          )}
          {q.maximum !== null && (
            <div>
              <dt>Maximum</dt>
              <dd>{q.maximum}</dd>
            </div>
          )}
        </dl>
      )}
      {q.multiple && (
        <p>
          Multiple selections allowed. Percentages can add up to more than 100%.
        </p>
      )}
      {q.distribution.map((bucket, index) => (
        <div key={index} className="breakdown">
          <div className="bar">
            <span>{bucket.label}</span>
            <span>
              {bucket.count} · <b>{bucket.percentage}%</b>
            </span>
          </div>
          <div aria-hidden="true">
            <div style={{ width: bucket.percentage + "%" }} />
          </div>
        </div>
      ))}
      {q.recent.length > 0 && (
        <>
          <h3>Recent answers</h3>
          <ul>
            {q.recent.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
export function Overview({ questions }: { questions: QuestionStats[] }) {
  return (
    <section className="summaryCards" aria-label="Question summaries">
      {questions.map((q, i) => {
        const kind = kinds[q.type];
        return (
          <article key={q.id + q.type}>
            <header>
              <i style={{ background: "var(--" + kind.color + ")" }}>
                <kind.icon />
                {i + 1}
              </i>
              <div>
                <h2>{q.title}</h2>
                <p>
                  {kind.name} · {q.count} {q.count === 1 ? "answer" : "answers"}
                </p>
              </div>
            </header>
            <Stats q={q} />
          </article>
        );
      })}
    </section>
  );
}
