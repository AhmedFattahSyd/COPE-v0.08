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
  importance?: Priority;
  parentId?: string;
}

export interface ObjectiveUpdate {
  title: string;
  description: string;
  priority: Priority;
  importance: Priority;
}

export function isPriority(value: unknown): value is Priority {
  return typeof value === "string" && PRIORITIES.includes(value as Priority);
}
