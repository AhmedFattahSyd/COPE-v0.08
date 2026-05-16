import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent
} from "react";
import { compareObjectivesByPriority, type Objective } from "../types";
import TreeNode from "./TreeNode";

interface TreePanelProps {
  objectives: Objective[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onCreateRoot: () => void;
  onCreateChild: (parentId: string) => void;
  onCreateParent: (childId: string) => void;
  onDelete: (id: string) => Promise<void>;
}

export default function TreePanel({
  objectives,
  selectedId,
  onSelect,
  onCreateRoot,
  onCreateChild,
  onCreateParent,
  onDelete
}: TreePanelProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const initializedExpansionRef = useRef(false);
  const previousExpandableIdsRef = useRef<Set<string>>(new Set());
  const searchInputRef = useRef<HTMLInputElement>(null);

  const roots = useMemo(
    () =>
      objectives
        .filter((objective) => !objective.parentId)
        .sort(compareObjectivesByPriority),
    [objectives]
  );

  const searchMatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query.length < 3) {
      return [];
    }

    return objectives
      .filter((objective) => objective.title.toLowerCase().includes(query))
      .sort(compareObjectivesByPriority);
  }, [objectives, searchQuery]);

  const objectivesById = useMemo(
    () => new Map(objectives.map((objective) => [objective.id, objective])),
    [objectives]
  );

  const expandableIds = useMemo(
    () =>
      new Set(
        objectives
          .filter((objective) => objective.childrenIds.length > 0)
          .map((objective) => objective.id)
      ),
    [objectives]
  );

  function buildAncestorIds(objectiveId: string): Set<string> {
    const ancestorIds = new Set<string>();
    let currentParentId = objectivesById.get(objectiveId)?.parentId;

    while (currentParentId) {
      ancestorIds.add(currentParentId);
      currentParentId = objectivesById.get(currentParentId)?.parentId;
    }

    return ancestorIds;
  }

  function buildFocusedBranchIds(objectiveId: string): Set<string> {
    const focusedIds = buildAncestorIds(objectiveId);
    if (expandableIds.has(objectiveId)) {
      focusedIds.add(objectiveId);
    }
    return focusedIds;
  }

  useEffect(() => {
    setExpandedIds((current) => {
      if (!initializedExpansionRef.current) {
        initializedExpansionRef.current = true;
        previousExpandableIdsRef.current = expandableIds;
        return new Set(expandableIds);
      }

      const next = new Set<string>();
      current.forEach((id) => {
        if (expandableIds.has(id)) {
          next.add(id);
        }
      });

      expandableIds.forEach((id) => {
        if (!previousExpandableIdsRef.current.has(id)) {
          next.add(id);
        }
      });

      previousExpandableIdsRef.current = expandableIds;
      return next;
    });
  }, [expandableIds]);

  useEffect(() => {
    setActiveMatchIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    if (searchOpen) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  useEffect(() => {
    function handleShortcut(event: globalThis.KeyboardEvent) {
      if (event.metaKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        setSearchOpen(true);
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function closeSearch() {
    setSearchOpen(false);
    setSearchQuery("");
    setActiveMatchIndex(0);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setSearchQuery("");
      setActiveMatchIndex(0);
      return;
    }

    if (searchMatches.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveMatchIndex((current) => (current + 1) % searchMatches.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveMatchIndex(
        (current) => (current - 1 + searchMatches.length) % searchMatches.length
      );
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const match = searchMatches[activeMatchIndex];
      if (match) {
        onSelect(match.id);
        const ancestorIds = buildAncestorIds(match.id);
        setExpandedIds((current) => new Set([...current, ...ancestorIds]));
        closeSearch();
      }
    }
  }

  function handleToggleExpanded(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleExpandAll() {
    setExpandedIds(new Set(expandableIds));
  }

  function handleCollapseAll() {
    setExpandedIds(new Set());
  }

  function handleFocusSelectedBranch() {
    if (!selectedId) {
      return;
    }
    setExpandedIds(buildFocusedBranchIds(selectedId));
  }

  return (
    <>
      <aside className="w-[30rem] bg-slate-200/60">
        <div className="flex items-center justify-between border-b border-mac-border px-5 py-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-mac-muted">
            Objective Tree
          </h2>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleExpandAll}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-mac-border bg-white text-xs font-semibold text-mac-text hover:bg-mac-bg"
                title="Expand all branches"
                aria-label="Expand all branches"
              >
                ⤢
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-mac-border bg-white text-xs font-semibold text-mac-text hover:bg-mac-bg"
                title="Collapse all branches"
                aria-label="Collapse all branches"
              >
                ⤡
              </button>
              <button
                type="button"
                onClick={handleFocusSelectedBranch}
                disabled={!selectedId}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-mac-border bg-white text-xs font-semibold text-mac-text hover:bg-mac-bg disabled:opacity-40"
                title="Focus selected branch"
                aria-label="Focus selected branch"
              >
                ◎
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="rounded-full border border-mac-border bg-white px-4 py-2 text-xs font-medium text-mac-text hover:bg-mac-bg"
            >
              Search
            </button>
            <button
              type="button"
              onClick={onCreateRoot}
              className="rounded-full bg-mac-blue px-4 py-2 text-xs font-medium text-white hover:bg-blue-600"
            >
              New Root
            </button>
          </div>
        </div>
        <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-3">
          {roots.length === 0 ? (
            <p className="px-3 py-8 text-xs text-mac-muted">No objectives yet.</p>
          ) : (
            roots.map((objective) => (
              <TreeNode
                key={objective.id}
                objective={objective}
                objectives={objectives}
                selectedId={selectedId}
                depth={0}
                onSelect={onSelect}
                onCreateChild={onCreateChild}
                onCreateParent={onCreateParent}
                onDelete={onDelete}
                expandedIds={expandedIds}
                onToggleExpanded={handleToggleExpanded}
              />
            ))
          )}
        </div>
      </aside>

      {searchOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/20 px-4 pt-24 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-3xl border border-mac-border bg-white p-6 shadow-mac">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-mac-muted">
                Search Objectives
              </h2>
              <button
                type="button"
                onClick={closeSearch}
                className="rounded-full px-3 py-2 text-xs text-mac-muted hover:bg-mac-bg"
              >
                Close
              </button>
            </div>
            <div className="relative mt-5">
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Type at least 3 characters"
                className="w-full rounded-2xl border border-mac-border bg-white px-3.5 py-2 text-[11px] outline-none focus:border-mac-blue"
              />
              {searchQuery.trim().length >= 3 ? (
                <div className="mt-2 max-h-64 overflow-y-auto rounded-2xl border border-mac-border bg-white shadow-mac">
                  {searchMatches.length === 0 ? (
                    <div className="px-3.5 py-3 text-[11px] text-mac-muted">
                      No matches
                    </div>
                  ) : (
                    searchMatches.map((objective, index) => (
                      <div
                        key={objective.id}
                        className={`cursor-default px-3.5 py-2 text-[11px] ${
                          index === activeMatchIndex
                            ? "bg-mac-bg text-mac-text"
                            : "text-mac-muted"
                        }`}
                        onMouseEnter={() => setActiveMatchIndex(index)}
                      >
                        {objective.title}
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
