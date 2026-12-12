import Dexie from "dexie";

/**
 * Recovery snapshots live in their own database so the main `Infinitely`
 * database schema never has to be migrated just to add project history.
 */
const recoveryDb = new Dexie("InfinitelyRecovery");

recoveryDb.version(1).stores({
  // ++id keeps insertion order; [projectId+createdAt] supports "latest N" lookups.
  snapshots: "++id, projectId, createdAt, [projectId+createdAt]",
});

export { recoveryDb };
