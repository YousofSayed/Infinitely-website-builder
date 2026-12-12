import { useEffect } from "react";

import { current_project_id } from "@/constants/shared";
import { db } from "@/helpers/db";
import { syncMcpProject } from "@/helpers/mcpProject";
import { electronApi } from "@/utils/electronApi";

// Starts the local MCP server as soon as the desktop app loads, with or without
// an active project. When a project is open, its saved integration data is bound
// immediately so remote agents get the real canvas/project context with no input.
export function useMcpAutoStart() {
  useEffect(() => {
    if (!electronApi?.isDesktop || !electronApi?.mcp?.start) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const id = Number(localStorage.getItem(current_project_id)) || null;
        const project = id ? (await db.projects.get(id)) || null : null;
        if (!cancelled) await syncMcpProject(project || {});
      } catch (error) {
        console.warn("[MCP] Auto-start failed:", error?.message || error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);
}
