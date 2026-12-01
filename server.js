import express from "express";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderSignature } from "./lib/signatures.js";
import { renderHome } from "./lib/home.js";

const directory = path.dirname(fileURLToPath(import.meta.url));

export function createApp({
  dataPath = path.join(directory, "animistic_signature.json"),
  templatePath = path.join(directory, "templates", "signature.html"),
  homePath = path.join(directory, "templates", "home.html"),
  publicDirectory = path.join(directory, "public"),
} = {}) {
  const app = express();

  app.get("/", async (req, res, next) => {
    try {
      const [data, template] = await Promise.all([
        readFile(dataPath, "utf8"),
        readFile(homePath, "utf8"),
      ]);
      const { employees } = JSON.parse(data);
      res.set("Cache-Control", "no-store").type("html").send(renderHome(template, employees));
    } catch (error) {
      next(error);
    }
  });

  app.get(["/signatures/:employee", "/:legacyFile.html"], async (req, res, next) => {
    try {
      // Read on each request so edits take effect without restarting the server.
      const { defaults, employees } = JSON.parse(await readFile(dataPath, "utf8"));
      const employee = req.params.employee
        ? Object.hasOwn(employees, req.params.employee) && employees[req.params.employee]
        : Object.values(employees).find(
            (entry) => entry.legacy_path?.toLowerCase() === req.path.toLowerCase(),
          );

      if (!employee) {
        if (req.params.employee) {
          return res.status(404).type("text").send("Signature not found.");
        }
        return next();
      }

      const template = await readFile(templatePath, "utf8");
      const html = renderSignature(template, defaults, employee);
      res.set("Cache-Control", "no-store").type("html").send(html);
    } catch (error) {
      next(error);
    }
  });

  app.use(express.static(publicDirectory));

  app.use((error, req, res, next) => {
    console.error("Unable to render signature:", error.message);
    res.status(500).type("text").send("Unable to load signature. Please try again later.");
  });

  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}
