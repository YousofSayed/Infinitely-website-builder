// Shared project-scope guard. MCP requests may name a project, but renderer
// writes are only allowed against the project currently open in Studio.

function numericId(value) {
  if (value === null || value === undefined || value === "") return null;
  const id = Number(value);
  return Number.isFinite(id) ? id : null;
}

export function assertActiveProject(requestedProjectId, activeProjectId) {
  const requested = numericId(requestedProjectId);
  const active = numericId(activeProjectId);
  if (requested !== null && requested !== active) {
    const error = new Error(
      "The requested project is not active in Studio. Switch to it in the builder first.",
    );
    error.code = "PROJECT_NOT_ACTIVE";
    error.details = { requested, active };
    throw error;
  }
  return active;
}
