import type { Env } from "./env";
import { runRssPollJob, verifyCronSecret } from "../rss-poll-job";
import { Hono } from "hono";

export function createCronApp(): Hono<{ Bindings: Env }> {
  const cron = new Hono<{ Bindings: Env }>();

  cron.post("/rss-poll", async (c) => {
    if (!verifyCronSecret(c.req.raw, c.env)) {
      return c.json({ error: "Forbidden" }, 403);
    }

    const force = c.req.query("force") === "1";
    const result = await runRssPollJob(c.env, { force });
    return c.json(result);
  });

  return cron;
}
