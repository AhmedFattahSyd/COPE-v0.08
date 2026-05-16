import { input, select } from "@inquirer/prompts";
import { PRIORITIES, type Objective, type Priority } from "./models/Objective";
import {
  createObjective,
  deleteObjective,
  getObjective,
  listObjectives,
  updateObjective
} from "./store";

export function buildObjectiveTree(
  objectives: Objective[],
  parentId?: string,
  depth = 0
): string[] {
  return objectives
    .filter((objective) => objective.parentId === parentId)
    .sort((a, b) => a.title.localeCompare(b.title))
    .flatMap((objective) => [
      `${"  ".repeat(depth)}- ${objective.title} [${objective.priority}] (${objective.id})`,
      ...buildObjectiveTree(objectives, objective.id, depth + 1)
    ]);
}

export function formatObjective(objective: Objective): string {
  return [
    `ID: ${objective.id}`,
    `Title: ${objective.title}`,
    `Priority: ${objective.priority}`,
    `Importance: ${objective.importance}`,
    `Description: ${objective.description}`,
    `Parent: ${objective.parentId ?? "None"}`,
    `Children: ${objective.childrenIds.length ? objective.childrenIds.join(", ") : "None"}`
  ].join("\n");
}

export function toPriority(value: string): Priority {
  if ((PRIORITIES as readonly string[]).includes(value)) {
    return value as Priority;
  }
  throw new Error("Invalid priority");
}

async function promptForObjectiveFields(defaults?: Partial<Objective>) {
  const title = await input({
    message: "Title",
    default: defaults?.title ?? "",
    validate: (value) => (value.trim() ? true : "Title is required")
  });

  const description = await input({
    message: "Description",
    default: defaults?.description ?? ""
  });

  const priority = await select<Priority>({
    message: "Priority",
    choices: PRIORITIES.map((value) => ({
      name: value,
      value
    })),
    default: defaults?.priority ?? "medium"
  });

  const importance = await select<Priority>({
    message: "Importance",
    choices: PRIORITIES.map((value) => ({
      name: value,
      value
    })),
    default: defaults?.importance ?? "medium"
  });

  return {
    title,
    description,
    priority,
    importance
  };
}

async function listTreeView(): Promise<void> {
  const lines = buildObjectiveTree(listObjectives());
  console.log(lines.length ? lines.join("\n") : "No objectives found.");
}

async function viewObjective(): Promise<void> {
  const id = await input({ message: "Objective ID" });
  console.log(formatObjective(getObjective(id.trim())));
}

async function createObjectiveFlow(): Promise<void> {
  const parentId = await input({
    message: "Parent ID (leave blank for root)",
    default: ""
  });
  const fields = await promptForObjectiveFields();
  const objective = createObjective({
    ...fields,
    parentId: parentId.trim() || undefined
  });
  console.log(`Created ${objective.id}`);
}

async function updateObjectiveFlow(): Promise<void> {
  const id = (await input({ message: "Objective ID" })).trim();
  const existing = getObjective(id);
  const fields = await promptForObjectiveFields(existing);
  const updated = updateObjective(id, fields);
  console.log(`Updated ${updated.id}`);
}

async function deleteObjectiveFlow(): Promise<void> {
  const id = (await input({ message: "Objective ID" })).trim();
  deleteObjective(id);
  console.log(`Deleted ${id}`);
}

export async function runCli(): Promise<void> {
  const actions: Record<string, () => Promise<void>> = {
    list: listTreeView,
    view: viewObjective,
    create: createObjectiveFlow,
    update: updateObjectiveFlow,
    delete: deleteObjectiveFlow
  };

  while (true) {
    const action = await select<string>({
      message: "Choose an action",
      choices: [
        { name: "List all", value: "list" },
        { name: "View one", value: "view" },
        { name: "Create", value: "create" },
        { name: "Update", value: "update" },
        { name: "Delete", value: "delete" },
        { name: "Exit", value: "exit" }
      ]
    });

    if (action === "exit") {
      break;
    }

    try {
      await actions[action]();
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
    }

    console.log("");
  }
}

if (require.main === module) {
  runCli().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
