import { useEffect, useState, type FormEvent } from "react";
import { PRIORITIES, type Objective, type ObjectiveInput, type Priority } from "../types";

interface CreateModalProps {
  open: boolean;
  mode: "root" | "child" | "parent";
  anchorObjective?: Objective;
  errorMessage?: string;
  onClose: () => void;
  onCreate: (payload: ObjectiveInput) => Promise<void>;
}

export default function CreateModal({
  open,
  mode,
  anchorObjective,
  errorMessage,
  onClose,
  onCreate
}: CreateModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [importance, setImportance] = useState<Priority>("medium");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle("");
      setDescription("");
      setPriority("medium");
      setImportance("medium");
      setSaving(false);
    }
  }, [open, anchorObjective?.id, mode]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      return;
    }

    setSaving(true);
    try {
      await onCreate({
        title,
        description,
        priority,
        importance,
        parentId: mode === "child" ? anchorObjective?.id : undefined
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 px-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border border-mac-border bg-white p-6 shadow-mac">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-mac-muted">
              Create objective
            </p>
            <h2 className="mt-2 text-xl font-semibold text-mac-text">
              {mode === "child" && anchorObjective
                ? `Add child to ${anchorObjective.title}`
                : mode === "parent" && anchorObjective
                  ? `Insert parent above ${anchorObjective.title}`
                  : "New root objective"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-2 text-sm text-mac-muted hover:bg-mac-bg"
          >
            Close
          </button>
        </div>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          {errorMessage ? (
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
              {errorMessage}
            </p>
          ) : null}
          <label className="block text-sm font-medium text-mac-text">
            Title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
              autoFocus
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-sm font-medium text-mac-text">
              Priority
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value as Priority)}
                className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
              >
                {PRIORITIES.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-mac-text">
              Importance
              <select
                value={importance}
                onChange={(event) =>
                  setImportance(event.target.value as Priority)
                }
                className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
              >
                {PRIORITIES.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm font-medium text-mac-text">
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
            />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-mac-border px-5 py-3 text-sm font-medium text-mac-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-full bg-mac-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
            >
              {saving ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
