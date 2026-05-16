import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  getObsidianSettings,
  saveObsidianSettings,
  type ObsidianSettings
} from "./appConfig";

describe("app config", () => {
  const configFile = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "coppee-config-")),
    "app-config.json"
  );

  beforeEach(() => {
    process.env.COPPEE_CONFIG_FILE = configFile;
    delete process.env.OBSIDIAN_ENABLED;
    delete process.env.OBSIDIAN_CLI_PATH;
    delete process.env.OBSIDIAN_VAULT;
    delete process.env.OBSIDIAN_ALLOW_WRITES;
    if (fs.existsSync(configFile)) {
      fs.unlinkSync(configFile);
    }
  });

  afterAll(() => {
    delete process.env.COPPEE_CONFIG_FILE;
  });

  it("returns conservative Obsidian defaults", () => {
    expect(getObsidianSettings()).toEqual({
      enabled: false,
      cliPath: "obsidian",
      vault: "",
      vaultRootPath: "",
      allowReads: true,
      allowWrites: false,
      maxSearchResults: 10,
      maxNoteCharacters: 12000
    });
  });

  it("saves and reloads Obsidian settings", () => {
    const settings: ObsidianSettings = {
      enabled: true,
      cliPath: "/usr/local/bin/obsidian",
      vault: "Notes",
      vaultRootPath: "/tmp/notes",
      allowReads: true,
      allowWrites: true,
      maxSearchResults: 5,
      maxNoteCharacters: 6000
    };

    expect(saveObsidianSettings(settings)).toEqual(settings);
    expect(getObsidianSettings()).toEqual(settings);
  });

  it("applies environment overrides over file settings", () => {
    saveObsidianSettings({
      enabled: false,
      cliPath: "obsidian",
      vault: "File Vault",
      vaultRootPath: "",
      allowReads: true,
      allowWrites: false,
      maxSearchResults: 10,
      maxNoteCharacters: 12000
    });

    process.env.OBSIDIAN_ENABLED = "true";
    process.env.OBSIDIAN_CLI_PATH = "/opt/obsidian";
    process.env.OBSIDIAN_VAULT = "Env Vault";
    process.env.OBSIDIAN_ALLOW_WRITES = "true";

    expect(getObsidianSettings()).toEqual(
      expect.objectContaining({
        enabled: true,
        cliPath: "/opt/obsidian",
        vault: "Env Vault",
        allowWrites: true
      })
    );
  });
});
