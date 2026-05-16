import fs from "node:fs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import {
  isPriority,
  type Objective,
  type ObjectiveInput,
  type ObjectiveUpdate
} from "./models/Objective";

function getDataFilePath(): string {
  return process.env.OBJECTIVES_DATA_FILE
    ? path.resolve(process.env.OBJECTIVES_DATA_FILE)
    : path.resolve(process.cwd(), "data.json");
}

export class StoreError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400
  ) {
    super(message);
    this.name = "StoreError";
  }
}

function cloneObjective(objective: Objective): Objective {
  return {
    ...objective,
    childrenIds: [...objective.childrenIds]
  };
}

function readRawObjectives(): Objective[] {
  const dataFile = getDataFilePath();

  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, "[]\n", "utf8");
    return [];
  }

  const raw = fs.readFileSync(dataFile, "utf8").trim();
  if (!raw) {
    return [];
  }

  const parsed = JSON.parse(raw) as Objective[];
  const objectives = parsed.map((objective) => ({
    ...objective,
    importance: objective.importance ?? "medium",
    childrenIds: [...(objective.childrenIds ?? [])]
  }));

  assertTreeIntegrity(objectives);
  return objectives;
}

function writeRawObjectives(objectives: Objective[]): void {
  assertTreeIntegrity(objectives);
  fs.writeFileSync(
    getDataFilePath(),
    `${JSON.stringify(objectives, null, 2)}\n`,
    "utf8"
  );
}

function assertTitle(title: unknown): asserts title is string {
  if (typeof title !== "string" || !title.trim()) {
    throw new StoreError("Title is required");
  }
}

function assertDescription(description: unknown): asserts description is string {
  if (typeof description !== "string") {
    throw new StoreError("Description must be a string");
  }
}

function assertPriority(priority: unknown): void {
  if (!isPriority(priority)) {
    throw new StoreError(
      "Priority must be one of: very low, low, medium, high, very high"
    );
  }
}

function normalizeImportance(importance: unknown): Objective["importance"] {
  if (importance === undefined || importance === null || importance === "") {
    return "medium";
  }
  if (!isPriority(importance)) {
    throw new StoreError(
      "Importance must be one of: very low, low, medium, high, very high"
    );
  }
  return importance;
}

function getObjectiveIndex(objectives: Objective[], id: string): number {
  const index = objectives.findIndex((objective) => objective.id === id);
  if (index === -1) {
    throw new StoreError(`Objective ${id} not found`, 404);
  }
  return index;
}

function collectDescendantIds(
  objectivesById: Map<string, Objective>,
  id: string,
  acc: Set<string>
): void {
  const objective = objectivesById.get(id);
  if (!objective || acc.has(id)) {
    return;
  }

  acc.add(id);
  for (const childId of objective.childrenIds) {
    collectDescendantIds(objectivesById, childId, acc);
  }
}

function assertTreeIntegrity(objectives: Objective[]): void {
  const objectivesById = new Map<string, Objective>();

  for (const objective of objectives) {
    if (objectivesById.has(objective.id)) {
      throw new StoreError(`Duplicate objective id detected: ${objective.id}`, 500);
    }
    objectivesById.set(objective.id, objective);
  }

  const referencedChildren = new Set<string>();

  for (const objective of objectives) {
    if (new Set(objective.childrenIds).size !== objective.childrenIds.length) {
      throw new StoreError(`Objective ${objective.id} contains duplicate child IDs`, 500);
    }

    for (const childId of objective.childrenIds) {
      const child = objectivesById.get(childId);
      if (!child) {
        throw new StoreError(
          `Objective ${objective.id} references missing child ${childId}`,
          500
        );
      }
      if (child.parentId !== objective.id) {
        throw new StoreError(
          `Objective ${childId} has parentId ${child.parentId ?? "None"} but is listed under ${objective.id}`,
          500
        );
      }
      if (referencedChildren.has(childId)) {
        throw new StoreError(`Objective ${childId} is linked from multiple parents`, 500);
      }
      referencedChildren.add(childId);
    }

    if (objective.parentId) {
      const parent = objectivesById.get(objective.parentId);
      if (!parent) {
        throw new StoreError(
          `Objective ${objective.id} references missing parent ${objective.parentId}`,
          500
        );
      }
      if (!parent.childrenIds.includes(objective.id)) {
        throw new StoreError(
          `Objective ${objective.id} points to parent ${objective.parentId} but parent does not reference it`,
          500
        );
      }
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();

  function visit(objectiveId: string): void {
    if (visited.has(objectiveId)) {
      return;
    }

    if (visiting.has(objectiveId)) {
      throw new StoreError(`Cycle detected at objective ${objectiveId}`, 500);
    }

    visiting.add(objectiveId);
    const objective = objectivesById.get(objectiveId);
    if (objective) {
      for (const childId of objective.childrenIds) {
        visit(childId);
      }
    }
    visiting.delete(objectiveId);
    visited.add(objectiveId);
  }

  for (const objective of objectives) {
    if (!objective.parentId) {
      visit(objective.id);
    }
  }

  if (visited.size !== objectives.length) {
    throw new StoreError("Tree integrity check failed: one or more nodes are unreachable", 500);
  }
}

export function listObjectives(): Objective[] {
  return readRawObjectives().map(cloneObjective);
}

export function getObjective(id: string): Objective {
  const objective = readRawObjectives().find((entry) => entry.id === id);
  if (!objective) {
    throw new StoreError(`Objective ${id} not found`, 404);
  }
  return cloneObjective(objective);
}

export function createObjective(input: ObjectiveInput): Objective {
  assertTitle(input.title);
  assertDescription(input.description);
  assertPriority(input.priority);
  const importance = normalizeImportance(input.importance);

  const objectives = readRawObjectives();
  const objective: Objective = {
    id: uuidv4(),
    title: input.title.trim(),
    description: input.description,
    priority: input.priority,
    importance,
    parentId: input.parentId,
    childrenIds: []
  };

  if (input.parentId) {
    const parentIndex = getObjectiveIndex(objectives, input.parentId);
    objectives[parentIndex].childrenIds.push(objective.id);
  } else {
    delete objective.parentId;
  }

  objectives.push(objective);
  writeRawObjectives(objectives);
  return cloneObjective(objective);
}

export function updateObjective(id: string, input: ObjectiveUpdate): Objective {
  assertTitle(input.title);
  assertDescription(input.description);
  assertPriority(input.priority);
  const importance = normalizeImportance(input.importance);

  const objectives = readRawObjectives();
  const index = getObjectiveIndex(objectives, id);
  objectives[index] = {
    ...objectives[index],
    title: input.title.trim(),
    description: input.description,
    priority: input.priority,
    importance
  };
  writeRawObjectives(objectives);
  return cloneObjective(objectives[index]);
}

export function createObjectiveParent(childId: string, input: ObjectiveUpdate): Objective {
  assertTitle(input.title);
  assertDescription(input.description);
  assertPriority(input.priority);
  const importance = normalizeImportance(input.importance);

  const objectives = readRawObjectives();
  const childIndex = getObjectiveIndex(objectives, childId);
  const child = objectives[childIndex];
  const newParent: Objective = {
    id: uuidv4(),
    title: input.title.trim(),
    description: input.description,
    priority: input.priority,
    importance,
    parentId: child.parentId,
    childrenIds: [child.id]
  };

  if (child.parentId) {
    const existingParentIndex = getObjectiveIndex(objectives, child.parentId);
    const existingParent = objectives[existingParentIndex];
    objectives[existingParentIndex] = {
      ...existingParent,
      childrenIds: existingParent.childrenIds.map((id) =>
        id === child.id ? newParent.id : id
      )
    };
  } else {
    delete newParent.parentId;
  }

  objectives[childIndex] = {
    ...child,
    parentId: newParent.id
  };
  objectives.push(newParent);
  writeRawObjectives(objectives);
  return cloneObjective(newParent);
}

export function unlinkObjective(id: string): Objective {
  const objectives = readRawObjectives();
  const index = getObjectiveIndex(objectives, id);
  const objective = objectives[index];

  if (!objective.parentId) {
    return cloneObjective(objective);
  }

  const parentIndex = getObjectiveIndex(objectives, objective.parentId);
  objectives[parentIndex] = {
    ...objectives[parentIndex],
    childrenIds: objectives[parentIndex].childrenIds.filter(
      (childId) => childId !== id
    )
  };
  objectives[index] = {
    ...objective
  };
  delete objectives[index].parentId;

  writeRawObjectives(objectives);
  return cloneObjective(objectives[index]);
}

export function reparentObjective(id: string, parentId: string): Objective {
  if (id === parentId) {
    throw new StoreError("An objective cannot be its own child");
  }

  const objectives = readRawObjectives();
  const childIndex = getObjectiveIndex(objectives, id);
  const newParentIndex = getObjectiveIndex(objectives, parentId);
  const child = objectives[childIndex];
  const newParent = objectives[newParentIndex];

  if (child.parentId === newParent.id) {
    return cloneObjective(child);
  }

  const objectivesById = new Map(
    objectives.map((objective) => [objective.id, objective])
  );
  const descendants = new Set<string>();
  collectDescendantIds(objectivesById, child.id, descendants);
  if (descendants.has(newParent.id)) {
    throw new StoreError(
      "Cannot move an objective under one of its own descendants"
    );
  }

  if (child.parentId) {
    const oldParentIndex = getObjectiveIndex(objectives, child.parentId);
    objectives[oldParentIndex] = {
      ...objectives[oldParentIndex],
      childrenIds: objectives[oldParentIndex].childrenIds.filter(
        (childId) => childId !== child.id
      )
    };
  }

  objectives[newParentIndex] = {
    ...newParent,
    childrenIds: newParent.childrenIds.includes(child.id)
      ? newParent.childrenIds
      : [...newParent.childrenIds, child.id]
  };
  objectives[childIndex] = {
    ...child,
    parentId: newParent.id
  };

  writeRawObjectives(objectives);
  return cloneObjective(objectives[childIndex]);
}

export function deleteObjective(id: string): void {
  const objectives = readRawObjectives();
  const objectivesById = new Map(objectives.map((objective) => [objective.id, objective]));
  const objective = objectivesById.get(id);
  if (!objective) {
    throw new StoreError(`Objective ${id} not found`, 404);
  }

  const idsToDelete = new Set<string>();
  collectDescendantIds(objectivesById, id, idsToDelete);

  const remaining = objectives
    .filter((entry) => !idsToDelete.has(entry.id))
    .map((entry) => ({
      ...entry,
      childrenIds: entry.childrenIds.filter((childId) => !idsToDelete.has(childId))
    }));

  if (objective.parentId) {
    const parentIndex = remaining.findIndex((entry) => entry.id === objective.parentId);
    if (parentIndex !== -1) {
      remaining[parentIndex].childrenIds = remaining[parentIndex].childrenIds.filter(
        (childId) => childId !== id
      );
    }
  }

  writeRawObjectives(remaining);
}
