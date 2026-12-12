import { estimateTokens } from "@/ai/text";
import { db } from "@/helpers/db";

// Shared token settings so the Preferences page and the per-message usage panel
// write exactly the same project fields.

export const CONTEXT_POLICIES = [
  { value: "auto", title: "Auto" },
  { value: "safe", title: "Safe (small models)" },
  { value: "full", title: "Full model window" },
];

export const MAX_TOKEN_OPTIONS = [
  { value: "2048", title: "2,048" },
  { value: "4096", title: "4,096" },
  { value: "8192", title: "8,192 (default)" },
  { value: "16384", title: "16,384" },
  { value: "32768", title: "32,768" },
];

export function formatTokens(value) {
  const number = Math.max(0, Math.round(Number(value) || 0));
  return new Intl.NumberFormat().format(number);
}

// Providers do not always report usage. Keep the raw numbers when present and
// mark estimates clearly so the UI never presents a guess as an exact value.
export function displayUsage(usage, text = "") {
  if (usage && (usage.input || usage.output || usage.total)) {
    const input = Math.max(0, Math.round(Number(usage.input) || 0));
    const output = Math.max(0, Math.round(Number(usage.output) || 0));
    const total = Math.max(
      0,
      Math.round(Number(usage.total) || input + output),
    );
    return { input, output, total, estimated: false };
  }
  const estimate = estimateTokens(String(text || ""));
  return { input: 0, output: estimate, total: estimate, estimated: true };
}

export async function getAiSettings(projectId) {
  const project = await db.projects.get(projectId);
  return project?.aiSettings || {};
}

export async function updateAiSettings(projectId, patch) {
  const settings = await getAiSettings(projectId);
  await db.projects.update(projectId, {
    aiSettings: { ...settings, ...patch },
  });
  return { ...settings, ...patch };
}

export function normalizeMaxTokens(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 512) return "";
  return String(Math.min(Math.round(number), 32768));
}
