export const PRIORITIES = [
  "very low",
  "low",
  "medium",
  "high",
  "very high"
] as const;

export type Priority = (typeof PRIORITIES)[number];

export interface Objective {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  importance: Priority;
  parentId?: string;
  childrenIds: string[];
}

export interface ObjectiveInput {
  title: string;
  description: string;
  priority: Priority;
  importance: Priority;
  parentId?: string;
}

export interface ObjectiveUpdate {
  title: string;
  description: string;
  priority: Priority;
  importance: Priority;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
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

export interface ObsidianConnectionResult {
  ok: boolean;
  message: string;
  output?: string;
}

export function compareObjectivesByPriority(a: Objective, b: Objective): number {
  const priorityDelta =
    PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority);
  return priorityDelta || a.title.localeCompare(b.title);
}
