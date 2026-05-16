import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { fetchHelpText } from "../api";

interface HelpWindowProps {
  open: boolean;
  onClose: () => void;
  onStatus: (message: string, kind: "info" | "success" | "error") => void;
}

export default function HelpWindow({
  open,
  onClose,
  onStatus
}: HelpWindowProps) {
  const [content, setContent] = useState("");

  useEffect(() => {
    if (!open || content) {
      return;
    }

    fetchHelpText()
      .then(setContent)
      .catch((caught) => {
        const message = caught instanceof Error ? caught.message : String(caught);
        onStatus(`Help load failed: ${message}`, "error");
      });
  }, [content, onStatus, open]);

  if (!open) {
    return null;
  }

  return (
    <aside className="fixed right-6 top-24 z-40 flex max-h-[calc(100vh-8rem)] w-[24rem] flex-col rounded-2xl border border-mac-border bg-white shadow-mac">
      <header className="flex items-center justify-between border-b border-mac-border px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-mac-muted">
          Help
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full px-3 py-1.5 text-xs text-mac-muted hover:bg-mac-bg"
        >
          Close
        </button>
      </header>
      <div className="min-h-0 overflow-y-auto px-5 py-4 text-[11px] leading-5 text-mac-text">
        {content ? (
          <ReactMarkdown
            components={{
              h1: ({ children }) => (
                <h1 className="mb-3 text-base font-semibold">{children}</h1>
              ),
              h2: ({ children }) => (
                <h2 className="mb-2 mt-4 text-sm font-semibold">{children}</h2>
              ),
              p: ({ children }) => <p className="mb-2">{children}</p>,
              ul: ({ children }) => (
                <ul className="mb-2 list-disc space-y-1 pl-4">{children}</ul>
              ),
              li: ({ children }) => <li>{children}</li>,
              code: ({ children }) => (
                <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px]">
                  {children}
                </code>
              )
            }}
          >
            {content}
          </ReactMarkdown>
        ) : (
          "Loading help..."
        )}
      </div>
    </aside>
  );
}
