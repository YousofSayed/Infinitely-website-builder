// Temporary whole-project live preview links for normal builder projects.
// The desktop main process owns the static server and tunnel; MCP only sees a
// sanitized public URL and page list. There is no token to leak or accept.
import { z } from "zod";
import { jsonResult, withToolErrors } from "./util.js";

const SHARE_BRIDGE_KEY = "__INFINITY_MCP_SHARE_BRIDGE__";

function shareBridge() {
  const bridge = globalThis[SHARE_BRIDGE_KEY];
  if (!bridge || typeof bridge.getLink !== "function" || typeof bridge.status !== "function") {
    throw new Error(
      "Desktop live-share bridge is unavailable. Open the project in Infinitely Studio so the local preview server can start.",
    );
  }
  return bridge;
}

function publicStatus(value) {
  const status = value || {};
  return {
    running: Boolean(status.running),
    url: status.url || "",
    projectId: status.projectId ?? null,
    projectName: status.projectName || "",
    pages: Array.isArray(status.pages) ? status.pages.slice(0, 200) : [],
    pageCount: Number(status.pageCount) || 0,
    ready: Boolean(status.ready),
    readyAt: status.readyAt || null,
    refreshedAt: status.refreshedAt || null,
    temporary: true,
    error: status.error || "",
  };
}

// The shared canonical registry (src/shared/agent/registry.js) is the one
// registrar: definitions are stored once and materialized on the MCP SDK
// server in a single loop by server.js (error wrapping included).
const register = (toolRegistry, name, description, inputSchema, handler, meta) =>
  toolRegistry.registerTool({ name, description, inputSchema, execute: handler, meta });

export function registerShareTools(toolRegistry) {
  register(
    toolRegistry,
    "inf_project_share",
    "Create (or reuse) a temporary public HTTPS link that serves the active normal project's whole static site: every generated page is navigable from a small page switcher. No credentials, no terminal, no token in the URL. Saving in the builder refreshes the same URL in place; the link rotates only when the app restarts or when refresh:true is passed. Do not use for WordPress projects; use the deploy tools there.",
    z
      .object({
        refresh: z.boolean().optional(),
        reason: z.string().max(500).optional(),
      })
      .strict(),
    async (args) => {
      const status = publicStatus(await shareBridge().getLink({ refresh: args.refresh === true }));
      return jsonResult({
        ok: Boolean(status.running && status.url),
        ...status,
        note: status.running
          ? "Whole-project live preview is public while Infinitely Studio stays open. Share the URL as-is; it contains no token. Builder saves update this same URL in place; re-run with refresh:true only to rotate it."
          : "The live preview did not become ready. Report the error exactly; do not substitute generated files or manual copying.",
      });
    },
  );

  register(
    toolRegistry,
    "inf_project_share_status",
    "Read-only status of the current temporary whole-project live preview link, with no token and no server changes. Use inf_project_share to create one.",
    z.object({}).strict(),
    async () => {
      const status = publicStatus(await shareBridge().status());
      return jsonResult({
        ...status,
        note: status.running
          ? "Live preview is active and is refreshed in place after builder saves. The URL is intentionally public and has no token."
          : "No live preview is active for this project.",
      });
    },
  );
}
