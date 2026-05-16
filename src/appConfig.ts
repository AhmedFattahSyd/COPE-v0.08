import fs from "node:fs";
import path from "node:path";

export interface ObsidianSettings {
  enabled: boolean;
  cliPath: string;
  vault: string;
  vaultRootPath: string;
  allowReads: boolean;
  allowWrites: boolean;
  maxSearchResults: number;
  maxNoteCharacters: number;
}

export interface AppConfig {
  obsidian: ObsidianSettings;
}

const DEFAULT_OBSIDIAN_SETTINGS: ObsidianSettings = {
  enabled: false,
  cliPath: "obsidian",
  vault: "",
  vaultRootPath: "",
  allowReads: true,
  allowWrites: false,
  maxSearchResults: 10,
  maxNoteCharacters: 12000
};

function configFilePath(): string {
  return process.env.COPPEE_CONFIG_FILE
    ? path.resolve(process.env.COPPEE_CONFIG_FILE)
    : path.resolve(process.cwd(), "app-config.json");
}

function envBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }
  return /^(1|true|yes|on)$/i.test(value);
}

function envNumber(value: string | undefined, fallback: number): number {
  if (value === undefined) {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function applyEnv(settings: ObsidianSettings): ObsidianSettings {
  return {
    enabled: envBoolean(process.env.OBSIDIAN_ENABLED, settings.enabled),
    cliPath: process.env.OBSIDIAN_CLI_PATH || settings.cliPath,
    vault: process.env.OBSIDIAN_VAULT || settings.vault,
    vaultRootPath: process.env.OBSIDIAN_VAULT_ROOT_PATH || settings.vaultRootPath,
    allowReads: envBoolean(process.env.OBSIDIAN_ALLOW_READS, settings.allowReads),
    allowWrites: envBoolean(process.env.OBSIDIAN_ALLOW_WRITES, settings.allowWrites),
    maxSearchResults: envNumber(
      process.env.OBSIDIAN_MAX_SEARCH_RESULTS,
      settings.maxSearchResults
    ),
    maxNoteCharacters: envNumber(
      process.env.OBSIDIAN_MAX_NOTE_CHARACTERS,
      settings.maxNoteCharacters
    )
  };
}

function normalizeObsidianSettings(value: unknown): ObsidianSettings {
  const source =
    value && typeof value === "object"
      ? (value as Partial<ObsidianSettings>)
      : {};

  return {
    enabled: Boolean(source.enabled ?? DEFAULT_OBSIDIAN_SETTINGS.enabled),
    cliPath: String(source.cliPath || DEFAULT_OBSIDIAN_SETTINGS.cliPath),
    vault: String(source.vault ?? DEFAULT_OBSIDIAN_SETTINGS.vault),
    vaultRootPath: String(
      source.vaultRootPath ?? DEFAULT_OBSIDIAN_SETTINGS.vaultRootPath
    ),
    allowReads: Boolean(source.allowReads ?? DEFAULT_OBSIDIAN_SETTINGS.allowReads),
    allowWrites: Boolean(
      source.allowWrites ?? DEFAULT_OBSIDIAN_SETTINGS.allowWrites
    ),
    maxSearchResults: Math.max(
      1,
      Number(source.maxSearchResults) ||
        DEFAULT_OBSIDIAN_SETTINGS.maxSearchResults
    ),
    maxNoteCharacters: Math.max(
      1000,
      Number(source.maxNoteCharacters) ||
        DEFAULT_OBSIDIAN_SETTINGS.maxNoteCharacters
    )
  };
}

export function getAppConfig(): AppConfig {
  const filePath = configFilePath();
  let fileConfig: Partial<AppConfig> = {};

  if (fs.existsSync(filePath)) {
    fileConfig = JSON.parse(fs.readFileSync(filePath, "utf8")) as Partial<AppConfig>;
  }

  return {
    obsidian: applyEnv(normalizeObsidianSettings(fileConfig.obsidian))
  };
}

export function getObsidianSettings(): ObsidianSettings {
  return getAppConfig().obsidian;
}

export function saveObsidianSettings(settings: ObsidianSettings): ObsidianSettings {
  const nextSettings = normalizeObsidianSettings(settings);
  const nextConfig: AppConfig = {
    ...getAppConfig(),
    obsidian: nextSettings
  };
  fs.writeFileSync(configFilePath(), `${JSON.stringify(nextConfig, null, 2)}\n`, "utf8");
  return nextSettings;
}
