// Shared MCP session binding. The desktop app uses the active builder project's
// saved integration data directly; agents never supply credentials or env vars.
import { app_type, current_project_id, current_page_id, wp_meta } from "@/constants/shared";
import { electronApi } from "@/utils/electronApi";

export function buildMcpProjectPayload(project) {
  const source = project && typeof project === "object" ? project : {};
  return {
    id: source.id ?? null,
    name: String(source.name ?? "").trim() || null,
    app_type: String(source.app_type ?? "").trim() || null,
    postType:
      String(source.wp_meta?.post_type ?? source.currentEditingPage?.post_type ?? "").trim() ||
      "page",
    currentPageId: localStorage.getItem(current_page_id) || null,
    wp_meta: {
      website_url: String(source.wp_meta?.website_url ?? "").trim(),
      username: String(source.wp_meta?.username ?? "").trim(),
      app_password: String(source.wp_meta?.app_password ?? "").trim(),
    },
  };
}

// Integration-agnostic summary for UI copy. Only names are returned; no credentials,
// tokens, URLs, or arbitrary meta values are exposed. WordPress is the currently
// saved integration, but future integrations are picked up from integrations/connections.
export function describeProjectIntegrations(project) {
  const source = project && typeof project === "object" ? project : {};
  const connected = [];
  const hasValue = (value) => Boolean(String(value ?? "").trim());

  const add = (name, detail = "") => {
    const label = String(name ?? "").trim();
    if (
      !label ||
      connected.some((item) => item.name.toLowerCase() === label.toLowerCase())
    ) {
      return;
    }
    connected.push({ name: label, detail: String(detail ?? "").trim() });
  };

  const wp = source.wp_meta;
  if (hasValue(wp?.website_url) && hasValue(wp?.username) && hasValue(wp?.app_password)) {
    add("WordPress", `Connected as ${String(wp.username).trim()}`);
  }

  for (const container of [source.integrations, source.connections]) {
    if (Array.isArray(container)) {
      for (const entry of container) {
        if (!entry || typeof entry !== "object") continue;
        add(entry.name ?? entry.provider ?? entry.type ?? entry.id);
      }
    } else if (container && typeof container === "object") {
      for (const [key, value] of Object.entries(container)) {
        if (/wordpress|^wp_/i.test(key)) continue;
        if (value && typeof value === "object") {
          add(value.name ?? value.provider ?? value.type ?? key);
        } else if (hasValue(value)) {
          add(key);
        }
      }
    }
  }

  return {
    appType: String(source.app_type ?? "").trim(),
    connected,
    label: connected.length ? connected.map((item) => item.name).join(", ") : "None saved",
    detail: connected.map((item) => item.detail).filter(Boolean).join(" · "),
  };
}

// Rebind the running MCP session to a project. Safe before the server exists:
// mcp:start starts it when stopped and only retries links for an unchanged session.
export async function syncMcpProject(project) {
  if (!electronApi?.isDesktop || !electronApi?.mcp?.start) return null;
  try {
    return await electronApi.mcp.start(buildMcpProjectPayload(project));
  } catch (error) {
    console.warn("[MCP] Could not bind the active project:", error?.message || error);
    return null;
  }
}

// Apply a project as the active builder project and rebind MCP to it.
// Used by the agent-facing project.open renderer operation.
export function activateProjectLocally(project) {
  const source = project && typeof project === "object" ? project : {};
  const id = source.id ?? null;
  if (id == null) throw new Error("Project has no id.");
  localStorage.setItem(current_project_id, String(id));
  localStorage.setItem(app_type, String(source.app_type || "normal"));
  localStorage.setItem(current_page_id, String(source.app_type === "wordpress" ? "" : "index"));
  if (source.app_type === "wordpress" && source.wp_meta) {
    localStorage.setItem(wp_meta, JSON.stringify(source.wp_meta));
  } else {
    localStorage.removeItem(wp_meta);
  }
  return buildMcpProjectPayload(source);
}
