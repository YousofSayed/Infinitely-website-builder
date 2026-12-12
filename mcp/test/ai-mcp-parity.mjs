// Regression: the in-app AI must act through the SAME renderer bridge the MCP
// agent uses, so both agents share one guarded implementation instead of two
// drifting ones.
//
// 1. PARITY: src/ai/toolbox.js must import the renderer bridge (the module the
//    MCP agent dispatches through) and expose it to the model as tools.
// 2. DISCOVERY: the model can list every shared op (mcp_bridge_capabilities)
//    before calling one.
// 3. DISPATCH: mcp_bridge_call goes through rendererBridge.call() - the exact
//    entry point MCP uses - so mutations stay serialized with MCP calls and
//    every bridge guard (project scope, tailwind/architecture, redaction)
//    applies to AI calls too.
// 4. SAFETY: app.reload must never be callable from the AI (a silent hard
//    reload would throw away the user's session state).
// 5. RESULTS: bridge results pass through the same redact() used by every
//    other AI tool, so secrets never reach the model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const toolbox = source("src/ai/toolbox.js");
const bridge = source("src/desktop/mcpRendererBridge.js");

// 1. The AI toolbox routes through the MCP renderer bridge.
assert.match(
  toolbox,
  /import mcpRendererBridge, \{ MUTATING_OPS, OP_ALIASES \} from "@\/desktop\/mcpRendererBridge"/,
  "The AI toolbox must dispatch through the MCP renderer bridge module.",
);

// 2. Discovery tool: the model can enumerate the shared ops.
assert.match(
  toolbox,
  /name: "mcp_bridge_capabilities"/,
  "The AI must be able to list the shared renderer operations.",
);

// 3. The call tool goes through the bridge's call() - the MCP dispatch entry.
assert.match(
  toolbox,
  /mcpRendererBridge\.call\(op, params/,
  "AI bridge calls must use rendererBridge.call(), the exact MCP dispatch entry.",
);
assert.match(
  bridge,
  /const rendererBridge = Object\.freeze\(\{\s*call:/,
  "The renderer bridge must expose a frozen call() entry point.",
);

// 4. A hard reload can never be triggered by the AI.
assert.match(
  toolbox,
  /app\.reload is not available to the assistant/,
  "mcp_bridge_call must refuse app.reload so the AI cannot hard-reload the app.",
);

// 4b. The in-app AI is the same agent as MCP: mutating ops are allowed through
//     mcp_bridge_call with confirm granted by the chat request. There is no
//     proposal/Apply-Card stage any more.
assert.match(
  toolbox,
  /import mcpRendererBridge, \{ MUTATING_OPS, OP_ALIASES \} from "@\/desktop\/mcpRendererBridge"/,
  "The AI must classify ops with the bridge's own MUTATING_OPS/OP_ALIASES tables.",
);
assert.match(
  toolbox,
  /const canonical = OP_ALIASES\[op\] \|\| op;/,
  "AI bridge calls must be classified by canonical op name (aliases included).",
);
assert.match(
  toolbox,
  /if \(MUTATING_OPS\.has\(canonical\)\) \{\s*\n\s*params = \{ confirm: true, \.\.\.params \};/,
  "mcp_bridge_call must grant confirm:true for mutating ops (same contract as the MCP agent).",
);
assert.match(
  toolbox,
  /const runBridge = async \(op, params = \{\}\) => \{/,
  "Change tools must apply through one shared bridge helper.",
);
assert.match(
  toolbox,
  /runBridge\("editor\.applyChanges", \{/,
  "Canvas/CSS changes must apply through the shared editor.applyChanges op.",
);
assert.match(
  toolbox,
  /runBridge\("builder\.featureApply", \{/,
  "Builder features must apply through the shared builder.featureApply op (WordPress inf_config sync included).",
);
assert.doesNotMatch(
  toolbox,
  /status: "pending_user_approval"/,
  "The AI must not stage changes for approval anymore.",
);

// 4c. deadlineMs is an absolute epoch-ms deadline on the bridge; a duration
//     would expire every call instantly ("EXPIRED" on the first call).
assert.match(
  toolbox,
  /deadlineMs: Date\.now\(\) \+ 60000/,
  "mcp_bridge_call must send an absolute epoch deadline, not a duration.",
);
const mainBridge = source("desktop/utils/mcp-renderer-bridge.cjs");
assert.match(
  mainBridge,
  /const deadlineMs = Date\.now\(\) \+ timeoutMs;/,
  "The MCP IPC path must keep sending an absolute epoch deadline.",
);

// 5. Bridge results are redacted before they reach the model.
assert.match(
  toolbox,
  /return OK\(redact\(result\)\);/,
  "mcp_bridge_call results must pass through redact().",
);

// 6. The bridge capabilities the AI sees are the real MCP renderer capabilities.
assert.match(
  bridge,
  /capabilities: \(\) => \[\.\.\.MCP_RENDERER_CAPABILITIES\]/,
  "rendererBridge.capabilities() must report the real MCP renderer capabilities.",
);

// 7. Shared registries: a tool or skill registered once in the AI (src/ai/api.js)
//    is reachable from MCP through the same renderer registries - no second
//    registration, no drift.
const capabilitiesJson = source("mcp/src/editor-capabilities.json");
assert.match(
  bridge,
  /import \{ getRegisteredTool, listTools \} from "@\/ai\/registry"/,
  "The bridge must read the AI tool registry (single source of truth).",
);
assert.match(
  bridge,
  /"ai\.toolsList": \(\) => \(\{/,
  "MCP must be able to list the AI's registered custom tools.",
);
assert.match(
  bridge,
  /"ai\.toolsRun": async \(params, ctx\) => \{/,
  "MCP must be able to run AI custom tools through the guarded context.",
);
assert.match(
  bridge,
  /"ai\.skillsList": \(\) => \{/,
  "MCP must be able to list the AI's skills.",
);
assert.match(
  bridge,
  /"ai\.skillsRead": async \(params\) => \{/,
  "MCP must be able to read AI skill content.",
);
for (const [alias, op] of [
  ["inf_ai_tools_list", "ai.toolsList"],
  ["inf_ai_tools_run", "ai.toolsRun"],
  ["inf_ai_skills_list", "ai.skillsList"],
  ["inf_ai_skill_read", "ai.skillsRead"],
]) {
  assert.match(
    capabilitiesJson,
    new RegExp(`"${alias}": "${op.replace(/\./g, "\\.")}"`),
    `${alias} must map to the shared ${op} op.`,
  );
}

// 8. Shared BEHAVIOURS: the agent contract is one constant (INFINITELY_RULES_DOC
//    in mcp/src/structure.js) served to MCP as infinitely://rules and embedded
//    in the AI's system prompt + readable with ai_contract_read. No second copy.
const structure = source("mcp/src/structure.js");
assert.match(
  structure,
  /export const INFINITELY_RULES_DOC = `# Infinitely AI rules for MCP agents/,
  "The shared agent contract must live in mcp/src/structure.js (one source of truth).",
);
const promptSource = source("src/ai/prompt.js");
assert.match(
  promptSource,
  /import \{ INFINITELY_RULES_DOC \} from "\.\.\/\.\.\/mcp\/src\/structure\.js"/,
  "The AI system prompt must embed the shared agent contract.",
);
assert.match(
  promptSource,
  /SHARED AGENT CONTRACT \(the same rules the MCP agent follows/,
  "The AI system prompt must present the contract as shared with the MCP agent.",
);
assert.match(
  toolbox,
  /import \{ INFINITELY_RULES_DOC \} from "\.\.\/\.\.\/mcp\/src\/structure\.js"/,
  "ai_contract_read must serve the same shared contract.",
);
assert.match(
  toolbox,
  /name: "ai_contract_read"/,
  "The AI must be able to read the full shared contract on demand.",
);
const resourcesSource = source("mcp/src/resources.js");
assert.match(
  resourcesSource,
  /"infinitely:\/\/rules"|uri: "infinitely:\/\/rules"/,
  "MCP must keep serving the same contract as infinitely://rules.",
);

console.log(
  "OK: the in-app AI executes builder/OPFS/project/WordPress operations through the same renderer bridge as the MCP agent (one guarded implementation), applies changes directly without an Apply card, can enumerate the shared ops, cannot hard-reload the app, and bridge results are redacted before reaching the model.",
);
