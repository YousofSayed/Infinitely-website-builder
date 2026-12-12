// Shared MCP server factory. No process-level side effects.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { INSTRUCTIONS } from "./structure.js";
import { registerResources } from "./resources.js";
import { registerPrompts } from "./prompts.js";
import { registerRendererTools } from "./renderer-tools.js";
import { registerBuilderRecordTools } from "./builder-record-tools.js";
import { registerDeployTools } from "./deploy-tools.js";
import { registerShareTools } from "./share-tools.js";
import { registerDesignSkillsTools } from "./design-skills-tools.js";
import { loadMcpExtensions } from "./extension-registry.js";
import { registerExtensionTools } from "./extension-tools.js";
import { registerTools } from "./tools.js";
import { installProjectGate } from "./project-gate.js";
import { requireLiveApproval } from "./approval.js";
import { callRenderer } from "./renderer-tools.js";
import { redactedJsonResult, requireConfirm, withToolErrors } from "./util.js";
// The ONE shared tool registrar (used by both agent interfaces).
import { createToolRegistry } from "../../src/shared/agent/registry.js";

export async function createServer() {
  const server = new McpServer(
    {
      name: "infinitely-local-mcp",
      version: "1.0.0",
      title: "Infinitely Local MCP",
      description: "Local builder-aware MCP tools for Infinitely: renderer bridge, context-first pack, and universal WordPress REST gateway over stdio or loopback HTTP.",
    },
    { instructions: INSTRUCTIONS },
  );

  // Every tool, including extensions registered later, runs only while a
  // project is open in Studio with its editor available (project-gate.js).
  installProjectGate(server);

  registerResources(server);
  registerPrompts(server);

  // ONE canonical registry for every built-in tool: each register*Tools
  // module only DECLARES definitions into it (name/description/schema/
  // handler), and they are materialized onto the MCP SDK server in a single
  // loop below. No tool is declared twice; inf_status tool groups and the
  // extension reserved-name check derive from this registry.
  const toolRegistry = createToolRegistry();
  registerTools(toolRegistry);
  registerRendererTools(toolRegistry);
  registerDeployTools(toolRegistry);
  registerShareTools(toolRegistry);
  registerDesignSkillsTools(toolRegistry);
  registerBuilderRecordTools(toolRegistry);
  registerExtensionTools(toolRegistry);
  toolRegistry.materialize(server, {
    wrap: (handler) => (args) => withToolErrors(handler, args),
  });

  // User-authored extensions are ordinary local source files. They are loaded
  // once here, after the built-ins are registered, so their names cannot shadow
  // a built-in tool and their declared gates are enforced by the same shared
  // approval helpers.
  const extensions = await loadMcpExtensions();
  for (const extension of extensions) {
    server.registerTool(
      extension.name,
      {
        title: extension.name,
        description: extension.description,
        inputSchema: extension.zodSchema,
      },
      (args) =>
        withToolErrors(async () => {
          if (extension.gates.dryRun && args.dryRun !== false) {
            return redactedJsonResult({
              dryRun: true,
              extension: extension.name,
              note: "Planned extension call only. Call again with dryRun:false to execute; live gates still apply.",
            });
          }
          if (extension.gates.confirm) requireConfirm(args);
          if (extension.gates.liveApproval) {
            requireLiveApproval(args, true, `MCP extension ${extension.name}`);
          }
          const result = await extension.run(args, { callRenderer });
          return redactedJsonResult({ extension: extension.name, result });
        }),
    );
  }
  return server;
}
