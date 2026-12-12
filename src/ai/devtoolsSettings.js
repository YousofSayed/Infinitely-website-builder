// User-controlled safety settings for the AI device tools. Stored in localStorage
// (not in a project DB) so they apply to every Infinitely project on this device.

const STORAGE_KEY = "infinitely.devtools.v1";

export const APPROVAL_MODES = [
  {
    value: "ask",
    label: "Ask every time",
    help: "Confirm every terminal command and device file write.",
  },
  {
    value: "project",
    label: "Trust workspace",
    help: "Allow writes inside the device workspace; still ask for terminal commands.",
  },
  {
    value: "autonomous",
    label: "Full autonomy",
    help: "Apply without prompts. The main process still blocks unsafe commands and paths.",
  },
];

const DEFAULTS = {
  approvalMode: "ask",
};

const oneOf = (value, options, fallback) =>
  options.some((option) => option.value === value) ? value : fallback;

export const getDevtoolsSettings = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      approvalMode: oneOf(parsed.approvalMode, APPROVAL_MODES, DEFAULTS.approvalMode),
    };
  } catch {
    return { ...DEFAULTS };
  }
};

export const setDevtoolsSetting = (key, value) => {
  const current = getDevtoolsSettings();
  const next = { ...current, [key]: value };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be disabled; tools still work with the safe defaults.
  }
  return next;
};

const normalizeForCompare = (value) =>
  String(value || "")
    .replace(/\\/g, "/")
    .replace(/\/+$/, "")
    .toLowerCase();

export const isPathInsideWorkspace = (target, workspace) => {
  const raw = String(target || "").trim();
  if (!raw) return true;
  const normalizedTarget = normalizeForCompare(raw);
  const normalizedWorkspace = normalizeForCompare(workspace);
  // Relative paths are resolved against the workspace by the main process.
  if (!/^[a-zA-Z]:/.test(raw) && !raw.startsWith("/")) return true;
  if (!normalizedWorkspace) return false;
  return (
    normalizedTarget === normalizedWorkspace ||
    normalizedTarget.startsWith(`${normalizedWorkspace}/`)
  );
};

/**
 * Ask only when the selected policy requires it.
 * kind: "terminal" | "device"
 */
export const requestApproval = ({ kind, summary, details, path = "", workspace = "" }) => {
  const { approvalMode } = getDevtoolsSettings();
  const insideWorkspace = isPathInsideWorkspace(path, workspace);

  if (approvalMode === "autonomous") return true;
  if (approvalMode === "project" && kind !== "terminal" && insideWorkspace) return true;

  const policyLine =
    approvalMode === "project"
      ? "Your current setting trusts the workspace for file writes, but this action still needs confirmation."
      : "Your current setting asks for approval before this action.";

  return window.confirm(`${summary}\n\n${details}\n\n${policyLine}`);
};
