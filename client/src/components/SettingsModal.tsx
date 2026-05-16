import { useEffect, useState, type FormEvent } from "react";
import {
  fetchObsidianSettings,
  saveObsidianSettings,
  testObsidianSettings
} from "../api";
import type { ObsidianSettings } from "../types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onStatus: (message: string, kind: "info" | "success" | "error") => void;
}

const EMPTY_SETTINGS: ObsidianSettings = {
  enabled: false,
  cliPath: "obsidian",
  vault: "",
  vaultRootPath: "",
  allowReads: true,
  allowWrites: false,
  maxSearchResults: 10,
  maxNoteCharacters: 12000
};

export default function SettingsModal({
  open,
  onClose,
  onStatus
}: SettingsModalProps) {
  const [settings, setSettings] = useState<ObsidianSettings>(EMPTY_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [testOutput, setTestOutput] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    setBusy(true);
    fetchObsidianSettings()
      .then((value) => {
        setSettings(value);
        setTestOutput("");
      })
      .catch((caught) => {
        const message = caught instanceof Error ? caught.message : String(caught);
        onStatus(`Settings load failed: ${message}`, "error");
      })
      .finally(() => setBusy(false));
  }, [open, onStatus]);

  if (!open) {
    return null;
  }

  function update<K extends keyof ObsidianSettings>(
    key: K,
    value: ObsidianSettings[K]
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = await saveObsidianSettings(settings);
      setSettings(saved);
      onStatus("Saved Obsidian settings.", "success");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      onStatus(`Settings save failed: ${message}`, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    try {
      const result = await testObsidianSettings();
      setTestOutput(
        [result.message, result.output].filter(Boolean).join("\n\n")
      );
      onStatus(result.message, result.ok ? "success" : "error");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setTestOutput(message);
      onStatus(`Obsidian test failed: ${message}`, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 px-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-mac-border bg-white p-6 shadow-mac"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-mac-muted">
              Settings
            </p>
            <h2 className="mt-2 text-xl font-semibold text-mac-text">
              Obsidian Integration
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

        <div className="mt-6 grid gap-4">
          <label className="flex items-center justify-between gap-4 rounded-2xl border border-mac-border px-4 py-3 text-sm text-mac-text">
            Enable Obsidian tools
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(event) => update("enabled", event.target.checked)}
            />
          </label>
          <label className="block text-sm font-medium text-mac-text">
            CLI path
            <input
              value={settings.cliPath}
              onChange={(event) => update("cliPath", event.target.value)}
              placeholder="obsidian"
              className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
            />
          </label>
          <label className="block text-sm font-medium text-mac-text">
            Vault name or ID
            <input
              value={settings.vault}
              onChange={(event) => update("vault", event.target.value)}
              placeholder="My Vault"
              className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
            />
          </label>
          <label className="block text-sm font-medium text-mac-text">
            Vault root path
            <input
              value={settings.vaultRootPath}
              onChange={(event) => update("vaultRootPath", event.target.value)}
              placeholder="/Users/you/Documents/Obsidian/My Vault"
              className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex items-center justify-between gap-4 rounded-2xl border border-mac-border px-4 py-3 text-sm text-mac-text">
              Allow reads
              <input
                type="checkbox"
                checked={settings.allowReads}
                onChange={(event) => update("allowReads", event.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-2xl border border-mac-border px-4 py-3 text-sm text-mac-text">
              Allow writes
              <input
                type="checkbox"
                checked={settings.allowWrites}
                onChange={(event) => update("allowWrites", event.target.checked)}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-sm font-medium text-mac-text">
              Max search results
              <input
                type="number"
                min={1}
                value={settings.maxSearchResults}
                onChange={(event) =>
                  update("maxSearchResults", Number(event.target.value))
                }
                className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
              />
            </label>
            <label className="block text-sm font-medium text-mac-text">
              Max note characters
              <input
                type="number"
                min={1000}
                value={settings.maxNoteCharacters}
                onChange={(event) =>
                  update("maxNoteCharacters", Number(event.target.value))
                }
                className="mt-2 w-full rounded-2xl border border-mac-border px-4 py-3 text-sm outline-none focus:border-mac-blue"
              />
            </label>
          </div>
        </div>

        {testOutput ? (
          <pre className="mt-5 max-h-40 overflow-auto rounded-2xl bg-slate-50 p-4 text-[11px] text-mac-text">
            {testOutput}
          </pre>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={handleTest}
            disabled={busy}
            className="rounded-full border border-mac-border px-5 py-3 text-sm font-medium text-mac-text"
          >
            Test
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-mac-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
