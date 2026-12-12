// Project gate: every MCP tool call runs only while a project is open in
// Infinitely Studio and its editor is available. The gate runs BEFORE the tool
// handler, so a blocked call can never read or write project data.
//
// When the desktop renderer is not reachable (a standalone stdio session, no
// builder window), the gate stays out of the way: there is no project to guard
// and the renderer tools already report their own structured error.
import { callRenderer } from "./renderer-tools.js";
import { errorResult } from "./util.js";

// Tools that must keep working with no project open: status, discovery, and the
// project open/create calls the agent uses to recover. Everything else is gated.
export const PROJECT_GATE_BOOTSTRAP_TOOLS = Object.freeze([
  "inf_status",
  "inf_builder_status",
  "inf_get_structure",
  "inf_local_projects",
  "inf_list_projects",
  "inf_project_get_state",
  "inf_project_open",
  "inf_project_create",
  "inf_open_wordpress_project",
  "inf_project_recoveries",
  "inf_list_docs",
  "inf_read_doc",
  "inf_app_reload",
]);

const BOOTSTRAP = new Set(PROJECT_GATE_BOOTSTRAP_TOOLS);

// WordPress page CRUD is needed to bootstrap a WP project that has no pages yet:
// the editor cannot be mounted until a page exists, but these REST tools do not
// need the canvas. They still require an open project (gate below) — only the
// "editor mounted" check is skipped.
export const PROJECT_GATE_OPEN_ONLY_TOOLS = Object.freeze([
  "inf_wp_pages_list",
  "inf_wp_pages_create",
  "inf_wp_pages_delete",
  "inf_wp_pages_select",
  "inf_wp_pages_export",
  "inf_wp_pages_import",
]);

const OPEN_ONLY = new Set(PROJECT_GATE_OPEN_ONLY_TOOLS);

const NOT_OPEN_MESSAGE =
  "No project is open in Infinitely Studio, so this action was blocked and nothing changed. " +
  'Ask the user: "No project is open. Do you want me to open an existing project or create a new one?" ' +
  "Wait for their answer. If they want to open an existing project, call inf_local_projects to list projects, let them choose, then call inf_project_open (confirm:true) with that project (use inf_open_wordpress_project for WordPress projects) and run this tool again. For a WordPress project, opening it lands on the page selector; if design tools are needed, follow up by listing pages with inf_wp_pages_list and mounting one with inf_open_wordpress_project (confirm:true, page=<id or slug>), or create a page with inf_wp_pages_create and mount it. If they want a new project, call inf_project_create (confirm:true) with a name, then run this tool again. Never read or write project data while no project is open. If they say no or it still fails, report it and stop.";

const EDITOR_CLOSED_MESSAGE =
  "A project is open but its editor is not available (the user is not inside the project), so this action was blocked and nothing changed. " +
  'Ask the user: "The project is not open in the editor. Do you want me to open it, or open or create a different project?" ' +
  "Wait for their answer. For a normal project, call inf_project_open (confirm:true) for the same project id, then run this tool again. For a WordPress project, the editor also needs a page: ask whether to mount an existing page or create a new one; list pages with inf_wp_pages_list, then mount one with inf_open_wordpress_project (confirm:true, page=<id or slug>), or create one with inf_wp_pages_create (status 'publish') and then mount it with inf_open_wordpress_project. If they want a different or new project, use inf_local_projects / inf_project_create as above. If it still fails, report it and stop.";

function gateError(code, message, details) {
  const error = new Error(`${code}: ${message}`);
  error.code = code;
  if (details) error.details = details;
  return error;
}

function bridgeReady() {
  const bridge = globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;
  try {
    return Boolean(bridge) && typeof bridge.call === "function" && typeof bridge.isReady === "function" && bridge.isReady() === true;
  } catch {
    return false;
  }
}

async function readProjectState() {
  const outcome = await callRenderer("inf_builder_status", {});
  if (!outcome.ok) return { reachable: false };
  const result = outcome.result && typeof outcome.result === "object" ? outcome.result : {};
  const projectId = result.projectId ?? null;
  // Newer renderers report editorMounted (the canvas is attached to the page).
  // Older ones only report editorReady; never treat a missing field as closed.
  const editorReady =
    typeof result.editorMounted === "boolean"
      ? result.editorMounted
      : Boolean(result.editorReady);
  return { reachable: true, projectId, editorReady, appType: result.appType ?? null };
}

/**
 * Throw a structured error when the tool must not run. The gate never opens a
 * project or an editor by itself: the user stays in control of the app window.
 */
export async function ensureProjectOpen(toolName) {
  const name = String(toolName ?? "");
  if (BOOTSTRAP.has(name)) return { skipped: true, reason: "bootstrap" };
  if (!bridgeReady()) return { skipped: true, reason: "renderer-unavailable" };

  const first = await readProjectState();
  if (!first.reachable) return { skipped: true, reason: "renderer-unavailable" };
  if (first.projectId == null || first.projectId === "") {
    throw gateError("PROJECT_NOT_OPEN", NOT_OPEN_MESSAGE, { tool: name });
  }
  if (first.editorReady) return { projectId: first.projectId };

  // WP page CRUD / selection is a REST bootstrap step (no canvas needed). Allow
  // it once a project is open so an empty WordPress project can create its first
  // page, then mount it with inf_open_wordpress_project.
  if (OPEN_ONLY.has(name)) {
    return { projectId: first.projectId, editorReady: false, reason: "open-only" };
  }

  // The user left the editor (for example the workspace view). Never navigate
  // the app for them: the editor window would open under their hands while
  // they are working somewhere else. The agent must ask first.
  throw gateError("PROJECT_EDITOR_UNAVAILABLE", EDITOR_CLOSED_MESSAGE, {
    tool: name,
    projectId: first.projectId,
  });
}

/**
 * Gate every tool registered on an MCP server instance, including extensions
 * registered after this call. A blocked call returns a structured tool error.
 */
export function installProjectGate(server) {
  if (!server || typeof server.registerTool !== "function") return server;
  if (server.__infinitelyProjectGateInstalled) return server;
  const registerTool = server.registerTool.bind(server);
  server.__infinitelyProjectGateInstalled = true;
  server.registerTool = (name, config, handler) => {
    const guarded =
      typeof handler === "function"
        ? async (...args) => {
            try {
              await ensureProjectOpen(name);
            } catch (error) {
              return errorResult(error);
            }
            return handler(...args);
          }
        : handler;
    return registerTool(name, config, guarded);
  };
  return server;
}
