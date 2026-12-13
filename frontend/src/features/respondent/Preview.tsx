import { Monitor, Smartphone, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Modal } from "../../components/ui";
import type { Definition } from "../../lib/api/publication";
import FormPlayer from "./FormPlayer";

export function Preview({
  form,
  close,
}: {
  form: Definition;
  close: () => void;
}) {
  const [phone, setPhone] = useState(false);
  const [run, setRun] = useState(0);
  return (
    <Modal title="Preview" close={close} styleName="previewDialog">
      <div className="previewBar">
        <div className="segments">
          <button
            aria-label="Desktop preview"
            aria-pressed={!phone}
            onClick={() => setPhone(false)}
          >
            <Monitor />
          </button>
          <button
            aria-label="Mobile preview"
            aria-pressed={phone}
            onClick={() => setPhone(true)}
          >
            <Smartphone />
          </button>
        </div>
        <button onClick={() => setRun(run + 1)}>
          <RotateCcw />
          Restart
        </button>
        <span>Responses aren’t saved</span>
      </div>
      <div className={phone ? "previewFrame compact" : "previewFrame"}>
        {form.questions.length ? (
          <FormPlayer form={form} key={run} />
        ) : (
          <p className="empty">Add a question to preview this form.</p>
        )}
      </div>
    </Modal>
  );
}
