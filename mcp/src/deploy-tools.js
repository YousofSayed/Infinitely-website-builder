// Safe publish tools. The desktop main process owns deploy credentials; MCP
// only sees sanitized status and final URL/commit metadata. Tokens are never
// accepted as arguments, returned in results, or placed in error messages.
import { z } from "zod";
import { callRenderer } from "./renderer-tools.js";
import { requireLiveApproval } from "./approval.js";
import {
  jsonResult,
  redactedJsonResult,
  requireConfirm,
  withToolErrors,
} from "./util.js";

const DEPLOY_BRIDGE_KEY = "__INFINITY_MCP_DEPLOY_BRIDGE__";
const MAX_ARTIFACT_BYTES = 64 * 1024 * 1024;
const DEFAULT_ARTIFACT_BYTES = 16 * 1024 * 1024;

const githubDeploySchema = z
  .object({
    owner: z.string().min(1).max(100).optional(),
    repo: z.string().min(1).max(200).optional(),
    branch: z.string().min(1).max(200).optional(),
    path: z.string().max(500).optional(),
    customDomain: z.string().max(253).optional(),
    dryRun: z.boolean().optional(),
    confirm: z.boolean().optional(),
    liveApproval: z.string().max(40).optional(),
    reason: z.string().max(500).optional(),
    maxArtifactBytes: z
      .number()
      .int()
      .min(1024)
      .max(MAX_ARTIFACT_BYTES)
      .optional(),
  })
  .strict();

const DEPLOY_RESULT_KEYS = [
  "provider",
  "title",
  "url",
  "previewUrl",
  "repoUrl",
  "repoFullName",
  "commitSha",
  "commitUrl",
  "commitMessage",
  "owner",
  "repo",
  "branch",
  "fileCount",
  "writeMode",
  "pagesConfigured",
  "pagesStatus",
  "pagesError",
  "customDomain",
  "message",
];

// The shared canonical registry (src/shared/agent/registry.js) is the one
// registrar: definitions are stored once and materialized on the MCP SDK
// server in a single loop by server.js (error wrapping included).
const register = (toolRegistry, name, description, inputSchema, handler, meta) =>
  toolRegistry.registerTool({ name, description, inputSchema, execute: handler, meta });

function deployBridge() {
  const bridge = globalThis[DEPLOY_BRIDGE_KEY];
  if (
    !bridge ||
    typeof bridge.status !== "function" ||
    typeof bridge.githubDeploy !== "function"
  ) {
    throw new Error(
      "Desktop deploy bridge is unavailable. Start MCP from Infinitely Studio so saved encrypted credentials stay in the main process.",
    );
  }
  return bridge;
}

function savedGithub() {
  const status = deployBridge().status();
  const github = status?.github || status?.deploy?.github || {};
  return github && typeof github === "object" ? github : {};
}

function validateBranch(value) {
  const branch = String(value || "");
  if (!branch) return "";
  if (
    !/^[A-Za-z0-9._/-]{1,200}$/.test(branch) ||
    branch.startsWith("/") ||
    branch.endsWith("/") ||
    branch.includes("..") ||
    branch.includes("//")
  ) {
    throw new Error("branch must be a safe Git ref such as main or docs/site.");
  }
  return branch;
}

function validatePath(value) {
  const prefix = String(value || "");
  if (
    prefix.startsWith("/") ||
    prefix.includes("\\") ||
    /(^|\/)\.\.(\/|$)/.test(prefix) ||
    /[<>:"|?*]/.test(prefix)
  ) {
    throw new Error("path must be a safe relative repository path.");
  }
  return prefix;
}

function validateDomain(value) {
  const domain = String(value || "");
  if (!domain) return "";
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(domain) || domain.includes("..")) {
    throw new Error("customDomain must be a plain hostname such as www.example.com.");
  }
  return domain;
}

function resolvePlan(args, saved) {
  const plan = {
    provider: "github",
    owner: String(args.owner || saved.owner || "").trim(),
    repo: String(args.repo || saved.repo || "").trim(),
    branch: validateBranch(args.branch),
    path: validatePath(args.path === undefined ? saved.path || "" : args.path),
    customDomain: validateDomain(
      args.customDomain === undefined ? saved.customDomain || "" : args.customDomain,
    ),
  };
  if (!plan.owner || !plan.repo) {
    throw new Error(
      "Saved GitHub credentials do not include an owner and repository. Provide owner and repo; a token is never needed.",
    );
  }
  return plan;
}

async function buildStaticArchive({ includeBase64, maxBytes }) {
  const outcome = await callRenderer(
    "inf_project_export",
    { format: "zip", includeBase64, maxBytes },
    { timeoutMs: 180_000 },
  );
  if (!outcome.ok) {
    throw new Error(outcome.error?.message || "Renderer could not build the static site archive.");
  }
  const result = outcome.result || {};
  if (includeBase64 && typeof result.base64 !== "string") {
    throw new Error("Renderer did not return the static site archive bytes.");
  }
  return {
    name: String(result.name || "site.zip"),
    bytes: Number(result.bytes) || 0,
    artifactRef: result.artifactRef || null,
    base64: includeBase64 ? result.base64 : "",
  };
}

function sanitizeDeployResult(value) {
  const result = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const clean = {};
  for (const key of DEPLOY_RESULT_KEYS) {
    if (Object.hasOwn(result, key)) clean[key] = result[key];
  }
  return clean;
}

export function registerDeployTools(toolRegistry) {
  register(
    toolRegistry,
    "inf_deploy_status",
    "Read-only deploy status: which providers have saved credentials, their non-secret owner/repo metadata, and the active project's sanitized deployed-sites address book. Never returns tokens or another project's links. Dropbox is intentionally absent because its tokens are renderer-owned and not safe for MCP.",
    z.object({}).strict(),
    async () =>
      redactedJsonResult({
        desktop: true,
        ...(await deployBridge().status()),
        note: "Read-only. Tokens are never exposed. Use inf_deploy_github for a live GitHub Pages publish.",
      }),
  );

  register(
    toolRegistry,
    "inf_deploy_github",
    "Publish the active project's clean static site to GitHub Pages using only saved encrypted credentials in the desktop main process. Never accepts a token. dryRun defaults to true and reports the exact plan without uploading; a real publish requires dryRun:false, confirm:true, and fresh liveApproval:'PUBLISH NOW'. Returns only sanitized repo, commit, and Pages URL metadata.",
    githubDeploySchema,
    async (args) => {
      const dryRun = args.dryRun !== false;
      const saved = savedGithub();
      const plan = resolvePlan(args, saved);
      if (!saved.configured) {
        throw new Error(
          "No saved GitHub credentials were found. Save them once in the Deploy panel; MCP never accepts tokens.",
        );
      }
      if (!dryRun) {
        requireConfirm(args);
        requireLiveApproval(args, true, "GitHub deploy");
      }

      const archive = await buildStaticArchive({
        includeBase64: !dryRun,
        maxBytes: args.maxArtifactBytes || DEFAULT_ARTIFACT_BYTES,
      });
      if (dryRun) {
        return jsonResult({
          dryRun: true,
          ...plan,
          archive: { name: archive.name, bytes: archive.bytes, artifactRef: archive.artifactRef },
          note: "Planned GitHub publish only. Nothing was uploaded; the token was never read into MCP. Call again with dryRun:false, confirm:true, and fresh liveApproval:'PUBLISH NOW' to publish.",
        });
      }

      const payload = {
        file: archive.base64,
        name: archive.name,
        owner: plan.owner,
        repo: plan.repo,
      };
      if (args.branch) payload.branch = plan.branch;
      if (args.path !== undefined) payload.path = plan.path;
      if (args.customDomain !== undefined) payload.customDomain = plan.customDomain;

      const published = await deployBridge().githubDeploy(payload);
      return jsonResult({
        dryRun: false,
        ...sanitizeDeployResult(published),
        archive: { name: archive.name, bytes: archive.bytes },
        note: "Published through the desktop deploy path. No token was passed to or returned by MCP.",
      });
    },
  );
}
