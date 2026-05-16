import { useEffect, useMemo, useRef, useState } from "react";
import { PRIORITIES, type Objective, type ObjectiveUpdate } from "../types";

interface DetailPanelProps {
  objective?: Objective;
  objectives: Objective[];
  children: Objective[];
  onNavigate: (id: string) => void;
  onCreateChild: (parentId: string) => void;
  onAddExistingChild: (childId: string) => Promise<void>;
  onUnlinkChild: (childId: string) => Promise<void>;
  onSave: (id: string, payload: ObjectiveUpdate) => Promise<void>;
}

type TabKey = "attributes" | "children";

const TAB_LABELS: Record<TabKey, string> = {
  attributes: "Attributes",
  children: "How to Achieve"
};

export default function DetailPanel({
  objective,
  objectives,
  children,
  onNavigate,
  onCreateChild,
  onAddExistingChild,
  onUnlinkChild,
  onSave
}: DetailPanelProps) {
  const [tab, setTab] = useState<TabKey>("attributes");
  const [draft, setDraft] = useState<ObjectiveUpdate>({
    title: "",
    description: "",
    priority: "medium",
    importance: "medium"
  });
  const [saving, setSaving] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkChildId, setLinkChildId] = useState("");
  const [linking, setLinking] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (objective) {
      setDraft({
        title: objective.title,
        description: objective.description,
        priority: objective.priority,
        importance: objective.importance
      });
      window.requestAnimationFrame(() => {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      });
    }
  }, [
    objective?.id,
    objective?.title,
    objective?.description,
    objective?.priority,
    objective?.importance
  ]);

  useEffect(() => {
    if (!linkDialogOpen || !objective) {
      return;
    }

    const firstCandidate = objectives.find(
      (candidate) =>
        candidate.id !== objective.id && candidate.parentId !== objective.id
    );
    setLinkChildId(firstCandidate?.id ?? "");
  }, [linkDialogOpen, objective, objectives]);

  const dirty = useMemo(() => {
    if (!objective) {
      return false;
    }
    return (
      draft.title !== objective.title ||
      draft.description !== objective.description ||
      draft.priority !== objective.priority ||
      draft.importance !== objective.importance
    );
  }, [draft, objective]);

  if (!objective) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-[11px] text-mac-muted">
        Create a root objective or select an existing item from the tree.
      </div>
    );
  }

  async function handleSave() {
    if (!objective) {
      return;
    }
    setSaving(true);
    try {
      await onSave(objective.id, draft);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddExistingChild() {
    if (!linkChildId) {
      return;
    }

    setLinking(true);
    try {
      await onAddExistingChild(linkChildId);
      setLinkDialogOpen(false);
    } finally {
      setLinking(false);
    }
  }

  const linkCandidates = objective
    ? objectives
        .filter(
          (candidate) =>
            candidate.id !== objective.id &&
            candidate.parentId !== objective.id
        )
    : [];

  return (
    <section className="min-h-0 flex-1 overflow-y-auto p-5">
      <div className="inline-flex rounded-full border border-mac-border bg-mac-bg p-1">
        {(["attributes", "children"] as TabKey[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-full px-4 py-1.5 text-[11px] font-medium capitalize ${
              tab === value ? "bg-white text-mac-text shadow-sm" : "text-mac-muted"
            }`}
          >
            {TAB_LABELS[value]}
          </button>
        ))}
      </div>

      {tab === "attributes" ? (
        <div className="mt-5 max-w-2xl space-y-4">
          <label className="block text-[11px] font-medium text-mac-text">
            Title
            <input
              ref={titleInputRef}
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              className="mt-1.5 w-full rounded-2xl border border-mac-border bg-white px-3.5 py-2 text-[11px] outline-none focus:border-mac-blue"
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-[11px] font-medium text-mac-text">
              Priority
              <select
                value={draft.priority}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    priority: event.target.value as Objective["priority"]
                  }))
                }
                className="mt-1.5 w-full rounded-2xl border border-mac-border bg-white px-3.5 py-2 text-[11px] outline-none focus:border-mac-blue"
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-medium text-mac-text">
              Importance
              <select
                value={draft.importance}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    importance: event.target.value as Objective["importance"]
                  }))
                }
                className="mt-1.5 w-full rounded-2xl border border-mac-border bg-white px-3.5 py-2 text-[11px] outline-none focus:border-mac-blue"
              >
                {PRIORITIES.map((importance) => (
                  <option key={importance} value={importance}>
                    {importance}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-[11px] font-medium text-mac-text">
            Description
            <textarea
              value={draft.description}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  description: event.target.value
                }))
              }
              rows={10}
              className="mt-1.5 min-h-[220px] w-full resize-y rounded-2xl border border-mac-border bg-white px-3.5 py-2 text-[11px] leading-5 outline-none focus:border-mac-blue"
            />
          </label>
          {dirty ? (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !draft.title.trim()}
              className="rounded-full bg-mac-blue px-5 py-2 text-[11px] font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="mt-5 max-w-2xl space-y-2">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] text-mac-muted">
              {children.length} child{children.length === 1 ? "" : "ren"}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLinkDialogOpen(true)}
                className="rounded-full border border-mac-border px-4 py-2 text-[11px] font-semibold text-mac-text hover:bg-mac-bg"
              >
                Add Child
              </button>
              <button
                type="button"
                onClick={() => onCreateChild(objective.id)}
                className="rounded-full bg-mac-blue px-4 py-2 text-[11px] font-semibold text-white hover:bg-blue-600"
              >
                Create Child
              </button>
            </div>
          </div>
          {children.length === 0 ? (
            <p className="text-[11px] text-mac-muted">This objective has no direct children.</p>
          ) : (
            children.map((child) => (
              <div
                key={child.id}
                className="flex w-full items-center gap-3 rounded-2xl border border-mac-border px-3.5 py-3 hover:border-mac-blue"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(child.id)}
                  className="min-w-0 flex-1 truncate text-left font-medium text-mac-text"
                >
                  {child.title}
                </button>
                <span className="text-[10px] uppercase tracking-[0.2em] text-mac-muted">
                  {child.priority}
                </span>
                <button
                  type="button"
                  onClick={() => onUnlinkChild(child.id)}
                  className="rounded-full border border-mac-border px-3 py-1 text-[10px] font-medium text-mac-muted hover:bg-mac-bg"
                >
                  Unlink
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {linkDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 px-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-mac-border bg-white p-6 shadow-mac">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-mac-muted">
                  Add existing child
                </p>
                <h2 className="mt-2 text-xl font-semibold text-mac-text">
                  Attach node under {objective.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLinkDialogOpen(false)}
                className="rounded-full px-3 py-2 text-sm text-mac-muted hover:bg-mac-bg"
              >
                Close
              </button>
            </div>

            <label className="mt-8 block text-sm font-medium text-mac-text">
              Existing objective
              <select
                value={linkChildId}
                onChange={(event) => setLinkChildId(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-mac-border bg-white px-4 py-3 text-sm outline-none focus:border-mac-blue"
              >
                {linkCandidates.length === 0 ? (
                  <option value="">No available objectives</option>
                ) : (
                  linkCandidates.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.title}
                    </option>
                  ))
                )}
              </select>
            </label>

            <div className="mt-8 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setLinkDialogOpen(false)}
                className="rounded-full border border-mac-border px-5 py-3 text-sm font-medium text-mac-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddExistingChild}
                disabled={linking || !linkChildId}
                className="rounded-full bg-mac-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
              >
                {linking ? "Adding..." : "Add Child"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
