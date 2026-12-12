import { electronApi } from "@/utils/electronApi";

// Renderer side of the device tools. The main process owns the file system,
// the command allow-list and the approval-sensitive workspace boundary.

const bridge = () => electronApi?.devtools ?? null;

export const isDevtoolsAvailable = () => bridge() !== null;

function unwrap(error) {
  const raw = String(error?.message || error);
  const match = raw.match(
    /^Error invoking remote method ['"][^'"]+['"]:\s*(?:Error:\s*)?([\s\S]*)$/,
  );
  return match ? match[1] : raw;
}

const unavailable = () =>
  "Device tools run in the Infinitely Studio desktop app. They are unavailable in this browser preview.";

export async function getDevtoolsStatus() {
  const api = bridge();
  if (!api) return { error: unavailable() };
  try {
    return await api.status();
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export async function chooseDevtoolsWorkspace() {
  const api = bridge();
  if (!api) return { error: unavailable() };
  try {
    return await api.chooseWorkspace();
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export async function runDevtoolsCommand(payload) {
  const api = bridge();
  if (!api) return { error: unavailable() };
  try {
    return await api.runCommand(payload);
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export async function writeDevtoolsFiles(payload) {
  const api = bridge();
  if (!api) return { error: unavailable() };
  try {
    return await api.writeFiles(payload);
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export async function deleteDevtoolsFiles(payload) {
  const api = bridge();
  if (!api) return { error: unavailable() };
  try {
    return await api.deleteFiles(payload);
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export function onDevtoolsOutput(callback) {
  return bridge()?.onOutput?.(callback) ?? (() => {});
}
