#!/usr/bin/env node
// Local stdio MCP server for Infinitely. Stdout is reserved for the MCP
// transport; every application diagnostic goes to stderr only.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { pathToFileURL } from "node:url";
import { createServer } from "./server.js";

export { createServer };

async function main() {
  const server = await createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

process.on("uncaughtException", (error) => {
  // Never log stacks or secrets to stdout.
  console.error(`[infinitely-mcp] uncaught error: ${error?.name ?? "Error"}`);
});
process.on("unhandledRejection", () => {
  console.error("[infinitely-mcp] unhandled rejection");
});

const invokedDirectly =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`[infinitely-mcp] startup failed: ${error?.message ?? "unknown error"}`);
    process.exitCode = 1;
  });
}
