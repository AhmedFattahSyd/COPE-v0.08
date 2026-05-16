import { useMemo } from "react";
import { compareObjectivesByPriority, type Objective } from "../types";

interface TreeNodeProps {
  objective: Objective;
  objectives: Objective[];
  selectedId?: string;
  depth: number;
  onSelect: (id: string) => void;
  onCreateChild: (parentId: string) => void;
  onCreateParent: (childId: string) => void;
  onDelete: (id: string) => Promise<void>;
  expandedIds: Set<string>;
  onToggleExpanded: (id: string) => void;
}

const priorityStyles: Record<Objective["priority"], string> = {
  "very low": "bg-slate-100 text-slate-600",
  low: "bg-emerald-100 text-emerald-700",
  medium: "bg-amber-100 text-amber-700",
  high: "bg-red-100 text-red-700",
  "very high": "bg-fuchsia-100 text-fuchsia-700"
};

export default function TreeNode({
  objective,
  objectives,
  selectedId,
  depth,
  onSelect,
  onCreateChild,
  onCreateParent,
  onDelete,
  expandedIds,
  onToggleExpanded
}: TreeNodeProps) {
  const children = useMemo(() => {
    const childSet = new Set(objective.childrenIds);
    return objectives
      .filter((entry) => childSet.has(entry.id))
      .sort(compareObjectivesByPriority);
  }, [objective.childrenIds, objectives]);

  const isSelected = selectedId === objective.id;
  const hasChildren = children.length > 0;
  const expanded = expandedIds.has(objective.id);

  async function handleDelete() {
    const message = hasChildren
      ? `Delete "${objective.title}" and all its children? This cannot be undone.`
      : `Delete "${objective.title}"? This cannot be undone.`;

    if (window.confirm(message)) {
      await onDelete(objective.id);
    }
  }

  return (
    <div>
      <div
        className={`group flex items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-[11px] transition ${
          isSelected
            ? "border-white bg-white shadow-sm"
            : "border-slate-300/70 bg-transparent hover:border-slate-400/80"
        }`}
        style={{ marginLeft: depth * 14 }}
      >
        <button
          type="button"
          onClick={() => onToggleExpanded(objective.id)}
          disabled={!hasChildren}
          className="h-7 w-7 rounded-full text-base leading-none text-mac-muted hover:bg-mac-bg disabled:opacity-30"
        >
          {expanded ? "▾" : "▸"}
        </button>
        <button
          type="button"
          onClick={() => onSelect(objective.id)}
          className="min-w-0 flex-1 truncate text-left font-medium text-mac-text"
        >
          {objective.title}
        </button>
        <div className="ml-1 flex shrink-0 items-center gap-0.5">
          <span
            className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${priorityStyles[objective.priority]}`}
          >
            {objective.priority}
          </span>
          <button
            type="button"
            onClick={() => onCreateChild(objective.id)}
            className="rounded-full px-1.5 py-0.5 text-[11px] text-mac-muted hover:bg-mac-bg"
            title="Add child"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => onCreateParent(objective.id)}
            className="rounded-full px-1.5 py-0.5 text-[11px] text-mac-muted hover:bg-mac-bg"
            title="Insert parent"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="rounded-full px-1.5 py-0.5 text-[11px] text-red-500 hover:bg-red-50"
            title="Delete"
          >
            ×
          </button>
        </div>
      </div>
      {expanded && hasChildren ? (
        <div className="mt-0.5">
          {children.map((child) => (
            <TreeNode
              key={child.id}
              objective={child}
              objectives={objectives}
              selectedId={selectedId}
              depth={depth + 1}
              onSelect={onSelect}
              onCreateChild={onCreateChild}
              onCreateParent={onCreateParent}
              onDelete={onDelete}
              expandedIds={expandedIds}
              onToggleExpanded={onToggleExpanded}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
