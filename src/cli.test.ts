import type { Objective } from "./models/Objective";
import { buildObjectiveTree, formatObjective, toPriority } from "./cli";

const objectives: Objective[] = [
  {
    id: "root-1",
    title: "Root Objective",
    description: "Top-level objective",
    priority: "high",
    importance: "medium",
    childrenIds: ["child-1"]
  },
  {
    id: "child-1",
    title: "Child Objective",
    description: "Nested objective",
    priority: "medium",
    importance: "medium",
    parentId: "root-1",
    childrenIds: ["grandchild-1"]
  },
  {
    id: "grandchild-1",
    title: "Grandchild Objective",
    description: "Leaf objective",
    priority: "low",
    importance: "medium",
    parentId: "child-1",
    childrenIds: []
  }
];

describe("CLI helpers", () => {
  it("renders objectives as an indented tree", () => {
    expect(buildObjectiveTree(objectives)).toEqual([
      "- Root Objective [high] (root-1)",
      "  - Child Objective [medium] (child-1)",
      "    - Grandchild Objective [low] (grandchild-1)"
    ]);
  });

  it("formats a single objective", () => {
    expect(formatObjective(objectives[0])).toBe(
      [
        "ID: root-1",
        "Title: Root Objective",
        "Priority: high",
        "Importance: medium",
        "Description: Top-level objective",
        "Parent: None",
        "Children: child-1"
      ].join("\n")
    );
  });

  it("parses valid priorities", () => {
    expect(toPriority("low")).toBe("low");
    expect(toPriority("medium")).toBe("medium");
    expect(toPriority("high")).toBe("high");
  });

  it("rejects invalid priorities", () => {
    expect(() => toPriority("urgent")).toThrow("Invalid priority");
  });
});
