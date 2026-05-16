import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createObjective,
  createObjectiveParent,
  deleteObjective,
  fetchObjectives,
  reparentObjective,
  sendChatMessage,
  unlinkObjective,
  updateObjective
} from "./api";
import {
  type ChatMessage,
  compareObjectivesByPriority,
  type Objective,
  type ObjectiveInput,
  type ObjectiveUpdate
} from "./types";
import TreePanel from "./components/TreePanel";
import DetailPanel from "./components/DetailPanel";
import CreateModal from "./components/CreateModal";
import ChatPanel from "./components/ChatPanel";
import HelpWindow from "./components/HelpWindow";
import SettingsModal from "./components/SettingsModal";

interface CreateState {
  open: boolean;
  mode: "root" | "child" | "parent";
  anchorId?: string;
}

type StatusKind = "info" | "success" | "error";

export default function App() {
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [createState, setCreateState] = useState<CreateState>({
    open: false,
    mode: "root"
  });
  const [error, setError] = useState<string>();
  const [statusMessage, setStatusMessage] = useState("Ready.");
  const [statusKind, setStatusKind] = useState<StatusKind>("info");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const selectedObjective = useMemo(
    () => objectives.find((objective) => objective.id === selectedId),
    [objectives, selectedId]
  );

  const children = useMemo(() => {
    if (!selectedObjective) {
      return [];
    }
    const childSet = new Set(selectedObjective.childrenIds);
    return objectives
      .filter((objective) => childSet.has(objective.id))
      .sort(compareObjectivesByPriority);
  }, [objectives, selectedObjective]);

  const createAnchor = useMemo(
    () => objectives.find((objective) => objective.id === createState.anchorId),
    [createState.anchorId, objectives]
  );

  const setStatus = useCallback((message: string, kind: StatusKind) => {
    setStatusMessage(message);
    setStatusKind(kind);
  }, []);

  async function refresh(nextSelectedId?: string, nextStatus?: string) {
    const data = await fetchObjectives();
    setObjectives(data);
    setStatus(
      nextStatus ??
        `Loaded ${data.length} objective${data.length === 1 ? "" : "s"}.`,
      "success"
    );

    if (nextSelectedId) {
      setSelectedId(nextSelectedId);
      return;
    }

    if (selectedId && data.some((objective) => objective.id === selectedId)) {
      return;
    }

    setSelectedId(data[0]?.id);
  }

  useEffect(() => {
    refresh().catch((caught) => {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Load failed: ${message}`, "error");
    });
  }, []);

  async function handleCreate(payload: ObjectiveInput) {
    try {
      setError(undefined);
      const created =
        createState.mode === "parent" && createState.anchorId
          ? await createObjectiveParent(createState.anchorId, {
              title: payload.title,
              description: payload.description,
              priority: payload.priority,
              importance: payload.importance
            })
          : await createObjective(payload);

      setCreateState({ open: false, mode: "root" });
      const actionLabel =
        createState.mode === "parent"
          ? "Inserted parent"
          : createState.mode === "child"
            ? "Created child"
            : "Created root";
      await refresh(created.id, `${actionLabel} "${created.title}".`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Create failed: ${message}`, "error");
      throw caught;
    }
  }

  async function handleUpdate(id: string, payload: ObjectiveUpdate) {
    try {
      setError(undefined);
      const updated = await updateObjective(id, payload);
      await refresh(id, `Updated objective "${updated.title}".`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Update failed: ${message}`, "error");
    }
  }

  async function handleDelete(id: string) {
    try {
      setError(undefined);
      const deletedTitle = objectives.find((objective) => objective.id === id)?.title ?? id;
      await deleteObjective(id);
      await refresh(undefined, `Deleted objective "${deletedTitle}".`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Delete failed: ${message}`, "error");
    }
  }

  async function handleUnlinkChild(childId: string) {
    try {
      setError(undefined);
      const unlinked = await unlinkObjective(childId);
      await refresh(
        selectedId,
        `Unlinked "${unlinked.title}" and moved it to root objectives.`
      );
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Unlink failed: ${message}`, "error");
    }
  }

  async function handleAddExistingChild(childId: string) {
    if (!selectedObjective) {
      return;
    }

    try {
      setError(undefined);
      const moved = await reparentObjective(childId, selectedObjective.id);
      await refresh(
        selectedObjective.id,
        `Added "${moved.title}" as a child of "${selectedObjective.title}".`
      );
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Add child failed: ${message}`, "error");
      throw caught;
    }
  }

  async function handleSendChat(content: string) {
    const nextMessages: ChatMessage[] = [
      ...chatMessages,
      { role: "user", content }
    ];
    setChatMessages(nextMessages);
    setChatBusy(true);

    try {
      setError(undefined);
      const response = await sendChatMessage(nextMessages, selectedId);
      setChatMessages([
        ...nextMessages,
        { role: "assistant", content: response.reply }
      ]);
      setObjectives(response.objectives);
      setStatus(
        response.actions.length
          ? `Chat completed ${response.actions.length} tool action${
              response.actions.length === 1 ? "" : "s"
            }.`
          : "Chat response received.",
        "success"
      );
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus(`Chat failed: ${message}`, "error");
      setChatMessages([
        ...nextMessages,
        { role: "assistant", content: `Error: ${message}` }
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  return (
    <div className="min-h-screen p-6 pb-16">
      <header className="mx-auto mb-4 flex max-w-[100rem] items-end justify-between gap-6 px-1">
        <div>
          <h1 className="text-xl font-semibold text-mac-text">
            COPPEE - Continuous Objective Planning, Playing, Experimentation and Execution
          </h1>
          <p className="mt-1 text-[11px] text-mac-muted">
            Discover why you do what you do and how to achieve what you want.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="rounded-full border border-mac-border bg-white px-4 py-2 text-[11px] font-semibold text-mac-text hover:bg-mac-bg"
          >
            Help
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-full border border-mac-border bg-white px-4 py-2 text-[11px] font-semibold text-mac-text hover:bg-mac-bg"
          >
            Settings
          </button>
          <p className="rounded-full border border-mac-border bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-mac-muted">
            COPPEE v 0.07
          </p>
        </div>
      </header>

      <div className="mx-auto flex h-[calc(100vh-9.5rem)] max-w-[100rem] overflow-hidden rounded-3xl border border-mac-border bg-mac-panel shadow-mac">
        <TreePanel
          objectives={objectives}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onCreateRoot={() => setCreateState({ open: true, mode: "root" })}
          onCreateChild={(anchorId) =>
            setCreateState({ open: true, mode: "child", anchorId })
          }
          onCreateParent={(anchorId) =>
            setCreateState({ open: true, mode: "parent", anchorId })
          }
          onDelete={handleDelete}
        />
        <main className="flex min-h-0 flex-1 flex-col border-l border-mac-border">
          <header className="border-b border-mac-border px-8 py-6">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-mac-muted">
              Objective
            </p>
            <h1 className="mt-2 text-xl font-semibold text-mac-text">
              {selectedObjective ? selectedObjective.title : "Select or create an objective"}
            </h1>
            {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
          </header>
          <DetailPanel
            objective={selectedObjective}
            objectives={objectives}
            children={children}
            onNavigate={setSelectedId}
            onCreateChild={(anchorId) =>
              setCreateState({ open: true, mode: "child", anchorId })
            }
            onAddExistingChild={handleAddExistingChild}
            onUnlinkChild={handleUnlinkChild}
            onSave={handleUpdate}
          />
        </main>
        <ChatPanel
          messages={chatMessages}
          busy={chatBusy}
          selectedObjectiveTitle={selectedObjective?.title}
          onSend={handleSendChat}
        />
      </div>
      <CreateModal
        open={createState.open}
        mode={createState.mode}
        anchorObjective={createAnchor}
        errorMessage={error}
        onClose={() => {
          setError(undefined);
          setCreateState({ open: false, mode: "root" });
        }}
        onCreate={handleCreate}
      />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onStatus={setStatus}
      />
      <HelpWindow
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onStatus={setStatus}
      />
      <footer
        className={`fixed inset-x-0 bottom-0 border-t border-mac-border bg-white/90 px-6 py-3 text-xs backdrop-blur ${
          statusKind === "error"
            ? "text-red-600"
            : statusKind === "success"
              ? "text-mac-blue"
              : "text-mac-muted"
        }`}
      >
        {statusMessage}
      </footer>
    </div>
  );
}
