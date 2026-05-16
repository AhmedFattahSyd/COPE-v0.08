import "dotenv/config";
import OpenAI from "openai";
import {
  PRIORITIES,
  type Objective,
  type ObjectiveInput,
  type ObjectiveUpdate
} from "./models/Objective";
import {
  createObjective,
  createObjectiveParent,
  deleteObjective,
  getObjective,
  listObjectives,
  updateObjective
} from "./store";
import {
  appendObsidianNote,
  createObsidianNote,
  listRecentObsidianFiles,
  readObsidianNote,
  searchObsidianVault
} from "./obsidianCli";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  selectedObjectiveId?: string;
}

export interface ChatToolAction {
  name: string;
  result: unknown;
}

export interface ChatResponse {
  reply: string;
  actions: ChatToolAction[];
  objectives: Objective[];
}

type ToolArguments = Record<string, unknown>;

const client = process.env.OPENAI_API_KEY ? new OpenAI() : null;
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1";

const WRITE_TOOL_NAMES = new Set([
  "create_objective",
  "update_objective",
  "delete_objective",
  "insert_parent_objective",
  "obsidian_create_note",
  "obsidian_append_note"
]);

const TOOLS = [
  {
    type: "function" as const,
    name: "list_objectives",
    description: "Return all objectives in the tree.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "get_objective",
    description: "Return a single objective by ID.",
    parameters: {
      type: "object",
      properties: {
        id: { type: "string" }
      },
      required: ["id"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "create_objective",
    description: "Create a root objective or child objective.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        priority: { type: "string", enum: [...PRIORITIES] },
        importance: { type: "string", enum: [...PRIORITIES] },
        parentId: { type: ["string", "null"] }
      },
      required: ["title", "description", "priority", "importance", "parentId"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "update_objective",
    description: "Update objective title, description, and priority.",
    parameters: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        priority: { type: "string", enum: [...PRIORITIES] },
        importance: { type: "string", enum: [...PRIORITIES] }
      },
      required: ["id", "title", "description", "priority", "importance"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "delete_objective",
    description: "Delete an objective and all descendants.",
    parameters: {
      type: "object",
      properties: {
        id: { type: "string" }
      },
      required: ["id"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "insert_parent_objective",
    description: "Insert a new parent above a target objective.",
    parameters: {
      type: "object",
      properties: {
        childId: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        priority: { type: "string", enum: [...PRIORITIES] },
        importance: { type: "string", enum: [...PRIORITIES] }
      },
      required: ["childId", "title", "description", "priority", "importance"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "obsidian_search",
    description:
      "Search the configured Obsidian vault for text. Use this before reading notes when the user asks about vault entries or similar notes.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string" },
        folder: { type: ["string", "null"] }
      },
      required: ["query", "folder"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "obsidian_read_note",
    description:
      "Read a note from the configured Obsidian vault by exact path from the vault root.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string" }
      },
      required: ["path"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "obsidian_list_recent_files",
    description: "List recently opened files in the configured Obsidian vault.",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number" }
      },
      required: ["limit"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "obsidian_create_note",
    description:
      "Create a new note in the configured Obsidian vault. Requires explicit user confirmation.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string" },
        content: { type: "string" },
        overwrite: { type: "boolean" }
      },
      required: ["path", "content", "overwrite"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function" as const,
    name: "obsidian_append_note",
    description:
      "Append content to an existing note in the configured Obsidian vault. Requires explicit user confirmation.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string" },
        content: { type: "string" }
      },
      required: ["path", "content"],
      additionalProperties: false
    },
    strict: true
  }
];

function latestUserMessage(messages: ChatMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") {
      return messages[index].content;
    }
  }
  return "";
}

function canMutateStore(message: string): boolean {
  return /\b(go ahead|modify|change|update|create|add|insert|delete|remove|apply|save)\b/i.test(
    message
  );
}

function parseArguments(rawArguments: string): ToolArguments {
  return JSON.parse(rawArguments || "{}") as ToolArguments;
}

function toObjectiveInput(args: ToolArguments): ObjectiveInput {
  return {
    title: String(args.title ?? ""),
    description: String(args.description ?? ""),
    priority: args.priority as ObjectiveInput["priority"],
    importance: args.importance as ObjectiveInput["importance"],
    parentId:
      typeof args.parentId === "string" && args.parentId.trim()
        ? args.parentId
        : undefined
  };
}

function toObjectiveUpdate(args: ToolArguments): ObjectiveUpdate {
  return {
    title: String(args.title ?? ""),
    description: String(args.description ?? ""),
    priority: args.priority as ObjectiveUpdate["priority"],
    importance: args.importance as ObjectiveUpdate["importance"]
  };
}

async function executeTool(
  name: string,
  args: ToolArguments,
  allowMutations: boolean
): Promise<unknown> {
  if (WRITE_TOOL_NAMES.has(name) && !allowMutations) {
    return {
      error:
        "Write operation blocked. Ask the user to explicitly confirm tree modifications first."
    };
  }

  switch (name) {
    case "list_objectives":
      return listObjectives();
    case "get_objective":
      return getObjective(String(args.id ?? ""));
    case "create_objective":
      return createObjective(toObjectiveInput(args));
    case "update_objective":
      return updateObjective(String(args.id ?? ""), toObjectiveUpdate(args));
    case "delete_objective":
      deleteObjective(String(args.id ?? ""));
      return { deletedId: String(args.id ?? "") };
    case "insert_parent_objective":
      return createObjectiveParent(
        String(args.childId ?? ""),
        toObjectiveUpdate(args)
      );
    case "obsidian_search":
      return await searchObsidianVault(
        String(args.query ?? ""),
        typeof args.folder === "string" ? args.folder : undefined
      );
    case "obsidian_read_note":
      return await readObsidianNote(String(args.path ?? ""));
    case "obsidian_list_recent_files":
      return await listRecentObsidianFiles(Number(args.limit ?? 10));
    case "obsidian_create_note":
      return await createObsidianNote(
        String(args.path ?? ""),
        String(args.content ?? ""),
        Boolean(args.overwrite)
      );
    case "obsidian_append_note":
      return await appendObsidianNote(
        String(args.path ?? ""),
        String(args.content ?? "")
      );
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

function buildInput(messages: ChatMessage[], selectedObjectiveId?: string) {
  const selectedObjective = selectedObjectiveId
    ? (() => {
        try {
          return getObjective(selectedObjectiveId);
        } catch {
          return undefined;
        }
      })()
    : undefined;
  const selectedObjectiveContext = selectedObjective
    ? [
        `Currently selected objective ID: ${selectedObjective.id}`,
        `Currently selected objective title: ${selectedObjective.title}`,
        `Currently selected objective description: ${
          selectedObjective.description || "(empty)"
        }`,
        `Currently selected objective priority: ${selectedObjective.priority}`,
        `Currently selected objective importance: ${selectedObjective.importance}`,
        `Currently selected objective parentId: ${
          selectedObjective.parentId ?? "(root)"
        }`
      ].join("\n")
    : selectedObjectiveId
      ? `Currently selected objective ID: ${selectedObjectiveId}, but it was not found in the store.`
      : "No objective is currently selected.";

  const context = [
    "You are an expert planning assistant embedded in an Objectives tree app.",
    "Discuss the current objective tree, suggest objectives, and use tools when useful.",
    "The currently selected objective context below is authoritative. If older chat history mentions a different selected objective, ignore the older selection.",
    "Tree semantics: a root objective is ONLY an objective with no parentId. Never call a node a root if it has parentId set.",
    "Tree semantics: a parent objective explains WHY the child objective matters; children objectives explain HOW to achieve the parent objective.",
    "When the user asks for root objectives, use list_objectives and filter to objectives where parentId is missing/null, then answer from that filtered set only.",
    "Do not call write tools unless the user's latest message explicitly asks to modify the tree/store.",
    "Use Obsidian tools only when the user asks about their vault, notes, entries, Obsidian, or related personal knowledge.",
    "For Obsidian similarity requests, inspect the selected objective, generate focused search queries from its title and description, search the vault, read only the most relevant notes, then cite note paths in the answer.",
    "Prefer obsidian_search before obsidian_read_note. Keep note reads narrow and avoid dumping entire note contents back to the user.",
    "Do not call Obsidian write tools unless the user's latest message explicitly asks to create, append, save, or apply note changes.",
    "If write tools are blocked, ask for explicit confirmation in plain language.",
    selectedObjectiveContext
  ].join("\n");

  return [
    {
      role: "system" as const,
      content: context
    },
    ...messages.map((message) => ({
      role: message.role,
      content: message.content
    }))
  ];
}

export async function runObjectiveChat(request: ChatRequest): Promise<ChatResponse> {
  if (!client) {
    return {
      reply:
        "OPENAI_API_KEY is not set. Create a .env file from .env.example and restart the API server.",
      actions: [],
      objectives: listObjectives()
    };
  }

  const allowMutations = canMutateStore(latestUserMessage(request.messages));
  const actions: ChatToolAction[] = [];

  let response = await client.responses.create({
    model: MODEL,
    input: buildInput(request.messages, request.selectedObjectiveId),
    tools: TOOLS
  });

  for (let step = 0; step < 8; step += 1) {
    const functionCalls = response.output.filter(
      (item) => item.type === "function_call"
    );

    if (functionCalls.length === 0) {
      break;
    }

    const toolOutputs = await Promise.all(
      functionCalls.map(async (call) => {
        let result: unknown;
        try {
          result = await executeTool(
            call.name,
            parseArguments(call.arguments),
            allowMutations
          );
        } catch (error) {
          result = {
            error: error instanceof Error ? error.message : String(error)
          };
        }
        actions.push({ name: call.name, result });
        return {
          type: "function_call_output" as const,
          call_id: call.call_id,
          output: JSON.stringify(result)
        };
      })
    );

    response = await client.responses.create({
      model: MODEL,
      previous_response_id: response.id,
      input: toolOutputs,
      tools: TOOLS
    });
  }

  return {
    reply: response.output_text || "Done.",
    actions,
    objectives: listObjectives()
  };
}
