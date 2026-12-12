import { db } from "@/helpers/db";
import { opfs } from "@/helpers/initOpfs";
import { recoveryDb } from "@/helpers/recoveryDb";

/**
 * How many recovery points are kept for each project. The user asked for a
 * "save or two saves" recovery window, so two prior states plus the live one
 * gives a useful rollback range without growing IndexedDB forever.
 */
const MAX_SNAPSHOTS_PER_PROJECT = 2;

// Only editable project sources are snapshotted. Binary media/screenshots are
// left in OPFS untouched when restoring, so a restore never loses uploaded
// assets that were not part of the saved canvas state.
const TEXT_FILE = /\.(?:html?|css|js|mjs|cjs|json|txt|svg|xml|md|php)$/i;
const MAX_TEXT_FILE_SIZE = 2 * 1024 * 1024;

function hashString(value) {
  let hash = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function projectRoot(projectId) {
  // Matches bridge.getProjectRoot(): shared views can override the project
  // root, while normal editor/workspace saves use the canonical project path.
  const sharedRoot =
    typeof self !== "undefined" && self.opfsRoot ? self.opfsRoot : "";
  return sharedRoot || `projects/project-${projectId}`;
}

async function readEditableFiles(projectId) {
  const root = projectRoot(projectId);

  let handles;
  try {
    const folder = await opfs.getFolder(root);
    if (
      typeof folder?.exists === "function" &&
      !(await folder.exists())
    ) {
      return [];
    }
    handles = await opfs.getAllFiles(root, { recursive: true });
  } catch {
    // A brand-new project may not have its OPFS tree yet.
    return [];
  }

  const files = [];

  for (const handle of handles) {
    const path = String(handle.path || "");
    const relative = path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;

    if (!relative || !TEXT_FILE.test(relative)) continue;

    try {
      const size = await handle.getSize();
      if (size > MAX_TEXT_FILE_SIZE) continue;
      files.push({ path: relative, content: await handle.text() });
    } catch (error) {
      console.warn("Skipping recovery file:", relative, error);
    }
  }

  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function snapshotFingerprint(data, files) {
  const parts = [JSON.stringify(data || {})];
  for (const file of files) {
    parts.push(`${file.path}:${file.content.length}:${hashString(file.content)}`);
  }
  return hashString(parts.join("\n"));
}

/**
 * Store the state just before a save overwrites it. Repeated saves with no real
 * change are ignored, so autosave does not fill the panel with duplicates.
 *
 * @param {{ projectId: number, data?: object, reason?: string }} options
 */
export async function createRecoverySnapshot({
  projectId,
  data,
  reason = "save",
}) {
  const id = Number(projectId);
  if (!Number.isFinite(id)) return null;

  const projectData = data || (await db.projects.get(id));
  if (!projectData) return null;

  const files = await readEditableFiles(id);
  const fingerprint = snapshotFingerprint(projectData, files);

  const latest = await recoveryDb.snapshots
    .where("projectId")
    .equals(id)
    .last();
  if (latest?.fingerprint === fingerprint) return null;

  const createdAt = Date.now();
  const snapshotId = await recoveryDb.snapshots.add({
    projectId: id,
    createdAt,
    reason,
    fingerprint,
    // Dexie structured-clones on write; a shallow copy keeps callers from
    // accidentally mutating the snapshot before the write completes.
    data: { ...projectData },
    files,
  });

  const all = await recoveryDb.snapshots
    .where("projectId")
    .equals(id)
    .sortBy("createdAt");
  const overflow = all.slice(
    0,
    Math.max(0, all.length - MAX_SNAPSHOTS_PER_PROJECT),
  );
  if (overflow.length) {
    await recoveryDb.snapshots.bulkDelete(overflow.map((item) => item.id));
  }

  return snapshotId;
}

export async function listRecoverySnapshots(projectId) {
  const id = Number(projectId);
  if (!Number.isFinite(id)) return [];

  const items = await recoveryDb.snapshots.where("projectId").equals(id).toArray();
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteRecoverySnapshot(snapshotId) {
  const id = Number(snapshotId);
  if (!Number.isFinite(id)) return;
  await recoveryDb.snapshots.delete(id);
}

export async function deleteProjectRecoveries(projectId) {
  const id = Number(projectId);
  if (!Number.isFinite(id)) return;
  await recoveryDb.snapshots.where("projectId").equals(id).delete();
}

/**
 * Restore a recovery point into the local project. Only the files captured in
 * the snapshot are written back; other OPFS files (media, screenshots, files
 * added later) stay in place.
 *
 * @param {number} snapshotId
 */
export async function restoreRecoverySnapshot(snapshotId) {
  const id = Number(snapshotId);
  const snapshot = await recoveryDb.snapshots.get(id);
  if (!snapshot) throw new Error("This recovery point no longer exists.");

  const projectId = Number(snapshot.projectId);
  if (!Number.isFinite(projectId)) throw new Error("Invalid recovery point.");

  // Preserve the state being replaced so a restore can itself be undone.
  try {
    await createRecoverySnapshot({
      projectId,
      reason: "before-restore",
    });
  } catch (error) {
    console.warn("Pre-restore recovery snapshot skipped:", error);
  }

  const root = projectRoot(projectId);
  const files = Array.isArray(snapshot.files) ? snapshot.files : [];

  for (const file of files) {
    const path = `${root}/${file.path}`;
    const handle = await opfs.getFile(path);
    const exists =
      typeof handle?.exists === "function" ? await handle.exists() : false;

    if (exists) {
      await opfs.writeFiles([{ path, content: file.content }]);
    } else {
      await opfs.createFile(path, file.content);
    }
  }

  const { id: _ignoredId, ...data } = snapshot.data || {};
  await db.projects.update(projectId, data);

  return { projectId, restoredFiles: files.length };
}
