import { execFile } from "node:child_process";
import fs from "node:fs";
import { promisify } from "node:util";
import { getObsidianSettings, type ObsidianSettings } from "./appConfig";

const execFileAsync = promisify(execFile);
const MACOS_OBSIDIAN_CLI_PATH =
  "/Applications/Obsidian.app/Contents/MacOS/obsidian-cli";

export interface ObsidianSearchResult {
  path: string;
}

export interface ObsidianNote {
  path: string;
  content: string;
  truncated: boolean;
}

export interface ObsidianCommandResult {
  ok: boolean;
  message: string;
  output?: string;
}

function ensureEnabled(settings = getObsidianSettings()) {
  if (!settings.enabled) {
    throw new Error("Obsidian integration is disabled.");
  }
}

function ensureReadsAllowed(settings = getObsidianSettings()) {
  ensureEnabled(settings);
  if (!settings.allowReads) {
    throw new Error("Obsidian read access is disabled.");
  }
}

function ensureWritesAllowed(settings = getObsidianSettings()) {
  ensureEnabled(settings);
  if (!settings.allowWrites) {
    throw new Error("Obsidian write access is disabled.");
  }
}

function normalizeOutput(value: string | Buffer): string {
  return Buffer.isBuffer(value) ? value.toString("utf8") : value;
}

function buildArgs(command: string, args: string[], settings: ObsidianSettings) {
  return [
    ...(settings.vault.trim() ? [`vault=${settings.vault.trim()}`] : []),
    command,
    ...args
  ];
}

function commandCwd(settings: ObsidianSettings): string | undefined {
  return settings.vaultRootPath.trim() && fs.existsSync(settings.vaultRootPath)
    ? settings.vaultRootPath
    : undefined;
}

function resolveCliPath(settings: ObsidianSettings): string {
  const configuredPath = settings.cliPath.trim() || "obsidian";

  const shouldUseMacosFallback =
    fs.existsSync(MACOS_OBSIDIAN_CLI_PATH) &&
    (configuredPath === "obsidian" ||
      configuredPath === "/usr/local/bin/obsidian" ||
      configuredPath === "/opt/homebrew/bin/obsidian") &&
    !fs.existsSync(configuredPath);

  if (shouldUseMacosFallback) {
    return MACOS_OBSIDIAN_CLI_PATH;
  }

  return configuredPath;
}

async function runObsidianCommand(
  command: string,
  args: string[] = [],
  settings = getObsidianSettings()
): Promise<string> {
  const { stdout, stderr } = await execFileAsync(
    resolveCliPath(settings),
    buildArgs(command, args, settings),
    {
      cwd: commandCwd(settings),
      timeout: 15000,
      maxBuffer: 1024 * 1024
    }
  );

  const output = normalizeOutput(stdout).trim();
  const errorOutput = normalizeOutput(stderr).trim();
  return output || errorOutput;
}

function parsePathList(output: string): ObsidianSearchResult[] {
  if (!output.trim()) {
    return [];
  }

  try {
    const parsed = JSON.parse(output) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map((entry) => {
          if (typeof entry === "string") {
            return { path: entry };
          }
          if (entry && typeof entry === "object" && "path" in entry) {
            return { path: String((entry as { path: unknown }).path) };
          }
          return undefined;
        })
        .filter((entry): entry is ObsidianSearchResult => Boolean(entry?.path));
    }
  } catch {
    // Text output is expected when a CLI version does not support JSON output.
  }

  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ path: line }));
}

function truncateContent(content: string, maxCharacters: number) {
  if (content.length <= maxCharacters) {
    return { content, truncated: false };
  }
  return {
    content: content.slice(0, maxCharacters),
    truncated: true
  };
}

export async function testObsidianConnection(): Promise<ObsidianCommandResult> {
  const settings = getObsidianSettings();
  const cliPath = resolveCliPath(settings);
  if (!settings.enabled) {
    return { ok: false, message: "Obsidian integration is disabled." };
  }

  try {
    const version = await runObsidianCommand("version", [], settings);
    const vault = await runObsidianCommand("vault", ["info=path"], settings);
    return {
      ok: true,
      message: "Obsidian CLI responded successfully.",
      output: [`CLI: ${cliPath}`, version, vault].filter(Boolean).join("\n")
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
      output: `CLI: ${cliPath}`
    };
  }
}

export async function searchObsidianVault(
  query: string,
  folder?: string
): Promise<ObsidianSearchResult[]> {
  const settings = getObsidianSettings();
  ensureReadsAllowed(settings);

  const args = [
    `query=${query}`,
    `limit=${settings.maxSearchResults}`,
    "format=json",
    ...(folder?.trim() ? [`path=${folder.trim()}`] : [])
  ];
  const output = await runObsidianCommand("search", args, settings);
  return parsePathList(output).slice(0, settings.maxSearchResults);
}

export async function listRecentObsidianFiles(
  limit: number
): Promise<ObsidianSearchResult[]> {
  const settings = getObsidianSettings();
  ensureReadsAllowed(settings);

  const output = await runObsidianCommand("recents", [], settings);
  return parsePathList(output).slice(0, Math.max(1, limit || 10));
}

export async function readObsidianNote(path: string): Promise<ObsidianNote> {
  const settings = getObsidianSettings();
  ensureReadsAllowed(settings);

  const output = await runObsidianCommand("read", [`path=${path}`], settings);
  return {
    path,
    ...truncateContent(output, settings.maxNoteCharacters)
  };
}

export async function createObsidianNote(
  path: string,
  content: string,
  overwrite = false
): Promise<ObsidianCommandResult> {
  const settings = getObsidianSettings();
  ensureWritesAllowed(settings);

  const output = await runObsidianCommand(
    "create",
    [`path=${path}`, `content=${content}`, ...(overwrite ? ["overwrite"] : [])],
    settings
  );
  return { ok: true, message: `Created note ${path}.`, output };
}

export async function appendObsidianNote(
  path: string,
  content: string
): Promise<ObsidianCommandResult> {
  const settings = getObsidianSettings();
  ensureWritesAllowed(settings);

  const output = await runObsidianCommand(
    "append",
    [`path=${path}`, `content=${content}`],
    settings
  );
  return { ok: true, message: `Appended to note ${path}.`, output };
}
