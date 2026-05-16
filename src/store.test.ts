import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  createObjective,
  createObjectiveParent,
  listObjectives,
  reparentObjective,
  unlinkObjective
} from "./store";

describe("store tree mutations", () => {
  const dataFile = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "objectives-store-")),
    "data.json"
  );

  beforeEach(() => {
    process.env.OBJECTIVES_DATA_FILE = dataFile;
    fs.writeFileSync(dataFile, "[]\n", "utf8");
  });

  afterAll(() => {
    delete process.env.OBJECTIVES_DATA_FILE;
  });

  it("creates a new root parent above a root objective", () => {
    const child = createObjective({
      title: "Existing Root",
      description: "root",
      priority: "medium"
    });

    const parent = createObjectiveParent(child.id, {
      title: "New Parent",
      description: "inserted above root",
      priority: "high",
      importance: "medium"
    });

    const objectives = listObjectives();
    const savedParent = objectives.find((objective) => objective.id === parent.id);
    const savedChild = objectives.find((objective) => objective.id === child.id);

    expect(savedParent).toEqual(
      expect.objectContaining({
        id: parent.id,
        childrenIds: [child.id]
      })
    );
    expect(savedParent?.parentId).toBeUndefined();
    expect(savedChild).toEqual(
      expect.objectContaining({
        id: child.id,
        parentId: parent.id,
        childrenIds: []
      })
    );
  });

  it("inserts a new parent between an existing parent and child objective", () => {
    const root = createObjective({
      title: "Root",
      description: "root",
      priority: "low"
    });
    const child = createObjective({
      title: "Child",
      description: "child",
      priority: "medium",
      parentId: root.id
    });

    const inserted = createObjectiveParent(child.id, {
      title: "Inserted Parent",
      description: "middle",
      priority: "high",
      importance: "medium"
    });

    const objectives = listObjectives();
    const savedRoot = objectives.find((objective) => objective.id === root.id);
    const savedInserted = objectives.find((objective) => objective.id === inserted.id);
    const savedChild = objectives.find((objective) => objective.id === child.id);

    expect(savedRoot).toEqual(
      expect.objectContaining({
        id: root.id,
        childrenIds: [inserted.id]
      })
    );
    expect(savedRoot?.parentId).toBeUndefined();
    expect(savedInserted).toEqual(
      expect.objectContaining({
        id: inserted.id,
        parentId: root.id,
        childrenIds: [child.id]
      })
    );
    expect(savedChild).toEqual(
      expect.objectContaining({
        id: child.id,
        parentId: inserted.id,
        childrenIds: []
      })
    );
  });

  it("unlinks a child objective and makes it a root", () => {
    const root = createObjective({
      title: "Root",
      description: "root",
      priority: "high"
    });
    const child = createObjective({
      title: "Child",
      description: "child",
      priority: "medium",
      parentId: root.id
    });

    const unlinked = unlinkObjective(child.id);
    const objectives = listObjectives();
    const savedRoot = objectives.find((objective) => objective.id === root.id);
    const savedChild = objectives.find((objective) => objective.id === child.id);

    expect(unlinked.parentId).toBeUndefined();
    expect(savedRoot?.childrenIds).toEqual([]);
    expect(savedChild?.parentId).toBeUndefined();
  });

  it("reparents an existing root objective under another node", () => {
    const parent = createObjective({
      title: "Parent",
      description: "",
      priority: "high"
    });
    const child = createObjective({
      title: "Moved Child",
      description: "",
      priority: "medium"
    });

    const moved = reparentObjective(child.id, parent.id);
    const objectives = listObjectives();
    const savedParent = objectives.find(
      (objective) => objective.id === parent.id
    );

    expect(moved.parentId).toBe(parent.id);
    expect(savedParent?.childrenIds).toEqual([child.id]);
  });

  it("rejects moving an objective under one of its own descendants", () => {
    const root = createObjective({
      title: "Root",
      description: "",
      priority: "high"
    });
    const child = createObjective({
      title: "Child",
      description: "",
      priority: "medium",
      parentId: root.id
    });

    expect(() => reparentObjective(root.id, child.id)).toThrow(
      "Cannot move an objective under one of its own descendants"
    );
  });
});
