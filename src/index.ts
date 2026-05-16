import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express from "express";
import {
  getObsidianSettings,
  saveObsidianSettings,
  type ObsidianSettings
} from "./appConfig";
import { runObjectiveChat, type ChatRequest } from "./chatAgent";
import { testObsidianConnection } from "./obsidianCli";
import {
  StoreError,
  createObjective,
  createObjectiveParent,
  deleteObjective,
  getObjective,
  listObjectives,
  reparentObjective,
  unlinkObjective,
  updateObjective
} from "./store";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/objectives", (_req, res) => {
    res.json(listObjectives());
  });

  app.get("/objectives/:id", (req, res, next) => {
    try {
      res.json(getObjective(req.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.post("/objectives", (req, res, next) => {
    try {
      const objective = createObjective(req.body);
      res.status(201).json(objective);
    } catch (error) {
      next(error);
    }
  });

  app.post("/objectives/:id/parent", (req, res, next) => {
    try {
      const objective = createObjectiveParent(req.params.id, req.body);
      res.status(201).json(objective);
    } catch (error) {
      next(error);
    }
  });

  app.post("/objectives/:id/unlink", (req, res, next) => {
    try {
      res.json(unlinkObjective(req.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.post("/objectives/:id/reparent", (req, res, next) => {
    try {
      res.json(reparentObjective(req.params.id, req.body.parentId));
    } catch (error) {
      next(error);
    }
  });

  app.put("/objectives/:id", (req, res, next) => {
    try {
      const objective = updateObjective(req.params.id, req.body);
      res.json(objective);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/objectives/:id", (req, res, next) => {
    try {
      deleteObjective(req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.post("/chat", async (req, res, next) => {
    try {
      const result = await runObjectiveChat(req.body as ChatRequest);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.get("/settings/obsidian", (_req, res, next) => {
    try {
      res.json(getObsidianSettings());
    } catch (error) {
      next(error);
    }
  });

  app.put("/settings/obsidian", (req, res, next) => {
    try {
      res.json(saveObsidianSettings(req.body as ObsidianSettings));
    } catch (error) {
      next(error);
    }
  });

  app.post("/settings/obsidian/test", async (_req, res, next) => {
    try {
      res.json(await testObsidianConnection());
    } catch (error) {
      next(error);
    }
  });

  app.get("/help", (_req, res, next) => {
    try {
      const helpPath = path.resolve(process.cwd(), "docs/help.md");
      res.type("text/markdown").send(fs.readFileSync(helpPath, "utf8"));
    } catch (error) {
      next(error);
    }
  });

  app.use(
    (
      error: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (error instanceof StoreError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }

      const upstreamStatus = (error as { status?: unknown }).status;
      if (typeof upstreamStatus === "number" && error.message) {
        res.status(upstreamStatus).json({ error: error.message });
        return;
      }

      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  );

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(3000, () => {
    console.log("Objectives API listening on http://localhost:3000");
  });
}
