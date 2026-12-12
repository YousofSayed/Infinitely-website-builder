// Publish tools must use saved desktop credentials only, with dry-run/confirm/
// live-approval gates and no token in args, calls, output, or errors.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { registerDeployTools } from "../src/deploy-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");
const textOf = (result) => result.content[0].text;

const toolRegistry = createToolRegistry();
registerDeployTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
const status = registered.get("inf_deploy_status");
const github = registered.get("inf_deploy_github");
assert.ok(status && github, "Deploy status and GitHub publish tools must be registered.");
assert.equal(
  github.metadata.inputSchema.safeParse({ repo: "site", token: "secret" }).success,
  false,
  "The GitHub schema must reject token arguments.",
);
assert.equal(
  github.metadata.inputSchema.safeParse({
    repo: "site",
    owner: "octo",
    confirm: true,
    liveApproval: "PUBLISH NOW",
  }).success,
  true,
);

let capturedDeploy = null;
const rendererCalls = [];
globalThis.__INFINITY_MCP_DEPLOY_BRIDGE__ = {
  status: () => ({
    github: {
      configured: true,
      owner: "octo",
      repo: "site",
      path: "",
      customDomain: "",
    },
    sites: [{ provider: "github", url: "https://octo.github.io/site/" }],
  }),
  githubDeploy: async (payload) => {
    capturedDeploy = payload;
    return {
      provider: "github",
      title: "Pushed to GitHub",
      url: "https://octo.github.io/site/",
      commitSha: "abc1234",
      message: "Published",
      token: "SHOULD_NOT_LEAK",
    };
  },
};
globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = {
  isReady: () => true,
  capabilities: () => [],
  call: async (op, params, options) => {
    rendererCalls.push({ op, params, options });
    return {
      format: "zip",
      artifactRef: "artifact-1",
      name: "site.zip",
      bytes: 123,
      base64: "SECRETZIPBASE64",
    };
  },
};

const statusResult = await status.handler({});
assert.equal(statusResult.isError, undefined);
const statusText = textOf(statusResult);
assert.equal(JSON.parse(statusText).github.owner, "octo");
assert.ok(!statusText.includes("SHOULD_NOT_LEAK"));

const dryResult = await github.handler({ repo: "site", dryRun: true });
assert.equal(dryResult.isError, undefined);
const dryText = textOf(dryResult);
const dry = JSON.parse(dryText);
assert.equal(dry.dryRun, true);
assert.equal(dry.owner, "octo");
assert.equal(dry.repo, "site");
assert.ok(!dryText.includes("SECRETZIPBASE64"));
assert.equal(capturedDeploy, null, "Dry run must not publish.");
const exportCall = rendererCalls.find((call) => call.op === "inf_project_export");
assert.ok(exportCall, "Dry run still builds the local static archive.");
assert.equal(exportCall.params.includeBase64, false);

const noConfirm = await github.handler({ repo: "site", dryRun: false });
assert.equal(noConfirm.isError, true);
assert.match(textOf(noConfirm), /confirm:\s*true/);
const noApproval = await github.handler({ repo: "site", dryRun: false, confirm: true });
assert.equal(noApproval.isError, true);
assert.match(textOf(noApproval), /PUBLISH NOW/);

const liveResult = await github.handler({
  repo: "site",
  owner: "octo",
  path: "docs",
  customDomain: "www.example.com",
  dryRun: false,
  confirm: true,
  liveApproval: "PUBLISH NOW",
});
assert.equal(liveResult.isError, undefined);
const liveText = textOf(liveResult);
const live = JSON.parse(liveText);
assert.equal(live.dryRun, false);
assert.equal(live.commitSha, "abc1234");
assert.ok(capturedDeploy, "Live publish must reach the saved-credential bridge.");
assert.equal(capturedDeploy.file, "SECRETZIPBASE64");
assert.equal(capturedDeploy.owner, "octo");
assert.equal(capturedDeploy.repo, "site");
assert.equal(capturedDeploy.path, "docs");
assert.equal(capturedDeploy.customDomain, "www.example.com");
assert.equal(Object.hasOwn(capturedDeploy, "token"), false);
assert.equal(Object.hasOwn(capturedDeploy, "liveApproval"), false);
assert.equal(Object.hasOwn(capturedDeploy, "confirm"), false);
assert.ok(!liveText.includes("SECRETZIPBASE64"));
assert.ok(!liveText.includes("SHOULD_NOT_LEAK"));

const unsafeBranch = await github.handler({
  repo: "site",
  branch: "main; rm -rf /",
  dryRun: true,
});
assert.equal(unsafeBranch.isError, true);
assert.match(textOf(unsafeBranch), /safe Git ref/);
const unsafePath = await github.handler({ repo: "site", path: "../outside", dryRun: true });
assert.equal(unsafePath.isError, true);
assert.match(textOf(unsafePath), /safe relative repository path/);

const serverSource = source("mcp/src/server.js");
assert.match(serverSource, /registerDeployTools\(toolRegistry\)/);
const desktopMcp = source("desktop/utils/mcp.cjs");
assert.match(desktopMcp, /__INFINITY_MCP_DEPLOY_BRIDGE__/);
assert.match(
  desktopMcp,
  /deploy\.mcpGithubDeploy\(\{[\s\S]*?projectId: session\?\.project\?\.id/,
);
assert.match(desktopMcp, /deploy\.listDeployedSites\(session\?\.project\?\.id\)/);
assert.doesNotMatch(desktopMcp, /deploy\.listDeployedSites\(\)/);
const deploySource = source("desktop/utils/deploy.cjs");
assert.match(deploySource, /function mcpGithubDeploy/);
assert.match(deploySource, /const \{ token: _ignoredToken, \.\.\.safePayload \}/);
assert.equal(
  (deploySource.match(/infinitely-site/g) || []).length,
  1,
  "The old default may appear only as a legacy-cleanup guard.",
);
assert.match(deploySource, /const LEGACY_DEFAULT_REPO = "infinitely-site"/);
assert.match(deploySource, /function cleanGithubRepo\(value\)/);
assert.match(deploySource, /cleanGithubRepo\(saved\.github\?\.repo\)/);
assert.match(deploySource, /key === "repo"\s*\? cleanGithubRepo\(values\[key\]\)/);
assert.equal(
  (deploySource.match(/cleanGithubRepo\(payload\.repo \?\? saved\.repo \?\? ""\)/g) || [])
    .length,
  3,
  "GitHub access, history and deploy must erase the legacy default and respect an empty repo.",
);
assert.equal(
  (deploySource.match(/Add a GitHub repository name\. There is no default repository\./g) || [])
    .length,
  3,
  "No GitHub path may invent a repository name.",
);
// GitHub's website link is resolved automatically after deploy, never taken
// from the removed saved-website list.
assert.match(deploySource, /function githubPagesFallbackUrl\(owner, repo\)/);
assert.match(deploySource, /async function readGithubPagesSite\(owner, repo, headers\)/);
assert.match(
  deploySource,
  /async function resolveGithubPagesUrl\(owner, repo, headers, pages = \{\}, customDomain = ""\)/,
);
assert.equal(
  (deploySource.match(/pages = await resolveGithubPagesUrl\(owner, repo, headers, pages, customDomain\)/g) || [])
    .length,
  2,
  "Both GitHub upload paths must resolve the website link automatically.",
);
assert.match(deploySource, /const siteUrl = safeSiteUrl\(pages\?\.url\) \|\| fallbackSiteUrl/);
assert.match(deploySource, /const target = customUrl \|\| siteUrl \|\| repoUrl/);
assert.doesNotMatch(deploySource, /pages\?\.error\s*\?\s*repoUrl/);
assert.doesNotMatch(deploySource, /payload\.projectName \|\| saved\.projectName \|\| payload\.name/);
assert.equal(
  (
    deploySource.match(
      /normalizeCloudflarePagesName\(payload\.projectName \|\| saved\.projectName\)/g,
    ) || []
  ).length,
  2,
  "Cloudflare check and deploy must normalize explicit Pages project names without inventing a default.",
);
assert.equal(
  (deploySource.match(/Add a Cloudflare Pages project name\. There is no default project name\./g) || [])
    .length,
  2,
  "Cloudflare check and deploy must reject an empty Pages project name.",
);
// The server wires deploy tools into the shared registry (tool names now
// live in mcp/src/deploy-tools.js, not in a hand-maintained tools.js list).
assert.match(source("mcp/src/server.js"), /registerDeployTools\(toolRegistry\)/);
assert.match(source("mcp/src/structure.js"), /Dropbox is not exposed because its tokens live in renderer storage/);
assert.match(source("mcp/src/prompts.js"), /inf_deploy_status first/);

// The Deploy modal keeps each project's repo in project data so branches and
// commits are scoped to that project, not to one global saved GitHub repo.
const deployModal = source("src/components/Editor/Modals/DeployModal.jsx");
assert.match(deployModal, /import \{ db \} from "@\/helpers\/db";/);
assert.match(deployModal, /db\.projects\.update\(projectId, \{ github_repo: value \}\)/);
assert.match(deployModal, /const LEGACY_DEFAULT_REPO = "infinitely-site"/);
assert.equal(
  (deployModal.match(/infinitely-site/g) || []).length,
  1,
  "The old default may appear only as a renderer cleanup guard.",
);
assert.match(deployModal, /function cleanGithubRepo\(value\)/);
assert.match(deployModal, /value=\{cleanGithubRepo\(form\.repo \|\| ""\)\}/);
assert.match(deployModal, /const rawSavedRepo = String\(data\?\.github_repo \|\| ""\)\.trim\(\)/);
assert.match(deployModal, /const savedRepo = cleanGithubRepo\(rawSavedRepo\)/);
assert.match(deployModal, /if \(rawSavedRepo && !savedRepo\) await persistGithubRepo\(""\)/);
assert.match(deployModal, /savedRepo \|\| current\.github\.repo,/);
assert.doesNotMatch(deployModal, /savedRepo \|\| current\.github\.repo \|\| name/);
assert.match(deployModal, /const slugify = \(value, fallback = ""\)/);
assert.doesNotMatch(deployModal, /repo: current\.github\.repo \|\| next\?\.github\?\.repo/);
assert.match(deployModal, /const currentRepo = cleanGithubRepo\(current\.github\.repo\)/);
assert.match(deployModal, /const statusRepo = cleanGithubRepo\(next\?\.github\?\.repo\)/);
assert.match(deployModal, /repo,\s*limit: 100/);
assert.match(deployModal, /repo: cleanGithubRepo\(form\.repo \|\| status\.github\?\.repo\)/);
assert.doesNotMatch(deployModal, /status\.github\?\.repo \|\| form\.repo/);
assert.match(
  deployModal,
  /const repo = cleanGithubRepo\(\s*githubRepoEditedRef\.current\s*\? forms\.github\.repo/,
);
assert.match(deployModal, /const reloadGithubHistoryNow = \(\) =>/);
assert.match(deployModal, /reloadGithubHistoryNow\(\);/);
assert.match(
  deployModal,
  /onBlur=\{\(event\) => \{\s*githubRepoEditedRef\.current = true;/,
);
assert.match(deployModal, /await persistGithubRepo\(forms\.github\.repo\)/);
assert.match(deployModal, /Branches &amp; commits/);
assert.doesNotMatch(deployModal, /Pushes &amp; commits|Pushes \(/);
assert.doesNotMatch(deployModal, /ghHistoryTab|ghPushes|ghPendingPush|keepPushesTab/);
const projectTypes = source("src/helpers/types.ts");
assert.match(projectTypes, /github_repo\?: string;/);

// The deployed-sites address book must be owned by one project at every
// boundary: renderer calls, main-process storage, and the MCP status/publish
// bridge. Legacy global rows are adopted only by a matching project.
assert.match(deploySource, /function cleanProjectId\(value\)/);
assert.match(deploySource, /function listDeployedSites\(projectId\)/);
assert.match(deploySource, /\.filter\(\(item\) => item\.projectId === id\)/);
assert.match(deploySource, /projectId: cleanProjectId\(result\.projectId\)/);
assert.match(deploySource, /rememberDeployResult\(\{ \.\.\.result, projectId \}\)/);
assert.equal(
  (deploySource.match(/projectId: cleanProjectId\(payload\?\.projectId\)/g) || []).length,
  3,
  "Netlify, Cloudflare and GitHub IPC results must keep the active project id.",
);
assert.match(deploySource, /item\.projectId === projectId && item\.siteKey === siteKey/);
assert.match(deploySource, /function adoptLegacyDeployedSites/);
assert.match(deploySource, /item\.projectId !== 0 \|\| !legacySiteMatches\(item, tokens\)/);
assert.match(deploySource, /secureHandle\("deploy:sites:adopt-legacy"/);
assert.match(
  deploySource,
  /secureHandle\("deploy:sites:list", \(_event, payload\) =>\s*listDeployedSites\(payload\?\.projectId\)/,
);

const preload = source("desktop/preload.cjs");
assert.match(preload, /list: \(payload\) => deployInvoke\("deploy:sites:list", payload\)/);
assert.match(preload, /remove: \(payload\) => deployInvoke\("deploy:sites:remove", payload\)/);
assert.match(preload, /clear: \(payload\) => deployInvoke\("deploy:sites:clear", payload\)/);
assert.match(
  preload,
  /adoptLegacy: \(payload\) => deployInvoke\("deploy:sites:adopt-legacy", payload\)/,
);

assert.match(deployModal, /function activeProjectId\(\)/);
assert.match(deployModal, /const projectId = activeProjectId\(\);/);
assert.match(deployModal, /site\.projectId === projectId/);
assert.match(deployModal, /sites\.list\(\{ projectId \}\)/);
assert.match(deployModal, /\.sync\(\{\s*projectId,/);
assert.match(deployModal, /sites\.add\(\{\s*projectId: siteProjectId,/);
assert.match(deployModal, /sites\.remove\(\{ id, projectId: siteProjectId \}\)/);
assert.match(deployModal, /sites\.clear\(\{ provider, projectId: siteProjectId \}\)/);
assert.match(deployModal, /sites\.adoptLegacy\(\{\s*projectId: id,/);
assert.match(deployModal, /projectId: activeProjectId\(\),\s*\};/);
assert.doesNotMatch(deployModal, /sites\.list\(\)/);
assert.doesNotMatch(deployModal, /sites\.remove\(id\)/);
assert.doesNotMatch(deployModal, /sites\.clear\(provider\)/);
assert.match(
  source("mcp/src/deploy-tools.js"),
  /active project's sanitized deployed-sites address book/,
);
// No provider tab shows a saved-website list; the deploy result owns the link.
assert.doesNotMatch(deployModal, /Your \{activeProvider\.label\} websites/);
assert.doesNotMatch(deployModal, /Addresses deployed through \{activeProvider\.label\}/);
assert.doesNotMatch(deployModal, /\+ Add website/);
assert.doesNotMatch(deployModal, /No \{activeProvider\.label\} websites saved yet/);
assert.match(deployModal, /const latestSite =/);
assert.match(deployModal, /site\.provider === provider &&\s*site\.projectId === projectId/);
// The "Deployed website" link reflects REALITY ONLY: a real deploy for this
// project. Typing a subdomain must never fabricate a link.
assert.match(deployModal, /const visibleSiteUrl = latestSite\?\.url \|\| ""/);
assert.doesNotMatch(deployModal, /const savedHostUrl =/);
assert.match(deployModal, /const displayResult =/);
assert.match(deployModal, /!displayResult && visibleSiteUrl/);
assert.match(deployModal, /Deployed website/);
assert.match(deployModal, /openResultUrl\(visibleSiteUrl\)/);
assert.match(deployModal, /latestSite\?\.repoUrl/);
assert.match(deployModal, /latestSite\?\.deployedAt/);
assert.doesNotMatch(deployModal, /latestSite\.(repoUrl|deployedAt|url)/);
assert.doesNotMatch(deployModal, /subdomain: current\.netlify\.subdomain \|\| name/);
assert.doesNotMatch(deployModal, /projectName: current\.cloudflare\.projectName \|\| name/);
assert.match(
  deployModal,
  /!\(result\.provider === "github" && result\.url === result\.repoUrl\)/,
);
assert.match(deployModal, /result\.provider === "github"\s*\?\s*"Website"/);
assert.match(deployModal, /onClick=\{\(\) => openResultUrl\(result\.url\)\}/);

const deployDocs = source("public/docs/builder/header-toolbar.md");
assert.match(deployDocs, /There is no saved \*\*Your &lt;host&gt; websites\*\* list/);
assert.match(deployDocs, /GitHub resolves that link automatically after every deploy/);
assert.match(deployDocs, /Opening a provider tab shows the newest deployed link/);
assert.match(deployDocs, /Pages subdomain \/ project name\*\* field is empty by default/);
assert.match(deployDocs, /Every entry belongs to one builder project/);
assert.match(deployDocs, /Branches &amp; commits/);
assert.doesNotMatch(deployDocs, /Pushes &amp; commits/);
assert.doesNotMatch(deployDocs, /Netlify and Cloudflare tabs keep their/);
assert.doesNotMatch(deployDocs, /GitHub entries show/);

// The old name exists only in the two cleanup guards asserted above; no other
// app/export/deploy path may contain it.
for (const file of [
  "src/desktop/mcpRendererBridge.js",
  "src/helpers/exportProject.jsx",
  "mcp/src/deploy-tools.js",
]) {
  assert.doesNotMatch(source(file), /infinitely-site/, `${file} still has the old fallback`);
}

delete globalThis.__INFINITY_MCP_DEPLOY_BRIDGE__;
delete globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;

console.log("OK: GitHub deploy uses saved encrypted credentials, rejects token args, and gates live publish with confirm + fresh PUBLISH NOW approval; Dropbox stays unexposed.");
