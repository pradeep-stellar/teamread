import { createApiApp } from "./api/routes";
import { isSetupComplete, requireSetupToken } from "./db";
import { handleIncomingEmail } from "./email";
import { runRssPollJob } from "./rss-poll-job";
import type { Env } from "./env";

const api = createApiApp();

async function triggerCronRssPoll(
  env: Env,
  ctx: ExecutionContext,
): Promise<void> {
  const request = new Request("https://teamread.internal/api/cron/rss-poll", {
    method: "POST",
    headers: env.CRON_SECRET
      ? { Authorization: `Bearer ${env.CRON_SECRET}` }
      : undefined,
  });
  const response = await api.fetch(request, env, ctx);
  if (!response.ok && env.CRON_SECRET) {
    console.error("Cron RSS poll endpoint failed:", response.status);
  }
  if (!env.CRON_SECRET) {
    await runRssPollJob(env);
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const apiPath = url.pathname.replace(/^\/api/, "") || "/";
      const apiRequest = new Request(
        new URL(apiPath + url.search, url.origin),
        request,
      );
      return api.fetch(apiRequest, env, ctx);
    }

    if (url.pathname === "/setup" || url.pathname.startsWith("/setup/")) {
      const complete = await isSetupComplete(env.DB);
      if (complete && !url.pathname.startsWith("/setup/complete")) {
        return Response.redirect(new URL("/", url.origin), 302);
      }
      if (!requireSetupToken(request, env)) {
        return new Response("Setup requires a valid token. Append ?token=YOUR_SETUP_TOKEN", {
          status: 403,
        });
      }
    } else {
      const complete = await isSetupComplete(env.DB);
      if (!complete && !url.pathname.startsWith("/assets/")) {
        const setupUrl = new URL("/setup", url.origin);
        const token = url.searchParams.get("token");
        if (token) setupUrl.searchParams.set("token", token);
        return Response.redirect(setupUrl, 302);
      }
    }

    return env.ASSETS.fetch(request);
  },

  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    await handleIncomingEmail(message, env);
  },

  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(triggerCronRssPoll(env, ctx));
  },
} satisfies ExportedHandler<Env>;

type ForwardableEmailMessage = Parameters<typeof handleIncomingEmail>[0];
