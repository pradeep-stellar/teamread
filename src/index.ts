import { createApiApp } from "./api/routes";
import { isSetupComplete, requireSetupToken } from "./db";
import { pollRssFeeds } from "./cron";
import { handleIncomingEmail } from "./email";
import type { Env } from "./env";

const api = createApiApp();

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
    ctx.waitUntil(pollRssFeeds(env));
  },
} satisfies ExportedHandler<Env>;

type ForwardableEmailMessage = Parameters<typeof handleIncomingEmail>[0];
