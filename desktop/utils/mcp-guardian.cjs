"use strict";

// PLAN ONLY — NOT ACTIVE, NOT WIRED, NOT STARTED.
// Saved at the user's request on 2026-11-29. Do not require() this file from
// main-process.cjs or mcp.cjs until the implementation is explicitly approved.

// Goal:
// Keep the public HTTPS MCP endpoint reachable across Electron restart, crash,
// reload, and user close/open cycles. Agent apps that do not retry/refetch must
// never see the ngrok 404/offline window.

const MCP_GUARDIAN_PLAN = Object.freeze({
  status: "planned-only",
  owner: "detached local Node process, independent of Electron",
  publicEndpoint: {
    // Per-user value, never a shared host. At runtime it comes from the ngrok
    // account that owns the authtoken saved in the encrypted fixed-link vault.
    host: "<user's own *.ngrok-free.dev dev domain>",
    path: "/mcp",
    portOwnedByGuardian: 54605,
    tokenInUrl: "unchanged, copied only by the desktop app",
  },
  responsibilities: [
    "Own the ngrok child process and keep it alive when Electron restarts.",
    "Own the public loopback listener and proxy requests to the current Electron MCP HTTP port.",
    "Read the active internal port from userData/mcp-local-ports.json on every request.",
    "If Electron is restarting, wait/retry internally up to a bounded deadline instead of returning 404.",
    "Never log, print, or persist the MCP session token or ngrok authtoken.",
  ],
  tokenPolicy: {
    ngrokAuthtoken:
      "Electron decrypts the existing encrypted vault once and passes it to the guardian only through child-process environment; never through argv, logs, status, or IPC responses.",
    mcpSessionToken:
      "Guardian forwards the raw request; Electron remains the only component that validates the MCP token.",
    rotation:
      "After token rotation, Electron respawns the guardian with the new environment; no disk token file is added.",
  },
  lifecycleCases: [
    "Electron code reload / controlled restart",
    "User closes and reopens Infinitely Studio",
    "Electron crash or renderer hang",
    "ngrok child exits and must be restarted",
    "guardian itself dies and must be respawned by Electron",
    "duplicate guardian process must be detected and not spawn twice",
    "stale internal port in mcp-local-ports.json must be retried until live",
    "MCP request arrives during warm-up and is buffered/retried, not failed",
    "fixed domain changes or pin is cleared only on explicit ngrok host rejection",
    "stop/disable action closes guardian and ngrok cleanly",
    "Cloudflare quick tunnel and project live-share remain unaffected",
  ],
  integrationPoints: [
    "desktop/utils/mcp.cjs: stop owning ngrok for the fixed link; publish internal HTTP port to the guardian.",
    "desktop/main-process.cjs: spawn/reuse guardian at startup; shut it down only on explicit stop or app uninstall flow.",
    "desktop/utils/mcp-fixed-link.cjs: keep host pinning; guard against duplicate tunnels.",
    "desktop/utils/mcp-local-ports.cjs: add a guardian-safe internal port field or reuse the existing http field.",
    "mcp/test/: add guardian proxy, warm-up buffering, token-safety, duplicate-process, and restart-continuity tests.",
  ],
  verificationPlan: [
    "Unit test request forwarding to a fake Electron MCP listener.",
    "Unit test warm-up request waits until the fake listener starts.",
    "Unit test no token appears in stdout, stderr, status, or IPC payloads.",
    "Integration test Electron restart while guardian and ngrok stay alive.",
    "Live check: saved connector URL remains byte-identical and returns 200 without manual refetch.",
  ],
  constraints: [
    "No VPS.",
    "No browser automation.",
    "No external tools or web searches.",
    "No commit, push, publish, deploy, or package build.",
    "No restart until separately approved.",
  ],
});

module.exports = MCP_GUARDIAN_PLAN;
