import { useEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "../types";

interface ChatPanelProps {
  messages: ChatMessage[];
  busy: boolean;
  selectedObjectiveTitle?: string;
  onSend: (content: string) => Promise<void>;
}

export default function ChatPanel({
  messages,
  busy,
  selectedObjectiveTitle,
  onSend
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth"
    });
  }, [messages]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || busy) {
      return;
    }

    setDraft("");
    await onSend(content);
  }

  return (
    <aside className="flex min-h-0 w-96 flex-col border-l border-mac-border bg-white">
      <header className="border-b border-mac-border px-5 py-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-mac-muted">
          Objective Chat
        </h2>
        <p className="mt-2 text-[11px] text-mac-muted">
          Ask for analysis or explicitly say “go ahead and modify the tree” to allow writes.
        </p>
        <p className="mt-2 rounded-2xl bg-mac-bg px-3 py-2 text-[11px] text-mac-text">
          Current objective: {selectedObjectiveTitle ?? "none selected"}
        </p>
      </header>

      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 ? (
          <p className="rounded-2xl border border-mac-border px-3 py-3 text-[11px] text-mac-muted">
            Ask me to review objectives, suggest new ones, or update the tree.
          </p>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.role}-${index}-${message.content.slice(0, 16)}`}
              className={`rounded-2xl px-3 py-2 text-[11px] leading-5 ${
                message.role === "user"
                  ? "ml-8 bg-mac-blue text-white"
                  : "mr-8 border border-mac-border bg-slate-50 text-mac-text"
              }`}
            >
              {message.role === "assistant" ? (
                <ReactMarkdown
                  components={{
                    p: ({ children }) => (
                      <p className="mb-2 last:mb-0">{children}</p>
                    ),
                    ul: ({ children }) => (
                      <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">
                        {children}
                      </ol>
                    ),
                    li: ({ children }) => <li>{children}</li>,
                    strong: ({ children }) => (
                      <strong className="font-semibold text-mac-text">
                        {children}
                      </strong>
                    ),
                    code: ({ children }) => (
                      <code className="rounded bg-white px-1 py-0.5 text-[10px]">
                        {children}
                      </code>
                    )
                  }}
                >
                  {message.content}
                </ReactMarkdown>
              ) : (
                message.content
              )}
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-mac-border p-4">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={4}
          placeholder="Chat about objectives..."
          className="w-full rounded-2xl border border-mac-border px-3 py-2 text-[11px] outline-none focus:border-mac-blue"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="mt-3 w-full rounded-full bg-mac-blue px-4 py-2 text-[11px] font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
        >
          {busy ? "Thinking..." : "Send"}
        </button>
      </form>
    </aside>
  );
}
