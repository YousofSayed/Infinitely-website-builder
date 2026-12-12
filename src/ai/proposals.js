import { applyCss, applyOps, describeOps } from "@/ai/canvas";
import { FEATURES } from "@/ai/features";
import { getCustomKind } from "@/ai/registry";

/**
 * A change record an agent applies immediately through the shared apply path
 * (no review card - the old proposal/review UI was intentionally removed and
 * must not be reintroduced). This module is the ONE low-level apply engine
 * both agents share:
 *
 * - the in-app AI's `applyChange` (src/ai/toolbox.js) routes canvas/css/js/
 *   file/feature/custom changes through {@link applyProposal};
 * - the MCP agent's `editor.proposeChanges` / `editor.applyChanges`
 *   (src/desktop/mcpRendererBridge.js) stages and applies the same records.
 *
 * The record carries what a caller needs for evidence/audit (`status`,
 * `error`, `record`) - there is no user-facing undo surface; the editor's own
 * undo remains available to the user.
 */

// GrapesJS fuses undo entries created in the same tick. Waiting one tick before applying keeps a
// proposal's changes in their own undo group, so Undo can never touch the user's earlier edits.
const nextTick = () => new Promise((resolve) => setTimeout(resolve, 0));

let counter = 0;
const nextId = () => `p${Date.now().toString(36)}${(counter++).toString(36)}`;

/**
 * The change kinds the apply engine understands.
 *
 * - `canvas` / `css` / `js` manipulate the open page (bound to the page they
 *   were prepared on via {@link applyProposal}'s page check).
 * - `file` writes a project file (guarded against builder-generated paths at
 *   both the transport and execution layers).
 * - Feature kinds (`theme`, `wp_query`, `wp_condition`, `interaction`,
 *   `motion`) and `custom:<tool>` kinds execute the matching feature/tool
 *   `apply` from {@link FEATURES} / the shared tool registry.
 *
 * @typedef {"canvas"|"css"|"js"|"file"|string} ProposalKind
 */

/**
 * @typedef {Object} Proposal
 * @property {string} id Stable unique id (`p<timestamp><counter>`).
 * @property {ProposalKind} kind What kind of change this is.
 * @property {string} title Short human title (max 120 chars).
 * @property {string} summary One-two sentence explanation (max 600 chars).
 * @property {"pending"|"applied"|"failed"} status Apply lifecycle. `failed`
 *   keeps `error`; nothing was persisted for kinds that threw before writing.
 * @property {string[]} warnings Risk lines attached by the caller.
 * @property {string[]} lines Human bullet lines describing the change.
 * @property {any} data The validated payload (kind-specific shape).
 * @property {any} record Kind-specific result filled by {@link applyProposal}
 *   (undo stack spans for canvas/css, `{path, previous}` for js/file, the
 *   feature/tool's own undo record otherwise). `null` until applied.
 * @property {string} error Failure message when `status` is `"failed"`.
 * @property {string} [pageId] Page the change was prepared on (page-bound
 *   kinds are refused on a different page).
 */

/**
 * Create a pending change record.
 *
 * @param {Object} spec The change description.
 * @param {ProposalKind} spec.kind The change kind.
 * @param {string} [spec.title] Short human title (defaults to "Proposed change").
 * @param {string} [spec.summary] One-two sentence explanation.
 * @param {any} spec.data Kind-specific payload consumed by {@link applyProposal}.
 * @param {string[]} [spec.warnings] Risk lines (max enforced by callers).
 * @param {string[]} [spec.lines] Human bullet lines describing the change.
 * @param {object} [spec.extra] Extra fields merged onto the record (e.g. `pageId`).
 * @returns {Proposal} A fresh `pending` record; call {@link applyProposal} to apply it.
 *
 * @example
 * const proposal = createProposal({
 *   kind: "file",
 *   title: "Update hero script",
 *   data: { path: "js/index.js", before, after },
 * });
 * const applied = await applyProposal(proposal, env);
 */
export function createProposal({ kind, title, summary, data, warnings = [], lines = [], extra = {} }) {
  return {
    id: nextId(),
    kind,
    title: String(title || "Proposed change").slice(0, 120),
    summary: String(summary || "").slice(0, 600),
    status: "pending", // pending | applied | failed
    warnings,
    lines,
    data,
    record: null,
    error: "",
    ...extra,
  };
}

// Proposals that change the open page. They are bound to the page they were made on.
const PAGE_BOUND = new Set(["canvas", "css", "js", "interaction", "motion"]);

/**
 * Apply a change record through the builder's own paths.
 *
 * Dispatch by kind: canvas ops / CSS via the GrapesJS canvas, js/file via the
 * guarded {@link import("@/ai/env").createAiEnv|env.writeProjectFile}, feature
 * kinds via `FEATURES[kind].apply`, custom tool kinds via the tool registry's
 * `apply`. After a successful apply, canvas/feature changes are persisted
 * through `env.editor.store()` - the same call the builder UI and the MCP
 * renderer bridge make - so nothing lives only in the canvas.
 *
 * Page-bound kinds are refused when the editor is now on a different page than
 * the one the change was prepared on.
 *
 * @param {Proposal} proposal The record to apply (mutated in place).
 * @param {object} env The AI builder bridge (see src/ai/env.js).
 * @returns {Promise<Proposal>} The same record with `status` `"applied"` or
 *   `"failed"` (and `error` set). Never throws - callers read `status`.
 * @sideeffects Writes to the canvas, OPFS, Dexie project data and (on
 *   WordPress) the inf_config option, depending on the kind.
 */
export async function applyProposal(proposal, env) {
  if (proposal.status === "applied") return proposal;
  try {
    // Never apply a page change to a different page than the one it was prepared for.
    if (PAGE_BOUND.has(proposal.kind) && proposal.pageId) {
      const now = env.getCurrentPageId ? env.getCurrentPageId() : "";
      if (now && now !== proposal.pageId) {
        throw new Error(`This was prepared for the page "${proposal.pageId}", but you are on "${now}" now. Go back to that page and apply it there, or ask the assistant again.`);
      }
    }
    if (env.editor?.infLoading) throw new Error("The page is still loading. Try again in a moment.");
    if (proposal.kind === "canvas" || proposal.kind === "css") await nextTick();
    if (proposal.kind === "canvas") {
      const result = applyOps(env.editor, proposal.data.ops, { normalizeTree: env.normalizeTree });
      if (!result.ok) {
        proposal.record = { stackBefore: result.stackBefore, stackAfter: result.stackAfter };
        throw new Error(result.results.find((item) => !item.ok)?.error || "An operation failed. Earlier steps were applied; use the editor undo.");
      }
      proposal.record = { stackBefore: result.stackBefore, stackAfter: result.stackAfter };
    } else if (proposal.kind === "css") {
      const result = applyCss(env.editor, proposal.data.css, proposal.data.mode);
      proposal.record = { stackBefore: result.stackBefore, stackAfter: result.stackAfter };
    } else if (proposal.kind === "js") {
      const path = proposal.data.path;
      const current = (await env.readProjectFile(path)) ?? "";
      if (current !== proposal.data.before) throw new Error("The page JavaScript changed since this was proposed. Ask the assistant to propose it again.");
      await env.writeProjectFile(path, proposal.data.after);
      proposal.record = { path, previous: current };
    } else if (proposal.kind === "file") {
      const current = await env.readProjectFile(proposal.data.path);
      if (current !== proposal.data.before) throw new Error(`${proposal.data.path} changed since this was proposed. Ask the assistant to propose it again.`);
      await env.writeProjectFile(proposal.data.path, proposal.data.after);
      proposal.record = { path: proposal.data.path, previous: current };
    } else if (FEATURES[proposal.kind]) {
      proposal.record = await FEATURES[proposal.kind].apply(proposal.data, env);
    } else if (getCustomKind(proposal.kind)) {
      proposal.record = await getCustomKind(proposal.kind).apply(proposal.data, env);
    } else {
      throw new Error(`Unknown proposal type: ${proposal.kind}`);
    }
    proposal.status = "applied";
    proposal.error = "";
    // ONE persistence path for the whole ecosystem: the builder's own store -
    // the same call the builder UI (TraitsAside, EditorHeader, commands) and
    // the MCP renderer bridge make after canvas/feature writes. Without it,
    // applied CSS/canvas changes lived only in the canvas and were gone after
    // a reload. js/file proposals write raw OPFS files directly (read at build
    // time), like MCP's project.fileWrite - no store needed.
    const touchesCanvas =
      proposal.kind === "canvas" ||
      proposal.kind === "css" ||
      Boolean(FEATURES[proposal.kind]) ||
      Boolean(getCustomKind(proposal.kind));
    if (touchesCanvas) {
      try {
        await env.editor?.store?.();
      } catch {
        // Storing must never fail the apply; the next manual save still persists.
      }
    }
  } catch (error) {
    proposal.status = "failed";
    proposal.error = String(error?.message || error);
  }
  return proposal;
}

/**
 * Describe canvas operations in human-readable lines (shared by both agents'
 * change summaries).
 *
 * @param {object} editor The GrapesJS editor instance.
 * @param {Array<object>} ops The canvas operations to describe.
 * @returns {string[]} One line per operation.
 */
export function describeCanvasOps(editor, ops) {
  return describeOps(editor, ops);
}
