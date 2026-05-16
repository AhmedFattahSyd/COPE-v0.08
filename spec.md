# COPPEE - Continuous Objective Planning, Playing, Experimentation and Execution - Specification

## Overview

A MVP application for managing **Objective** entities organised as a tree. Includes a REST API, an interactive CLI, a React GUI, an optional OpenAI-backed chat assistant for discussing and modifying the objective tree, and an optional Obsidian CLI integration for working with a configured vault.

## Tech Stack

| Layer      | Technology                                      |
|------------|-------------------------------------------------|
| Language   | TypeScript                                      |
| Runtime    | Node.js                                         |
| API        | Express + CORS                                  |
| GUI        | React + Vite + Tailwind CSS (light Mac theme)   |
| Markdown   | react-markdown for assistant messages           |
| CLI        | @inquirer/prompts                               |
| Chat       | OpenAI Responses API via `openai` + `dotenv`    |
| Obsidian   | Official Obsidian CLI, configured locally       |
| ID gen     | uuid                                            |
| Testing    | Jest + ts-jest                                  |

## Entity: Objective

| Field         | Type     | Notes                              |
|---------------|----------|------------------------------------|
| `id`          | string   | Unique identifier (UUID v4)        |
| `title`       | string   | Required; trimmed before persisting |
| `description` | string   | Required as a string; may be empty; edited as plain text in the GUI |
| `priority`    | Priority | Enum: `very low`, `low`, `medium`, `high`, `very high` |
| `importance`  | Priority | Same enum as `priority`; defaults to `medium` when omitted by older callers/data |
| `parentId`    | string?  | ID of parent Objective (optional)  |
| `childrenIds` | string[] | IDs of direct children             |

Objectives form a **tree**. A root node is any Objective with no `parentId`. The store enforces tree integrity when loading and saving: IDs must be unique, child links must point to existing nodes, parent/child references must agree, a child may only be linked from one parent, cycles are rejected, and every node must be reachable from a root.

Tree semantics used by the chat assistant: a parent objective explains why the child objective matters; child objectives explain how to achieve the parent objective.

Deleting a node recursively deletes all descendants. The GUI asks for browser confirmation before calling the delete API. The CLI deletes immediately after the user enters an Objective ID.

A new parent can be inserted above any node. If the node is already a root, the inserted parent becomes the new root. Otherwise, the new parent is spliced between the current parent and the node.

Existing nodes can also be moved: unlinking a node removes it from its parent and makes it a root; reparenting moves an existing node under a different parent. Reparenting rejects self-parenting and moving a node under one of its own descendants.

Ordering is presentation-level, not persisted by the store. The GUI sorts roots and children by descending priority, then title. The CLI tree view sorts siblings by title.

## Storage

JSON file (`data.json`) at the project root by default. The store also supports `OBJECTIVES_DATA_FILE` for tests or alternate data files. Data is loaded from disk on each store operation and persisted after every mutation. The same store module is used by the API server, CLI, tests, and chat tools.

## Project Structure

```
src/
  models/Objective.ts   # Objective interface and Priority enum
  appConfig.ts          # Local app settings, including Obsidian settings
  obsidianCli.ts        # Allowlisted wrapper around the Obsidian CLI
  store.ts              # CRUD operations backed by data.json
  chatAgent.ts          # OpenAI chat/tool orchestration
  index.ts              # Express REST API server (port 3000)
  cli.ts                # Interactive CLI (menu-driven)
  cli.test.ts           # Jest unit tests for CLI functions
  store.test.ts         # Jest tests for tree mutations and integrity

client/
  src/
    types.ts                      # Shared Objective type and Priority const
    api.ts                        # Fetch wrappers for all CRUD operations
    App.tsx                       # Root layout, state, API wiring
    components/
      TreePanel.tsx               # Left sidebar - tree of objectives, search, and branch controls
      TreeNode.tsx                # Recursive tree node (toggle expand, add child, insert parent, delete)
      DetailPanel.tsx             # Center panel - Attributes and How to Achieve tabs
      CreateModal.tsx             # Modal for creating root, child, or inserted-parent objectives
      ChatPanel.tsx               # Right chat assistant panel
      SettingsModal.tsx           # Obsidian configuration UI
      HelpWindow.tsx              # Non-blocking user guide window
```

## REST API

Base URL: `http://localhost:3000`

| Method   | Path                       | Body fields                                                | Action             |
|----------|----------------------------|------------------------------------------------------------|--------------------|
| `GET`    | `/objectives`              | -                                                          | List all           |
| `GET`    | `/objectives/:id`          | -                                                          | Get one            |
| `POST`   | `/objectives`              | `title`, `description`, `priority`, `importance?`, `parentId?` | Create root or child |
| `POST`   | `/objectives/:id/parent`   | `title`, `description`, `priority`, `importance`           | Insert a new parent above a node |
| `POST`   | `/objectives/:id/unlink`   | -                                                          | Move a node to root objectives |
| `POST`   | `/objectives/:id/reparent` | `parentId`                                                 | Move a node under an existing parent |
| `PUT`    | `/objectives/:id`          | `title`, `description`, `priority`, `importance`           | Update attributes  |
| `DELETE` | `/objectives/:id`          | -                                                          | Delete recursively |
| `POST`   | `/chat`                    | `messages`, `selectedObjectiveId?`                         | Send chat context to the objective assistant |
| `GET`    | `/settings/obsidian`       | -                                                          | Read Obsidian settings |
| `PUT`    | `/settings/obsidian`       | Obsidian settings object                                   | Save Obsidian settings |
| `POST`   | `/settings/obsidian/test`  | -                                                          | Test Obsidian CLI connection |
| `GET`    | `/help`                    | -                                                          | Read Markdown help text |

Store validation errors are returned as JSON `{ "error": string }` with the store-provided status code. Unknown server errors return HTTP 500 with `{ "error": "Internal server error" }`.

## Chat Assistant

The API exposes an optional chat endpoint at `POST /chat`. It uses `OPENAI_API_KEY`; without that environment variable, the endpoint returns a message explaining that chat is not configured and includes the current objectives.

`OPENAI_MODEL` can override the default model. If it is not set, the chat agent uses `gpt-4.1`.

The chat assistant can call tools to list, inspect, create, update, delete, and insert parent objectives. Write tools are blocked unless the latest user message explicitly asks to modify the tree, using language such as "go ahead", "modify", "update", "create", "add", "insert", "delete", "remove", "apply", or "save". Chat responses include the assistant reply, any tool actions, and the latest objective list.

Every chat request includes the current `selectedObjectiveId`. The server resolves that objective from the store and injects its title, description, priority, importance, and parent status into the assistant system context. This current selected-objective context is authoritative over older chat history, so changing the selected node changes the context used by the next chat request.

When Obsidian is enabled, the chat assistant can use allowlisted Obsidian tools to search the configured vault, read selected notes, list recent files, create notes, and append to notes. Obsidian write tools require both enabled write access in settings and explicit user wording in the latest chat message. The integration does not expose arbitrary CLI command execution to the model.

For similarity requests such as "find entries in my vault that are similar to this objective", the assistant should inspect the selected objective, generate focused search queries, search the vault, read only the most relevant notes, and cite note paths in the response.

Vault content read by the assistant may be sent to the OpenAI API as chat context. Users should only enable Obsidian reads for vaults whose selected excerpts they are willing to send to the configured model provider.

## Obsidian Settings

Obsidian settings are stored in local `app-config.json`, which is ignored by git. Environment variables can override stored values.

| Setting | Purpose |
|---------|---------|
| `enabled` | Enables or disables all Obsidian chat tools |
| `cliPath` | Path or command name for the Obsidian CLI, usually `obsidian` |
| `vault` | Optional vault name or ID passed as `vault=<value>` |
| `vaultRootPath` | Optional local vault folder used as command working directory |
| `allowReads` | Allows search, read, and recent-file tools |
| `allowWrites` | Allows create and append tools when the user explicitly confirms writes |
| `maxSearchResults` | Caps search result count returned to chat tools |
| `maxNoteCharacters` | Caps note content returned to chat tools |

On macOS, if `cliPath` is `obsidian`, `/usr/local/bin/obsidian`, or `/opt/homebrew/bin/obsidian` and that executable is not present, the backend falls back to `/Applications/Obsidian.app/Contents/MacOS/obsidian-cli` when it exists. The connection test reports the resolved CLI path.

## GUI

React single-page app served by Vite (port 5173). Vite proxies `/objectives`, `/chat`, `/settings`, and `/help` to the API server.

- **Header:** COPPEE title, subtitle, Help button, Settings button, and version label. Expanded name: Continuous Objective Planning, Playing, Experimentation and Execution.
- **Left panel:** "Objective Tree" sidebar with per-node expand/collapse, inline add-child, insert-parent, and delete buttons per node, a "New Root" button, a search modal, and top branch controls. Branch controls can expand all branches, collapse all branches, or focus the selected branch by collapsing all branches and expanding the selected node's ancestor path plus the selected node if it has children. Search opens from the Search button or `Cmd+S`, requires at least three characters, supports up/down/enter keyboard navigation, and expands ancestors when a result is selected.
- **Center panel:** selected objective detail view with two tabs:
  - **Attributes** - editable title, priority, importance, and plain-text description. Selecting a node focuses the title field and selects its text. Save button appears when changes are pending.
  - **How to Achieve** - list of direct children, each clickable to navigate to that node, plus Create Child, Add Child, and Unlink actions. Add Child reparents an existing objective under the selected objective. Unlink moves a child to root objectives.
- **Create modal** - used for root, child, and inserted-parent creation. It captures title, priority, importance, and description. The heading references the relevant parent/child objective.
- **Right panel:** "Objective Chat" assistant. User and assistant messages are shown in a scrollable thread; assistant messages render Markdown. The panel displays the currently selected objective so the user can see which node the next chat request will use. The UI notes that writes require explicit user wording.
- **Settings modal:** configures the Obsidian CLI integration and can test the current connection.
- **Help window:** displays Markdown help text from `docs/help.md` in a small non-blocking window that can stay open while the user works.
- **Status bar:** fixed footer showing operation feedback such as load counts, successful updates, and errors.

## CLI

Interactive menu-driven interface. Options: List all (tree view), View one, Create, Update, Delete, Exit.

- **List all:** renders an indented tree sorted by sibling title.
- **View one:** prints ID, title, priority, importance, description, parent, and direct child IDs.
- **Create:** prompts for optional parent ID plus title, description, priority, and importance.
- **Update:** prompts for an Objective ID, loads current values as defaults, and updates title, description, priority, and importance.
- **Delete:** prompts for an Objective ID and recursively deletes it without an additional confirmation prompt.

## Scripts

| Command            | Action                          |
|--------------------|---------------------------------|
| `npm start` / `npm run start` | Start REST API server (port 3000) |
| `npm run dev`                 | Start watched API + Vite dev server concurrently |
| `bash ./dev.sh` / `npm run dev:bash` | Start watched API + Vite dev server via Bash |
| `npm run dev:api`             | Start watched API server only |
| `npm run cli`                 | Launch interactive CLI |
| `npm test`                    | Run Jest test suite |
| `npm run build`               | Compile server TypeScript to `dist/` |
| `cd client && npm run dev`    | Start Vite dev server only (port 5173) |
| `cd client && npm run build`  | Type-check and build the React client |
| `cd client && npm run preview` | Preview the built React client |
