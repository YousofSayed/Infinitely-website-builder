"use strict";

// One-click publishing lives in the Electron main process.
// Access tokens are encrypted with Electron safeStorage and are never written to
// renderer storage. The setup UI can explicitly ask the main process to reveal a
// saved token into its input, but storage and all API calls stay here.
// The renderer sends the already-built static zip as an ArrayBuffer/Uint8Array.

const fs = require("node:fs");
const fsp = fs.promises;
const path = require("node:path");
const crypto = require("node:crypto");
const { hashBlake3 } = require("./blake3.cjs");
const { app, dialog, net, safeStorage } = require("electron");
const JSZip = require("jszip");
const mime = require("mime").default;
const { secureHandle } = require("./ipc-security.cjs");

const NETLIFY_API = "https://api.netlify.com/api/v1";
const CLOUDFLARE_API = "https://api.cloudflare.com/client/v4";
const GITHUB_API = "https://api.github.com";

const CREDENTIAL_FIELDS = {
  netlify: ["token", "siteId", "subdomain", "customDomain"],
  cloudflare: ["token", "accountId", "projectName", "subdomain", "customDomain"],
  // Branch is intentionally not saved: an old saved branch must never replace
  // the repository's real default branch when the Deploy panel is reopened.
  github: ["token", "owner", "repo", "path", "customDomain"],
};

const SECRET_FIELDS = new Set(["token"]);

// Older builds saved this as a GitHub repo default. Recognize it only to erase
// it at every boundary; it is never accepted as a repository name.
const LEGACY_DEFAULT_REPO = "infinitely-site";
function cleanGithubRepo(value) {
  const clean = String(value ?? "").trim();
  return clean.toLowerCase() === LEGACY_DEFAULT_REPO ? "" : clean;
}

let credentialsCache = null;
let sitesCache = null;
const MAX_SAVED_SITES = 60;

const doFetch = (...args) => (net?.fetch ? net.fetch(...args) : fetch(...args));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Progress lives in the main process so every provider can report real stages.
// The renderer correlates events with a requestId, which keeps unrelated or
// late events from updating the wrong toast.
function emitProgress(onProgress, percent, phase, message) {
  if (typeof onProgress !== "function") return;
  try {
    onProgress({
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      phase,
      message,
    });
  } catch {
    // Progress is cosmetic; a broken listener must never fail a deploy.
  }
}

function progressEmitter(event, payload) {
  const requestId = String(payload?.requestId || "");
  const provider = String(payload?.provider || "");
  return (info) => {
    try {
      if (!event?.sender || event.sender.isDestroyed?.()) return;
      event.sender.send("deploy:progress", {
        requestId,
        provider,
        ...info,
      });
    } catch {
      // The window can close during a deploy; publishing must continue.
    }
  };
}

function canEncrypt() {
  try {
    return Boolean(safeStorage?.isEncryptionAvailable?.());
  } catch {
    return false;
  }
}

function credentialsFile() {
  return path.join(app.getPath("userData"), "deploy-credentials.json");
}

function loadCredentials() {
  if (credentialsCache) return credentialsCache;

  try {
    const raw = fs.readFileSync(credentialsFile());
    const text = canEncrypt() ? safeStorage.decryptString(raw) : raw.toString("utf8");
    credentialsCache = JSON.parse(text) || {};
  } catch (error) {
    // A missing or unreadable credential file must never block the app.
    console.warn("[deploy] Could not read saved deploy credentials:", error?.message);
    credentialsCache = {};
  }

  return credentialsCache;
}

async function persistCredentials() {
  const file = credentialsFile();
  const text = JSON.stringify(loadCredentials(), null, 2);
  const contents = canEncrypt() ? safeStorage.encryptString(text) : Buffer.from(text, "utf8");

  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, contents, { mode: 0o600 });
}

function credentialStatus() {
  const saved = loadCredentials();

  return {
    desktop: true,
    netlify: {
      configured: Boolean(saved.netlify?.token),
      siteId: saved.netlify?.siteId || "",
      subdomain: saved.netlify?.subdomain || "",
      customDomain: saved.netlify?.customDomain || "",
    },
    cloudflare: {
      configured: Boolean(saved.cloudflare?.token && saved.cloudflare?.accountId),
      accountId: saved.cloudflare?.accountId || "",
      projectName: saved.cloudflare?.projectName || "",
      subdomain: saved.cloudflare?.subdomain || "",
      customDomain: saved.cloudflare?.customDomain || "",
    },
    github: {
      configured: Boolean(
        saved.github?.token &&
          saved.github?.owner &&
          cleanGithubRepo(saved.github?.repo),
      ),
      owner: saved.github?.owner || "",
      repo: cleanGithubRepo(saved.github?.repo),
      path: saved.github?.path || "",
      customDomain: saved.github?.customDomain || "",
    },
  };
}

async function setCredentials(provider, values = {}) {
  if (!Object.hasOwn(CREDENTIAL_FIELDS, provider)) {
    throw new Error("Unknown deploy provider");
  }

  const all = loadCredentials();
  const target = { ...(all[provider] || {}) };

  for (const key of CREDENTIAL_FIELDS[provider]) {
    if (typeof values[key] !== "string") continue;
    const value =
      key === "repo"
        ? cleanGithubRepo(values[key])
        : values[key].trim();
    if (value) target[key] = value;
    else if (!SECRET_FIELDS.has(key)) delete target[key];
  }

  all[provider] = target;
  credentialsCache = all;
  await persistCredentials();

  return credentialStatus();
}

async function clearCredentials(provider) {
  const all = loadCredentials();
  if (provider) delete all[provider];
  else for (const key of Object.keys(all)) delete all[key];

  credentialsCache = all;
  await persistCredentials();

  return credentialStatus();
}

// Explicitly requested by the setup UI so a saved token is visible in its field.
// It is never cached in renderer storage or sent to a provider except in the
// Authorization header built below.
function revealCredential(provider) {
  if (!Object.hasOwn(CREDENTIAL_FIELDS, provider)) {
    throw new Error("Unknown deploy provider");
  }
  const saved = loadCredentials()[provider] || {};
  return { token: String(saved.token || "") };
}

/* -------------------------------------------------------------------------- */
/* Deployed websites                                                           */
/* -------------------------------------------------------------------------- */

// This list is a durable address book, not a secret store. It lives beside the
// credential file so it survives modal unmounts, renderer reloads and app
// restarts, while the remotely loaded renderer only ever receives plain URLs.
function deployedSitesFile() {
  return path.join(app.getPath("userData"), "deploy-sites.json");
}

function safeSiteUrl(value) {
  const text = String(value || "").trim().slice(0, 2000);
  if (!/^https?:\/\/[^\s]+$/i.test(text)) return "";
  return text;
}

function safeSiteText(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

function normalizeSiteKey(url) {
  return String(url || "").replace(/\/+$/, "");
}

// A site belongs to exactly one builder project. Legacy entries written before
// this field existed start unassigned with id 0; they stay hidden until the
// matching project explicitly adopts them.
function cleanProjectId(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value.projectId
      : value;
  const id = Number(source);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

function trimSitesPerProject(sites) {
  const counts = new Map();
  return sites.filter((item) => {
    const projectId = cleanProjectId(item.projectId);
    const count = counts.get(projectId) || 0;
    if (count >= MAX_SAVED_SITES) return false;
    counts.set(projectId, count + 1);
    return true;
  });
}

function loadDeployedSites() {
  if (sitesCache) return sitesCache;

  try {
    const parsed = JSON.parse(fs.readFileSync(deployedSitesFile(), "utf8"));
    sitesCache = trimSitesPerProject(
      Array.isArray(parsed)
        ? parsed
            .filter((item) => item && safeSiteUrl(item.url))
            .map((item) => ({
              id: safeSiteText(item.id, 80),
              projectId: cleanProjectId(item.projectId),
              siteKey: safeSiteText(item.siteKey, 160),
              provider: safeSiteText(item.provider, 40),
              label: safeSiteText(item.label, 160),
              name: safeSiteText(item.name, 200),
              url: safeSiteUrl(item.url),
              defaultUrl: safeSiteUrl(item.defaultUrl),
              customDomain: safeSiteText(item.customDomain, 200),
              repoUrl: safeSiteUrl(item.repoUrl),
              commitUrl: safeSiteUrl(item.commitUrl),
              deployedAt: safeSiteText(item.deployedAt, 40),
              fileCount: Number.isFinite(item.fileCount) ? item.fileCount : 0,
            }))
        : [],
    );
  } catch (error) {
    console.warn("[deploy] Could not read saved websites:", error?.message);
    sitesCache = [];
  }

  return sitesCache;
}

async function persistDeployedSites() {
  const file = deployedSitesFile();
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, JSON.stringify(loadDeployedSites(), null, 2), {
    mode: 0o600,
  });
}

function listDeployedSites(projectId) {
  const id = cleanProjectId(projectId);
  if (!id) return [];
  return loadDeployedSites()
    .filter((item) => item.projectId === id)
    .slice()
    .sort((a, b) =>
      String(b.deployedAt || "").localeCompare(String(a.deployedAt || "")),
    )
    .map((site) => ({ ...site }));
}

function newSiteId() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    `site-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

async function upsertDeployedSite(entry = {}) {
  const projectId = cleanProjectId(entry.projectId);
  const url = safeSiteUrl(entry.url);
  if (!url || !projectId) return listDeployedSites(projectId);

  const all = loadDeployedSites();
  const key = normalizeSiteKey(url);
  const siteKey = safeSiteText(entry.siteKey, 160);
  const matches = (item) =>
    item.projectId === projectId &&
    ((siteKey && item.siteKey === siteKey) ||
      normalizeSiteKey(item.url) === key);
  const existing = all.find(matches);

  const record = {
    id: existing?.id || newSiteId(),
    projectId,
    siteKey: siteKey || existing?.siteKey || "",
    provider: safeSiteText(entry.provider || "site", 40),
    label: safeSiteText(entry.label, 160),
    name: safeSiteText(entry.name, 200),
    url,
    defaultUrl: safeSiteUrl(entry.defaultUrl),
    customDomain: safeSiteText(entry.customDomain, 200),
    subdomain: safeSiteText(entry.subdomain, 200),
    repoUrl: safeSiteUrl(entry.repoUrl),
    commitUrl: safeSiteUrl(entry.commitUrl),
    deployedAt: safeSiteText(entry.deployedAt, 40) || new Date().toISOString(),
    fileCount: Number.isFinite(entry.fileCount) ? entry.fileCount : 0,
  };

  sitesCache = trimSitesPerProject([
    record,
    ...all.filter((item) => !matches(item)),
  ]);

  await persistDeployedSites();
  return listDeployedSites(projectId);
}

async function addDeployedSite(payload = {}) {
  const projectId = cleanProjectId(payload.projectId);
  const url = safeSiteUrl(payload.url);
  if (!url) throw new Error("Enter a valid http(s) website address.");
  if (!projectId) return listDeployedSites(projectId);

  let hostname = "";
  try {
    hostname = new URL(url).hostname;
  } catch {}

  const provider = ["netlify", "cloudflare", "github"].includes(payload.provider)
    ? payload.provider
    : "site";

  await upsertDeployedSite({
    projectId,
    siteKey: `site:${hostname}`,
    provider,
    label: safeSiteText(payload.label, 160) || hostname || "Website",
    name: hostname,
    url,
    deployedAt: new Date().toISOString(),
  });
  return listDeployedSites(projectId);
}

async function removeDeployedSite(payload = {}) {
  const projectId = cleanProjectId(payload.projectId);
  const rawId =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload.id
      : payload;
  const cleanId = safeSiteText(rawId, 80);
  if (!projectId || !cleanId) return listDeployedSites(projectId);
  sitesCache = loadDeployedSites().filter(
    (item) => !(item.projectId === projectId && item.id === cleanId),
  );
  await persistDeployedSites();
  return listDeployedSites(projectId);
}

async function clearDeployedSites(payload = {}) {
  const projectId = cleanProjectId(payload.projectId);
  const rawProvider =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload.provider
      : payload;
  const cleanProvider = safeSiteText(rawProvider, 40);
  if (!projectId) return [];
  sitesCache = loadDeployedSites().filter(
    (item) =>
      item.projectId !== projectId ||
      (cleanProvider ? item.provider !== cleanProvider : false),
  );
  await persistDeployedSites();
  return listDeployedSites(projectId);
}

// Called for every successful cloud deploy, in the main process, so the address
// is saved even if the Deploy modal is closed before the upload finishes.
async function rememberDeployResult(result) {
  try {
    if (!result || result.canceled) return result;
    const url = safeSiteUrl(result.url);
    if (!url) return result;

    const provider = ["netlify", "cloudflare", "github"].includes(result.provider)
      ? result.provider
      : "site";
    const name = safeSiteText(
      result.customDomain ||
        result.subdomain ||
        result.projectName ||
        result.repoFullName ||
        result.siteId ||
        result.repo ||
        "",
      200,
    );

    const siteKey =
      provider === "netlify" && result.siteId
        ? `netlify:${result.siteId}`
        : provider === "cloudflare" && result.projectName
          ? `cloudflare:${result.projectName}`
          : provider === "github" && result.owner && result.repo
            ? `github:${result.owner}/${result.repo}`
            : "";
    // GitHub keeps the github.io address in previewUrl when a custom domain is
    // configured; Cloudflare returns the production pages.dev address.
    const defaultUrl =
      safeSiteUrl(result.defaultUrl) ||
      (provider === "cloudflare" && result.subdomain
        ? `https://${normalizeCloudflarePagesName(result.subdomain, result.projectName)}.pages.dev/`
        : "") ||
      (provider === "github" ? safeSiteUrl(result.previewUrl) : "");

    await upsertDeployedSite({
      projectId: cleanProjectId(result.projectId),
      siteKey,
      provider,
      label: safeSiteText(result.title || provider, 160),
      name,
      url,
      defaultUrl,
      customDomain: safeSiteText(result.customDomain, 200),
      subdomain: safeSiteText(result.subdomain, 200),
      repoUrl: safeSiteUrl(result.repoUrl),
      commitUrl: safeSiteUrl(result.commitUrl),
      deployedAt: new Date().toISOString(),
      fileCount: Number.isFinite(result.fileCount) ? result.fileCount : 0,
    }).catch((error) => {
      console.warn("[deploy] Could not save deployed website:", error?.message);
    });
  } catch (error) {
    console.warn("[deploy] Could not save deployed website:", error?.message);
  }
  return result;
}

// Called when the setup form changes. It only updates the saved record that
// already belongs to this host/project; it never invents a "deployed" site
// before a deploy happens. This keeps the saved links in step with the
// subdomain/custom domain the user is actually configuring.
async function syncDeploySite(payload = {}) {
  const projectId = cleanProjectId(payload.projectId);
  const provider = safeSiteText(payload.provider, 40);
  if (!projectId || !["netlify", "cloudflare", "github"].includes(provider)) {
    return listDeployedSites(projectId);
  }

  const siteId = safeSiteText(payload.siteId, 120);
  const projectName = safeSiteText(payload.projectName, 200);
  const owner = safeSiteText(payload.owner, 120);
  const repo = safeSiteText(payload.repo, 200);

  const siteKey =
    provider === "netlify" && siteId
      ? `netlify:${siteId}`
      : provider === "cloudflare" && projectName
        ? `cloudflare:${projectName}`
        : provider === "github" && owner && repo
          ? `github:${owner}/${repo}`
          : "";
  if (!siteKey) return listDeployedSites(projectId);

  const all = loadDeployedSites();
  const index = all.findIndex(
    (item) => item.projectId === projectId && item.siteKey === siteKey,
  );
  if (index === -1) return listDeployedSites(projectId);

  const existing = all[index];
  const customDomain = normalizeDomain(payload.customDomain || "");
  const previousDomain = normalizeDomain(existing.customDomain || "");
  let defaultUrl = existing.defaultUrl || "";
  let url = existing.url;

  if (provider === "netlify") {
    const subdomain = slugify(payload.subdomain || payload.netlifySubdomain || "");
    if (subdomain) defaultUrl = `https://${subdomain}.netlify.app/`;
  } else if (provider === "cloudflare" && projectName) {
    const subdomain = normalizeCloudflarePagesName(payload.subdomain || existing.subdomain || projectName, projectName);
    defaultUrl = `https://${subdomain}.pages.dev/`;
  }

  // If the primary link was the previous custom domain, move it to the new
  // custom domain (or back to the provider default when the domain is cleared).
  if (previousDomain && normalizeSiteKey(url) === `https://${previousDomain}`) {
    url = customDomain ? `https://${customDomain}/` : defaultUrl || url;
  }

  // Same for a renamed Netlify subdomain / Cloudflare project: when there was no
  // custom domain, the confirmed address is the old default, so follow the new
  // default instead of leaving a dead link behind.
  const previousDefault = normalizeSiteKey(existing.defaultUrl || "");
  if (
    !previousDomain &&
    previousDefault &&
    normalizeSiteKey(url) === previousDefault &&
    defaultUrl
  ) {
    url = defaultUrl;
  }

  all[index] = {
    ...existing,
    defaultUrl: safeSiteUrl(defaultUrl),
    customDomain: safeSiteText(customDomain, 200),
    subdomain: safeSiteText(payload.subdomain || existing.subdomain, 200),
    url: safeSiteUrl(url),
    name:
      safeSiteText(customDomain || payload.subdomain || payload.projectName || "", 200) ||
      existing.name,
  };

  sitesCache = all;
  await persistDeployedSites();
  return listDeployedSites(projectId);
}

// One-time migration for address-book entries saved before projects owned
// their links. Only unassigned records whose URL/label contains a project
// identifier are claimed, so opening one project cannot steal another's site.
function legacyAdoptTokens(payload = {}) {
  const raw = Array.isArray(payload.tokens) ? payload.tokens : [];
  const tokens = [];
  for (const value of raw) {
    const token = safeSiteText(value, 120).toLowerCase();
    if (token.length >= 4 && !tokens.includes(token)) tokens.push(token);
  }
  return tokens.slice(0, 12);
}

function legacySiteMatches(site, tokens) {
  const fields = [
    site.url,
    site.defaultUrl,
    site.customDomain,
    site.label,
    site.name,
    site.siteKey,
  ].map((value) => safeSiteText(value, 500).toLowerCase());

  return tokens.some((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundary = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`);
    return fields.some((field) => boundary.test(field));
  });
}

async function adoptLegacyDeployedSites(payload = {}) {
  const projectId = cleanProjectId(payload.projectId);
  if (!projectId) return [];
  const tokens = legacyAdoptTokens(payload);
  if (!tokens.length) return listDeployedSites(projectId);

  let changed = false;
  sitesCache = trimSitesPerProject(
    loadDeployedSites().map((item) => {
      if (item.projectId !== 0 || !legacySiteMatches(item, tokens)) return item;
      changed = true;
      return { ...item, projectId };
    }),
  );
  if (changed) await persistDeployedSites();
  return listDeployedSites(projectId);
}

function toBuffer(value) {
  if (!value) throw new Error("The static site archive is missing.");
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof ArrayBuffer) return Buffer.from(new Uint8Array(value));
  if (ArrayBuffer.isView(value)) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  }
  if (typeof value === "string") return Buffer.from(value, "base64");
  if (typeof value === "object" && Array.isArray(value.data)) return Buffer.from(value.data);

  throw new Error("Unsupported static site archive format.");
}

// Reject absolute paths, drive prefixes and traversal segments from zip entries.
function safeRelativePath(input) {
  const cleaned = String(input || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();

  if (!cleaned || /^[a-zA-Z]:/.test(cleaned)) return "";
  if (cleaned.split("/").some((part) => part === ".." || part === ".")) return "";

  return cleaned;
}

function contentTypeFor(filePath) {
  return mime.getType(filePath) || "application/octet-stream";
}

async function readStaticFiles(file) {
  const zip = await JSZip.loadAsync(toBuffer(file));
  const entries = Object.values(zip.files)
    .filter((entry) => !entry.dir)
    .map((entry) => ({ original: entry.name, path: safeRelativePath(entry.name) }))
    .filter((entry) => entry.path);

  if (!entries.length) throw new Error("The static site archive is empty.");

  return Promise.all(
    entries.map(async (entry) => ({
      path: entry.path,
      buffer: await zip.file(entry.original).async("nodebuffer"),
    })),
  );
}

function errorText(payload) {
  const message =
    payload?.errors?.[0]?.message ||
    payload?.message ||
    payload?.error ||
    (typeof payload === "string" ? payload : "");

  return String(message || "Request failed").slice(0, 500);
}

function payloadText(payload) {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return "";

  const parts = [];
  const visit = (value, key = "") => {
    if (typeof value === "string" || typeof value === "number") {
      parts.push(`${key}: ${value}`);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item, key);
      return;
    }
    if (value && typeof value === "object") {
      for (const [childKey, childValue] of Object.entries(value)) {
        visit(childValue, childKey);
      }
    }
  };

  visit(payload);
  return parts.join(" ").slice(0, 800);
}

function isTakenError(error) {
  return /already (?:exists|in use|taken)|is taken|unavailable|conflict|owned by another account/i.test(
    `${error?.message || ""} ${payloadText(error?.payload)}`,
  );
}

function isDomainError(error) {
  return /domain|cname|hostname|custom_domain/i.test(
    `${error?.message || ""} ${payloadText(error?.payload)}`,
  );
}

// A ref update can lose a race with another writer. Retrying against the
// current head is the correct fix; force-pushing would overwrite real work.
function isRefUpdateRace(error) {
  const text = `${error?.message || ""} ${payloadText(error?.payload)}`;
  if (error?.status === 409) return true;
  return (
    /not\s+a\s+fast[\s-]*forward|non-?fast-?forward|fast[\s-]*forward[^.]{0,40}(?:reject|denied|fail)|update\s+is\s+not\s+a\s+fast|reference\s+is\s+at|stale\s+(?:ref|sha)|failed\s+to\s+update\s+ref/i.test(
      text,
    ) ||
    (/GitHub branch update/i.test(text) &&
      /fast[\s-]*forward|reference is at|stale/i.test(text))
  );
}

// The Contents API has its own conflict shape. A stale `sha` means another
// writer changed that file after we read it. Re-read and retry instead of
// failing the whole deploy; never overwrite with a forced write.
function isContentsWriteRace(error) {
  const text = `${error?.message || ""} ${payloadText(error?.payload)}`;
  return (
    error?.status === 409 ||
    /sha[^.]*(?:does not match|is invalid|not valid|mismatch)|(?:does not match|mismatch)[^.]*sha|reference is at|stale (?:ref|sha)/i.test(
      text,
    )
  );
}

function normalizeDomain(value) {
  const cleaned = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.$/, "");

  if (!cleaned) return "";
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(cleaned)) {
    throw new Error(
      `Enter a valid custom domain such as www.example.com (received "${cleaned}").`,
    );
  }
  return cleaned;
}

function toHttpsUrl(value) {
  return String(value || "").replace(/^http:\/\//, "https://");
}

function takenMessage({ service, nameLabel, name, domain }) {
  if (domain) {
    return (
      `The custom domain "${domain}" is already used or not available for this ${service} site. ` +
      `Use a different custom domain, or remove it and deploy to the default ${service} address.`
    );
  }
  return (
    `The ${nameLabel} "${name}" is already taken or unavailable on ${service}. ` +
    `Choose another ${nameLabel.toLowerCase()} name and deploy again.`
  );
}

// GitHub REST replies carry `Cache-Control: private, max-age=60, s-maxage=60`.
// Electron's net.fetch uses Chromium's HTTP cache, so a ref/commit/file read made
// during a conflict retry can return the SAME stale SHA for a full minute. Every
// rebuilt commit then points at that outdated parent and GitHub keeps answering
// "Update is not a fast forward", even though the retry code looks correct.
// Bypass the cache on every GitHub GET and give each read a unique cache key.
function githubReadOptions(url, options) {
  const method = String(options.method || "GET").toUpperCase();
  if (!url.startsWith(GITHUB_API) || method !== "GET") return { url, options };

  const separator = url.includes("?") ? "&" : "?";
  return {
    url: `${url}${separator}_=${Date.now().toString(36)}-${crypto.randomBytes(5).toString("hex")}`,
    options: {
      ...options,
      headers: {
        ...(options.headers || {}),
        "Cache-Control": "no-cache, no-store, max-age=0",
        Pragma: "no-cache",
      },
    },
  };
}

async function request(url, options = {}, { label = "Deploy" } = {}) {
  const read = githubReadOptions(url, options);
  const response = await doFetch(read.url, read.options);
  const text = await response.text();
  let payload = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    let message = errorText(payload);
    const acceptedPermissions =
      response.headers?.get?.("x-accepted-github-permissions") || "";

    if (/resource not accessible by personal access token/i.test(message)) {
      message +=
        " — GitHub refused this write. Check the actual saved values on the token page, not just the list of option names: Resource owner must match the repository owner, Repository access must be 'All repositories' or 'Only select repositories' with this repo ticked, and the Contents dropdown must literally say 'Read and write'. Organization repos also need token approval/SSO.";
      if (acceptedPermissions) {
        message += ` This endpoint requires: ${acceptedPermissions}.`;
      }
    }

    const error = new Error(`${label}: ${message}`);
    error.status = response.status;
    error.payload = payload;
    error.acceptedPermissions = acceptedPermissions;
    if (url.startsWith(CLOUDFLARE_API)) {
      error.message += cloudflareAuthHint(error);
    }
    throw error;
  }

  return payload;
}

function multipartForm(fields) {
  const boundary = `----Infinitely${crypto.randomBytes(12).toString("hex")}`;
  const chunks = [];

  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n`),
    );
    chunks.push(Buffer.from(String(value), "utf8"));
    chunks.push(Buffer.from("\r\n"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));

  return {
    body: Buffer.concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Infinitely-Studio",
  };
}

function cloudflareHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

// Best-effort helpers used by the setup UI so people don't have to hunt for IDs.
async function listCloudflareAccounts(token) {
  const saved = loadCredentials().cloudflare || {};
  const accessToken = String(token || saved.token || "").trim();
  if (!accessToken) throw new Error("Add your Cloudflare API token first.");

  const result = await request(
    `${CLOUDFLARE_API}/accounts`,
    { headers: cloudflareHeaders(accessToken) },
    { label: "Cloudflare accounts" },
  );

  const accounts = (result?.result || [])
    .map((account) => ({ id: account?.id, name: account?.name || "Unnamed account" }))
    .filter((account) => account.id);

  if (!accounts.length) {
    throw new Error("No Cloudflare accounts were found for this token.");
  }

  return accounts;
}

// Cloudflare code 10000 ("Authentication error") happens before permissions are
// checked: an unrecognized token, a token bound to a different account, or copy
// artifacts in the new longer cfut_ tokens. Echoing the raw error is useless, so
// spell out the actual fix at every stage that can produce it.
function cloudflareAuthHint(error) {
  const code = error?.payload?.errors?.[0]?.code;
  const status = error?.status;
  const isAuth =
    status === 401 ||
    status === 403 ||
    code === 10000 ||
    code === 8000013 ||
    /authentication error|authorization failed/i.test(error?.message || "");
  if (!isAuth) return "";

  return (
    " Cloudflare rejected this token before checking permissions. Open " +
    "https://dash.cloudflare.com/profile/api-tokens and create a Custom Token " +
    "with Account → Cloudflare Pages → Edit. Its Account Resources must include " +
    "the account whose ID is entered below. New tokens start with cfut_ and are " +
    "longer — paste the whole secret with no spaces or line breaks. If the " +
    "account belongs to an organization, the token must be created by a member " +
    "with the Cloudflare Workers Admin role."
  );
}

// Preflight for the setup UI: verifies the token, the selected account, and the
// exact /upload-token call that fails during deploy — without building the site.
async function checkCloudflareAccess(payload = {}) {
  const saved = loadCredentials().cloudflare || {};
  const token = String(payload.token || saved.token || "").trim();
  const accountId = String(payload.accountId || saved.accountId || "").trim();
  // No hidden project-name default: the Pages field stays empty unless the
  // user typed it or a previous explicit value was saved.
  const projectName = normalizeCloudflarePagesName(payload.projectName || saved.projectName);
  if (!token) throw new Error("Add your Cloudflare API token first.");
  if (!projectName) {
    throw new Error("Add a Cloudflare Pages project name. There is no default project name.");
  }

  const headers = cloudflareHeaders(token);

  try {
    const verified = await request(
      `${CLOUDFLARE_API}/user/tokens/verify`,
      { headers },
      { label: "Cloudflare token verify" },
    );
    if (verified?.result?.status !== "active") {
      return {
        ok: false,
        stage: "token",
        message:
          "Cloudflare says this token is not active. Create a new Custom Token with " +
          "Account → Cloudflare Pages → Edit at https://dash.cloudflare.com/profile/api-tokens.",
      };
    }
  } catch (error) {
    return {
      ok: false,
      stage: "token",
      message: `${error.message}.${cloudflareAuthHint(error)}`,
    };
  }

  let accounts;
  try {
    accounts = await listCloudflareAccounts(token);
  } catch (error) {
    return {
      ok: false,
      stage: "accounts",
      message: `${error.message}.${cloudflareAuthHint(error)}`,
    };
  }

  if (!accountId) {
    return {
      ok: false,
      stage: "account",
      accounts,
      message: "Choose an account ID below, or click Detect accounts.",
    };
  }

  const account = accounts.find(
    (item) => String(item.id).toLowerCase() === accountId.toLowerCase(),
  );
  if (!account) {
    return {
      ok: false,
      stage: "account",
      accounts,
      message:
        `This token cannot see account ${accountId}. It can see: ` +
        `${accounts.map((item) => `${item.name} (${item.id})`).join(", ")}. ` +
        `Edit the token's Account Resources to include the correct account, or pick one of these.`,
    };
  }

  try {
    const result = await getCloudflareUploadToken(accountId, projectName, token);
    const project = await getCloudflareProject(accountId, projectName, token);
    const actualSubdomain = normalizeCloudflarePagesName(
      project?.subdomain ||
        (Array.isArray(project?.domains)
          ? project.domains
              .map((item) => (typeof item === "string" ? item : item?.name || ""))
              .find((item) => /\.pages\.dev$/i.test(String(item || "")))
              ?.replace(/\.pages\.dev$/i, "")
          : "") ||
        projectName,
      projectName,
    );
    const subdomainMismatch =
      Boolean(actualSubdomain) && actualSubdomain !== projectName;
    return {
      ok: Boolean(result?.result?.jwt),
      stage: result?.result?.jwt ? "ready" : "upload-token",
      account,
      projectName,
      subdomain: actualSubdomain || projectName,
      subdomainMismatch,
      message: result?.result?.jwt
        ? subdomainMismatch
          ? `Project ${projectName} is reachable as https://${actualSubdomain}.pages.dev/, not https://${projectName}.pages.dev/. Deploying with the name "${projectName}" now fails with a subdomain error; use "${actualSubdomain}" as the Pages project/subdomain to publish to the existing project.`
          : `Ready. This token can publish ${projectName} to ${account.name}.`
        :
          "Cloudflare did not return an upload token. Create a Custom Token with " +
          "Account → Cloudflare Pages → Edit.",
    };
  } catch (error) {
    if (error.status === 404) {
      return {
        ok: true,
        stage: "project-missing",
        account,
        projectName,
        subdomain: projectName,
        message: `Project ${projectName} does not exist yet; deploy will create it in ${account.name}. If Cloudflare cannot use ${projectName}.pages.dev and assigns a different subdomain, the deploy now fails with a clear error instead of publishing to the assigned address.`,
      };
    }
    return {
      ok: false,
      stage: "upload-token",
      account,
      accounts,
      projectName,
      message: `${error.message}.${cloudflareAuthHint(error)}`,
    };
  }
}

async function getGithubLogin(headers) {
  try {
    const user = await request(
      `${GITHUB_API}/user`,
      { headers },
      { label: "GitHub account" },
    );
    return String(user?.login || "");
  } catch {
    // Some fine-grained tokens disallow /user. Owner can still be entered manually.
    return "";
  }
}

// GET /repos/:owner/:repo reports the *user's* push permission, not what the
// fine-grained token can actually write. Probe a real write endpoint first.
// Some fine-grained PAT setups reject /git/blobs but accept /contents, so fall
// back to that endpoint and return which write mode publishing should use.
async function githubWriteProbe(owner, repo, headers) {
  try {
    await request(
      `${GITHUB_API}/repos/${owner}/${repo}/git/blobs`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          content: "Infinitely Studio write access check",
          encoding: "utf-8",
        }),
      },
      { label: "GitHub write check" },
    );
    return "git-data";
  } catch (error) {
    if (
      error.status !== 403 ||
      !/resource not accessible by personal access token/i.test(error.message || "")
    ) {
      throw error;
    }

    // Fallback: Contents API. Create and immediately remove a hidden file.
    const probePath = `.infinitely-write-check-${Date.now().toString(36)}`;
    try {
      const created = await request(
        `${GITHUB_API}/repos/${owner}/${repo}/contents/${probePath}`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({
            message: "Infinitely Studio write check",
            content: Buffer.from("write check", "utf8").toString("base64"),
          }),
        },
        { label: "GitHub Contents API write check" },
      );

      if (created?.content?.sha) {
        await request(
          `${GITHUB_API}/repos/${owner}/${repo}/contents/${probePath}`,
          {
            method: "DELETE",
            headers,
            body: JSON.stringify({
              message: "Remove Infinitely Studio write check",
              sha: created.content.sha,
            }),
          },
          { label: "GitHub write check cleanup" },
        ).catch(() => {});
      }

      return "contents";
    } catch (fallbackError) {
      const needed = error.acceptedPermissions
        ? ` GitHub says the Git Data endpoint requires ${error.acceptedPermissions}.`
        : "";
      throw new Error(
        `Your token can read ${owner}/${repo} but neither Git Data nor the ` +
          `Contents API accepted a write.${needed} On the token page, confirm the ` +
          `Resource owner matches "${owner}", Repository access is really ` +
          `"All repositories" or "Only select repositories" with ${repo} ticked, ` +
          `and the Contents dropdown literally says "Read and write". ` +
          `Organization repos also need token approval/SSO.`,
      );
    }
  }
}

// Preflight used by the setup UI so permission problems surface before a build.
async function checkGithubAccess(payload = {}) {
  const saved = loadCredentials().github || {};
  const token = String(payload.token || saved.token || "").trim();
  if (!token) throw new Error("Add your GitHub token first.");

  const headers = githubHeaders(token);
  const login = await getGithubLogin(headers);
  const owner = String(payload.owner || saved.owner || login || "").trim();
  // An explicitly empty repo stays empty; only a missing field falls back to
  // the saved credential. There is no implicit repository name.
  const repo = cleanGithubRepo(payload.repo ?? saved.repo ?? "");

  if (!owner) throw new Error("Add a GitHub owner or detect your username.");
  if (!repo) throw new Error("Add a GitHub repository name. There is no default repository.");

  try {
    const found = await getGithubRepo(owner, repo, headers);
    const writeMode = await githubWriteProbe(owner, repo, headers);
    return {
      login,
      owner,
      repo,
      exists: true,
      canWrite: true,
      writeMode,
      defaultBranch: found?.default_branch || "",
    };
  } catch (error) {
    if (error.status === 404) {
      return { login, owner, repo, exists: false, canWrite: null };
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// GitHub push / commit history (read-only)
// ---------------------------------------------------------------------------

function githubReadErrorMessage(error, owner, repo) {
  if (error?.status === 401) {
    return "GitHub rejected this token. Save a valid classic PAT with the repo scope and try again.";
  }
  if (error?.status === 403) {
    return `This token cannot read ${owner}/${repo}. Use a classic PAT with the repo scope, or grant the token access to this repository. Organization repos may also need SSO approval.`;
  }
  if (error?.status === 404) {
    return `${owner}/${repo} was not found, or this token cannot see it. Check the owner and repository name.`;
  }
  return String(error?.message || "Could not read GitHub history.").slice(0, 400);
}

function mapGithubCommit(commit, repoUrl) {
  const sha = String(commit?.sha || "");
  const message = String(commit?.commit?.message || "");
  return {
    sha,
    shortSha: sha.slice(0, 7),
    title: message.split("\n")[0] || "(no commit message)",
    message,
    author:
      commit?.author?.login ||
      commit?.committer?.login ||
      commit?.commit?.author?.name ||
      "Unknown",
    date: commit?.commit?.author?.date || commit?.commit?.committer?.date || "",
    url: commit?.html_url || (sha ? `${repoUrl}/commit/${sha}` : ""),
  };
}

async function listGithubBranches(owner, repo, headers) {
  const branches = [];
  for (let page = 1; page <= 10; page += 1) {
    const rows = await request(
      `${GITHUB_API}/repos/${owner}/${repo}/branches?per_page=100&page=${page}`,
      { headers },
      { label: "GitHub branches" },
    );
    if (!Array.isArray(rows)) break;
    branches.push(
      ...rows
        .filter((row) => row?.name)
        .map((row) => ({
          name: String(row.name),
          protected: Boolean(row.protected),
          commitSha: String(row.commit?.sha || ""),
        })),
    );
    if (rows.length < 100) break;
  }
  return branches;
}

async function listGithubPushes(owner, repo, headers, repoUrl) {
  const events = await request(
    `${GITHUB_API}/repos/${owner}/${repo}/events?per_page=100`,
    { headers },
    { label: "GitHub push events" },
  );
  if (!Array.isArray(events)) return [];

  return events
    .filter((event) => event?.type === "PushEvent")
    .map((event) => {
      const ref = String(event.payload?.ref || "");
      const branch = ref.startsWith("refs/heads/") ? ref.slice("refs/heads/".length) : ref;
      const commits = (event.payload?.commits || []).map((commit) => {
        const sha = String(commit?.sha || "");
        return {
          sha,
          shortSha: sha.slice(0, 7),
          title: String(commit?.message || "").split("\n")[0] || "(no commit message)",
          message: String(commit?.message || ""),
          author: commit?.author?.name || event.actor?.login || "Unknown",
          url: sha ? `${repoUrl}/commit/${sha}` : "",
        };
      });

      return {
        id: String(event.id || ""),
        branch,
        actor: String(event.actor?.login || "Unknown"),
        date: String(event.created_at || ""),
        compareUrl: String(event.payload?.compare || ""),
        commitCount: Number(event.payload?.size ?? commits.length) || commits.length,
        commits,
      };
    });
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await mapper(items[index], index);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

// Returns push events (branch + every commit message) plus per-branch commits.
// Errors are returned as friendly messages so the history panel never shows a
// raw 403/404 wall of text.
async function getGithubHistory(payload = {}) {
  const saved = loadCredentials().github || {};
  const token = String(payload.token || saved.token || "").trim();
  if (!token) throw new Error("Add your GitHub token first.");

  const headers = githubHeaders(token);
  const login = await getGithubLogin(headers);
  const owner = String(payload.owner || saved.owner || login || "").trim();
  const repo = cleanGithubRepo(payload.repo ?? saved.repo ?? "");

  if (!owner) throw new Error("Add a GitHub owner and repository name.");
  if (!repo) throw new Error("Add a GitHub repository name. There is no default repository.");

  const requestedLimit = Number.parseInt(payload.limit, 10);
  const limit = Math.min(Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 20, 1), 100);

  let repository;
  try {
    repository = await getGithubRepo(owner, repo, headers);
  } catch (error) {
    return {
      ok: false,
      owner,
      repo,
      message: githubReadErrorMessage(error, owner, repo),
    };
  }

  const repoUrl = repository?.html_url || `https://github.com/${owner}/${repo}`;
  const defaultBranch = String(repository?.default_branch || "main");
  const warnings = [];
  let branches = [];

  try {
    branches = await listGithubBranches(owner, repo, headers);
  } catch (error) {
    warnings.push(`Branches: ${githubReadErrorMessage(error, owner, repo)}`);
  }

  if (!branches.some((branch) => branch.name === defaultBranch)) {
    branches.unshift({ name: defaultBranch, protected: false, commitSha: "" });
  }

  branches.sort((a, b) => {
    if (a.name === defaultBranch) return -1;
    if (b.name === defaultBranch) return 1;
    return a.name.localeCompare(b.name);
  });

  const branchesWithCommits = await mapWithConcurrency(branches, 4, async (branch) => {
    try {
      const commits = await request(
        `${GITHUB_API}/repos/${owner}/${repo}/commits?sha=${encodeURIComponent(branch.name)}&per_page=${limit}`,
        { headers },
        { label: `GitHub commits on ${branch.name}` },
      );
      return {
        ...branch,
        commits: Array.isArray(commits) ? commits.map((item) => mapGithubCommit(item, repoUrl)) : [],
      };
    } catch (error) {
      return { ...branch, commits: [], error: githubReadErrorMessage(error, owner, repo) };
    }
  });

  let pushes = [];
  try {
    pushes = await listGithubPushes(owner, repo, headers, repoUrl);
  } catch (error) {
    warnings.push(`Push events: ${githubReadErrorMessage(error, owner, repo)}`);
  }

  return {
    ok: true,
    owner,
    repo,
    repoUrl,
    defaultBranch,
    branches: branchesWithCommits,
    pushes,
    warnings,
  };
}

function slugify(value, fallback = "") {
  const slug = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);

  return slug || fallback;
}

// Cloudflare Pages users often paste a full URL/host (foo.pages.dev, https://foo.pages.dev).
// Slugifying that raw value turns dots into dashes and creates bogus names like
// foo-pages-dev.pages.dev. Normalize to the actual Pages subdomain/name first.
function normalizeCloudflarePagesName(value, fallback = "") {
  let raw = String(value ?? "").trim();
  if (!raw) return fallback;

  // Only strip the mangled "-pages-dev" form when the input looked like a Pages
  // host/URL. A plain project name that legitimately ends with "-pages-dev" is rare,
  // but we should not rewrite it silently.
  const hadPagesHost = /(?:^https?:\/\/|\.pages\.dev\b|\/)/i.test(raw);

  if (/^https?:\/\//i.test(raw)) {
    try {
      raw = new URL(raw).hostname;
    } catch {
      raw = raw.replace(/^https?:\/\//i, "");
    }
  }

  raw = raw.split(/[/?#]/, 1)[0].trim().toLowerCase();
  // Handle repeated/mistyped suffixes like foo.pages.dev.pages.dev or foo-pages-dev.
  for (let i = 0; i < 4; i += 1) {
    const next = raw
      .replace(/\.pages\.dev$/i, "")
      .replace(hadPagesHost ? /-pages-dev$/i : /(?!)/, "")
      .replace(/\.+$/g, "");
    if (next === raw) break;
    raw = next;
  }

  return slugify(raw, fallback);
}

// ---------------------------------------------------------------------------
// Netlify
// ---------------------------------------------------------------------------

function netlifyHeaders(token, contentType = "application/json") {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": contentType,
  };
}

async function createNetlifySite(token, subdomain) {
  try {
    return await request(
      `${NETLIFY_API}/sites`,
      {
        method: "POST",
        headers: netlifyHeaders(token),
        body: JSON.stringify({ name: subdomain }),
      },
      { label: "Netlify site" },
    );
  } catch (error) {
    if (isTakenError(error)) {
      throw new Error(
        takenMessage({
          service: "Netlify",
          nameLabel: "Netlify subdomain",
          name: `${subdomain}.netlify.app`,
        }),
      );
    }
    // Never disguise auth/network failures as a name collision.
    throw error;
  }
}

// The site's real *.netlify.app name. Netlify reports it in `name`; the
// ssl_url/url host is the fallback when that field is missing.
function netlifyActualSiteName(site) {
  const name = String(site?.name || "").trim();
  if (name) return slugify(name);
  const host = String(site?.ssl_url || site?.url || "")
    .replace(/^https?:\/\//i, "")
    .split(/[/?#]/, 1)[0]
    .trim()
    .toLowerCase();
  if (!/\.netlify\.app$/i.test(host)) return "";
  return slugify(host.replace(/\.netlify\.app$/i, ""));
}

async function updateNetlifySite(token, siteId, customDomain) {
  if (!customDomain) return "";

  try {
    await request(
      `${NETLIFY_API}/sites/${encodeURIComponent(siteId)}`,
      {
        method: "PATCH",
        headers: netlifyHeaders(token),
        body: JSON.stringify({ custom_domain: customDomain }),
      },
      { label: "Netlify custom domain" },
    );
    return "";
  } catch (error) {
    if (isDomainError(error) || isTakenError(error)) {
      return takenMessage({
        service: "Netlify",
        nameLabel: "Netlify subdomain",
        name: "",
        domain: customDomain,
      });
    }
    throw error;
  }
}

async function getNetlifySite(token, siteId) {
  try {
    return await request(
      `${NETLIFY_API}/sites/${encodeURIComponent(siteId)}`,
      { headers: netlifyHeaders(token) },
      { label: "Netlify site" },
    );
  } catch {
    return null;
  }
}

// Netlify's site object can report a custom domain in `url`/`ssl_url` even when
// that domain has no DNS yet. The *.netlify.app address is the reliable one
// unless Netlify itself confirms the custom domain is assigned to this site.
function netlifySiteUrls(site, customDomain = "", domainMessage = "") {
  const assignedDomain = normalizeDomain(site?.custom_domain || "");
  const useCustomDomain = Boolean(
    customDomain && assignedDomain === customDomain && !domainMessage,
  );
  const defaultUrl = site?.name ? `https://${site.name}.netlify.app/` : "";

  return {
    defaultUrl,
    customUrl: useCustomDomain ? `https://${customDomain}/` : "",
    canonicalUrl:
      (useCustomDomain ? `https://${customDomain}/` : "") ||
      defaultUrl ||
      toHttpsUrl(site?.ssl_url || site?.url || ""),
  };
}

function classifyUrlFailure(message) {
  const text = String(message || "");
  if (/abort|timed?\s*out|timeout|ETIMEDOUT|ERR_CONNECTION_TIMED_OUT/i.test(text)) {
    return "This device can resolve the address but cannot open a connection to Netlify's edge. That is almost always a local firewall, router, ISP, VPN or proxy restriction — not a failed deploy.";
  }
  if (/ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED|Could not resolve host/i.test(text)) {
    return "This device could not resolve the hostname. Try another DNS resolver (1.1.1.1 or 8.8.8.8) or another network.";
  }
  if (/ECONNREFUSED|ERR_CONNECTION_REFUSED/i.test(text)) {
    return "The connection was refused by the remote address. Check local security software and proxy settings.";
  }
  if (/certificate|SSL|TLS/i.test(text)) {
    return "The TLS certificate could not be verified from this device. Check the system date and local security software.";
  }
  return "This device could not open the address. Check the network, proxy and firewall, or try another network.";
}

async function checkUrlReachable(url, attempts = 4, timeoutMs = 3500) {
  if (!/^https?:\/\//i.test(String(url || ""))) {
    return { reachable: false, checked: false, status: 0 };
  }

  let lastError = "";
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await doFetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
      });
      // Any HTTP response means the address is reachable. A 404 can still be
      // returned briefly while a new Netlify hostname is propagating.
      if (response) {
        return {
          reachable: true,
          checked: true,
          status: response.status,
          attempt: attempt + 1,
        };
      }
    } catch (error) {
      lastError = String(error?.message || error?.cause?.message || error || "");
    } finally {
      clearTimeout(timer);
    }
    if (attempt < attempts - 1) await delay(1500);
  }

  return {
    reachable: false,
    checked: true,
    status: 0,
    attempt: attempts,
    reason: classifyUrlFailure(lastError),
  };
}

// A deploy reaching `ready` is accepted, but the site's published_deploy is the
// authoritative signal that production traffic now points at these files.
async function waitForNetlifyPublished(token, siteId, deployId) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const site = await getNetlifySite(token, siteId);
    if (!site) return null;
    const publishedId = String(site.published_deploy?.id || "");
    if (!deployId || !publishedId || publishedId === deployId) return site;
    await delay(1500);
  }
  return getNetlifySite(token, siteId);
}

async function waitForNetlifyDeploy(token, deployId) {
  if (!deployId) return null;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await delay(1500);
    try {
      const deploy = await request(
        `${NETLIFY_API}/deploys/${encodeURIComponent(deployId)}`,
        { headers: netlifyHeaders(token) },
        { label: "Netlify deploy status" },
      );
      const state = String(deploy?.state || "").toLowerCase();
      if (state === "ready") return deploy;
      if (["error", "failed", "canceled", "cancelled"].includes(state)) {
        return { ...deploy, deploymentFailed: true };
      }
    } catch {
      // Status polling is a convenience; the deploy itself was accepted.
    }
  }

  return null;
}

async function deployNetlify(payload = {}, onProgress) {
  const saved = loadCredentials().netlify || {};
  const token = String(payload.token || saved.token || "").trim();
  const providedSiteId = String(payload.siteId || saved.siteId || "").trim();
  const subdomain = slugify(payload.subdomain || saved.subdomain || payload.name);
  const customDomain = normalizeDomain(payload.customDomain || saved.customDomain);
  if (!token) throw new Error("Add your Netlify access token first.");
  emitProgress(onProgress, 5, "preparing", "Preparing Netlify upload…");

  const body = toBuffer(payload.file);
  emitProgress(onProgress, 12, "uploading", "Uploading site archive to Netlify…");
  let siteId = providedSiteId;
  let domainMessage = "";

  if (siteId) {
    // Existing sites keep their current *.netlify.app name; only a custom
    // domain is updated here. Subdomain selection applies to new sites.
    domainMessage = await updateNetlifySite(token, siteId, customDomain);
  } else {
    const created = await createNetlifySite(token, subdomain);
    siteId = String(created?.id || "");
    if (!siteId) throw new Error("Netlify did not return a site ID. Try again.");
    // Netlify usually rejects a taken name outright, but it can also accept the
    // create call and publish under a DIFFERENT generated *.netlify.app name.
    // That is a silent address change, so verify the real site name before
    // uploading the archive and fail with a clear error instead of continuing.
    // Existing sites (siteId path above) intentionally keep their current name.
    const actualName = netlifyActualSiteName(created);
    if (subdomain && actualName && actualName !== subdomain) {
      throw new Error(
        takenMessage({
          service: "Netlify",
          nameLabel: "Netlify subdomain",
          name: `${subdomain}.netlify.app`,
        }) +
          ` Netlify assigned "${actualName}.netlify.app" to that name. ` +
          `Choose a different subdomain, or deploy to the existing site by entering its site ID.`,
      );
    }
    // Netlify applies custom domains reliably after the site exists, so set it
    // in a second request and keep deploying if only the domain assignment fails.
    domainMessage = await updateNetlifySite(token, siteId, customDomain);
  }

  const result = await request(
    `${NETLIFY_API}/sites/${encodeURIComponent(siteId)}/deploys`,
    {
      method: "POST",
      headers: netlifyHeaders(token, "application/zip"),
      body,
    },
    { label: "Netlify deploy" },
  );
  emitProgress(onProgress, 45, "processing", "Netlify is processing the deploy…");

  const deployId = String(result?.id || result?.deploy_id || "");
  const finalDeploy = (await waitForNetlifyDeploy(token, deployId)) || result;
  emitProgress(onProgress, 70, "publishing", "Waiting for Netlify to publish…");
  const site =
    (await waitForNetlifyPublished(token, siteId, deployId)) ||
    (await getNetlifySite(token, siteId)) ||
    {};
  const state = String(finalDeploy?.state || result?.state || "posted");
  const failed = Boolean(finalDeploy?.deploymentFailed) || /error|failed/i.test(state);

  const urls = netlifySiteUrls(site, customDomain, domainMessage);
  const canonicalUrl = urls.canonicalUrl;
  emitProgress(onProgress, 85, "verifying", "Checking the live Netlify address…");
  const reachability =
    !failed && state === "ready"
      ? await checkUrlReachable(canonicalUrl)
      : { reachable: false, checked: false, status: 0 };
  emitProgress(onProgress, 100, "done", "Netlify deploy complete.");

  let persistChanged = false;
  const remembered = {
    siteId: site.id || siteId,
    subdomain: site.name || subdomain,
    customDomain,
  };
  for (const [key, value] of Object.entries(remembered)) {
    if (value && saved[key] !== value) {
      saved[key] = value;
      persistChanged = true;
    }
  }
  if (persistChanged) await persistCredentials();

  const messages = [];
  if (failed) {
    messages.push(
      "Netlify accepted the upload but reported a processing error. Open the site in Netlify for the deploy log.",
    );
  } else if (state !== "ready") {
    messages.push("Netlify is still processing; the production URL will update in a few seconds.");
  } else if (reachability.reachable) {
    messages.push(`Published and reachable at ${canonicalUrl}`);
  } else {
    messages.push(
      `Netlify confirms deploy ${deployId || "this deploy"} is live, but this device could not open ${canonicalUrl}. ` +
        (reachability.reason || classifyUrlFailure("")) +
        " Use “Check again” below. If it still times out, test another network (for example a mobile hotspot), or set a custom domain you own in the Netlify setup fields.",
    );
  }
  if (domainMessage) messages.push(domainMessage);

  return {
    provider: "netlify",
    title: failed
      ? "Netlify deployment needs attention"
      : domainMessage
        ? "Deployed — custom domain needs attention"
        : reachability.checked && !reachability.reachable
          ? "Deployed — site not reachable yet"
          : "Deployed to Netlify",
    url: canonicalUrl,
    defaultUrl: urls.defaultUrl,
    customUrl: urls.customUrl,
    reachable: reachability.reachable,
    urlChecked: reachability.checked,
    urlFailureReason: reachability.reason || "",
    previewUrl: finalDeploy?.deploy_url || result?.deploy_url || "",
    siteId: site.id || siteId,
    deployId,
    state,
    subdomain: site.name || subdomain,
    customDomain,
    message: messages.join(" "),
  };
}

// Re-reads the saved Netlify site and probes its real production address. Used
// by the Deploy panel's "Check again" button instead of a blind page reload.
async function checkNetlifyStatus() {
  const saved = loadCredentials().netlify || {};
  if (!saved.token || !saved.siteId) {
    throw new Error("Save your Netlify token and deploy once before checking the site.");
  }

  const site = await getNetlifySite(saved.token, saved.siteId);
  if (!site) {
    throw new Error("Netlify did not return this site. Check the saved token and site ID.");
  }
  const urls = netlifySiteUrls(site, normalizeDomain(saved.customDomain || ""), "");
  const reachability = await checkUrlReachable(urls.canonicalUrl, 3, 3500);

  return {
    provider: "netlify",
    url: urls.canonicalUrl,
    defaultUrl: urls.defaultUrl,
    reachable: reachability.reachable,
    urlChecked: reachability.checked,
    state: String(site.state || ""),
    publishedDeployId: String(site.published_deploy?.id || ""),
    urlFailureReason: reachability.reason || "",
    message: reachability.reachable
      ? `The production address is reachable now: ${urls.canonicalUrl}`
      : `Netlify still lists this site, but ${urls.canonicalUrl} does not answer from this device. ` +
        (reachability.reason || classifyUrlFailure("")),
  };
}

// ---------------------------------------------------------------------------
// Cloudflare Pages (Direct Upload)
// ---------------------------------------------------------------------------

function cloudflareUploadTokenUrl(accountId, projectName) {
  return `${CLOUDFLARE_API}/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}/upload-token`;
}

// Wrangler's Pages Direct Upload hasher: blake3(base64(file) + extension),
// hex, first 32 characters. This exact value is both the asset-store key and
// the manifest value. A different hash makes the deployment "succeed" while
// every served file 404s.
function cloudflareAssetHash(file) {
  const extension = path.extname(file.path).substring(1);
  return hashBlake3(
    Buffer.from(file.buffer.toString("base64") + extension, "utf8"),
    16,
  );
}

function prepareCloudflareUpload(files) {
  const assets = new Map();
  const manifest = {};

  for (const file of files) {
    const hash = cloudflareAssetHash(file);
    // Wrangler maps deployment paths with a leading slash.
    manifest[`/${file.path}`] = hash;
    if (!assets.has(hash)) {
      assets.set(hash, {
        hash,
        buffer: file.buffer,
        contentType: contentTypeFor(file.path),
      });
    }
  }

  return { assets: [...assets.values()], manifest };
}

async function getCloudflareUploadToken(accountId, projectName, token) {
  return request(
    cloudflareUploadTokenUrl(accountId, projectName),
    { headers: cloudflareHeaders(token) },
    { label: "Cloudflare upload token" },
  );
}

async function getCloudflareJwt(accountId, projectName, token, branch = "main") {
  try {
    const result = await getCloudflareUploadToken(accountId, projectName, token);
    return result?.result?.jwt;
  } catch (error) {
    if (error.status !== 404) throw error;
  }

  // The project does not exist yet — create a Direct Upload project and retry.
  try {
    await request(
      `${CLOUDFLARE_API}/accounts/${encodeURIComponent(accountId)}/pages/projects`,
      {
        method: "POST",
        headers: cloudflareHeaders(token),
        body: JSON.stringify({ name: projectName, production_branch: branch || "main" }),
      },
      { label: "Cloudflare project" },
    );
  } catch (error) {
    const looksTaken =
      error.status === 409 || (error.status === 400 && isTakenError(error));
    if (looksTaken) {
      // A project this token can read is the user's own project; reusing it is
      // valid. If it cannot be read, the pages.dev name belongs to someone else.
      const existing = await getCloudflareProject(accountId, projectName, token);
      if (existing) return getCloudflareUploadToken(accountId, projectName, token).then(
        (result) => result?.result?.jwt,
      );
      throw new Error(
        takenMessage({
          service: "Cloudflare Pages",
          nameLabel: "Pages project/subdomain",
          name: `${projectName}.pages.dev`,
        }),
      );
    }
    throw error;
  }

  const result = await getCloudflareUploadToken(accountId, projectName, token);
  return result?.result?.jwt;
}

async function findMissingCloudflareHashes(jwt, hashes) {
  const all = [...new Set(hashes)];

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await request(
        `${CLOUDFLARE_API}/pages/assets/check-missing`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ hashes: all }),
        },
        { label: "Cloudflare asset check" },
      );
      if (Array.isArray(result?.result)) return new Set(result.result);
      return new Set(all);
    } catch (error) {
      // Older accounts/plans may not expose check-missing. Uploading every
      // asset is slower but still produces a valid deployment.
      if (attempt === 2) return new Set(all);
      await delay(500 * 2 ** attempt);
    }
  }

  return new Set(all);
}

async function uploadCloudflareAssets(jwt, assets, missingHashes, onProgress) {
  const toUpload = assets.filter((asset) => missingHashes.has(asset.hash));
  const totalBytes = toUpload.reduce((sum, asset) => sum + asset.buffer.length, 0) || 1;
  let sentBytes = 0;
  const maxBatchBytes = 4 * 1024 * 1024;
  let batch = [];
  let batchBytes = 0;

  emitProgress(
    onProgress,
    25,
    "uploading",
    `Uploading Cloudflare assets (0/${toUpload.length})…`,
  );

  const send = async (items) => {
    if (!items.length) return;
    await request(
      `${CLOUDFLARE_API}/pages/assets/upload`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          items.map(({ hash, buffer, contentType }) => ({
            base64: true,
            key: hash,
            metadata: { contentType },
            value: buffer.toString("base64"),
          })),
        ),
      },
      { label: "Cloudflare asset upload" },
    );
    sentBytes += items.reduce((sum, item) => sum + item.buffer.length, 0);
    emitProgress(
      onProgress,
      25 + (sentBytes / totalBytes) * 50,
      "uploading",
      `Uploading Cloudflare assets…`,
    );
  };

  for (const asset of toUpload) {
    const encodedBytes = Math.ceil(asset.buffer.length * 1.34);
    if (batch.length && batchBytes + encodedBytes > maxBatchBytes) {
      await send(batch);
      batch = [];
      batchBytes = 0;
    }
    batch.push(asset);
    batchBytes += encodedBytes;
  }
  await send(batch);
}

async function upsertCloudflareHashes(jwt, hashes) {
  if (!hashes.length) return;
  try {
    await request(
      `${CLOUDFLARE_API}/pages/assets/upsert-hashes`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ hashes }),
      },
      { label: "Cloudflare asset cache" },
    );
  } catch (error) {
    // This only affects future deployment speed, not the current deployment.
    console.warn("[deploy] Cloudflare hash cache update failed:", error?.message);
  }
}

async function getCloudflareDeployment(accountId, projectName, deploymentId, token) {
  return request(
    `${CLOUDFLARE_API}/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}/deployments/${encodeURIComponent(deploymentId)}`,
    { headers: cloudflareHeaders(token) },
    { label: "Cloudflare deployment status" },
  );
}

async function getCloudflareProject(accountId, projectName, token) {
  try {
    const result = await request(
      `${CLOUDFLARE_API}/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}`,
      { headers: cloudflareHeaders(token) },
      { label: "Cloudflare project" },
    );
    return result?.result || null;
  } catch {
    return null;
  }
}

async function attachCloudflareDomain(accountId, projectName, domain, token) {
  if (!domain) return "";

  try {
    const result = await request(
      `${CLOUDFLARE_API}/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}/domains`,
      {
        method: "POST",
        headers: cloudflareHeaders(token),
        body: JSON.stringify({ name: domain }),
      },
      { label: "Cloudflare custom domain" },
    );
    const status = String(result?.result?.status || "");
    if (["blocked", "error", "deactivated"].includes(status.toLowerCase())) {
      return `Cloudflare could not activate "${domain}" (${status}). Add the DNS records shown in the Pages dashboard.`;
    }
    return "";
  } catch (error) {
    if (isDomainError(error) || isTakenError(error)) {
      return takenMessage({
        service: "Cloudflare Pages",
        nameLabel: "Pages project/subdomain",
        name: `${projectName}.pages.dev`,
        domain,
      });
    }
    throw error;
  }
}

async function deployCloudflare(payload = {}, onProgress) {
  const saved = loadCredentials().cloudflare || {};
  const token = String(payload.token || saved.token || "").trim();
  const accountId = String(payload.accountId || saved.accountId || "").trim();
  // No hidden project-name default: the Pages field stays empty unless the
  // user typed it or a previous explicit value was saved.
  const projectName = normalizeCloudflarePagesName(payload.projectName || saved.projectName);
  const customDomain = normalizeDomain(payload.customDomain || saved.customDomain);

  if (!token) throw new Error("Add your Cloudflare API token first.");
  if (!accountId) throw new Error("Add your Cloudflare account ID first.");
  if (!projectName) {
    throw new Error("Add a Cloudflare Pages project name. There is no default project name.");
  }
  emitProgress(onProgress, 5, "preparing", "Preparing Cloudflare upload…");

  // Direct Upload creates a branch deployment for the supplied branch. Use the
  // existing project's production branch so the root pages.dev URL is updated;
  // a new project is created with "main" as its production branch below.
  const existingProject = await getCloudflareProject(accountId, projectName, token);
  const branch = String(
    existingProject?.production_branch || payload.branch || "main",
  );

  const files = await readStaticFiles(payload.file);
  const { assets, manifest } = prepareCloudflareUpload(files);
  const hashes = assets.map((asset) => asset.hash);
  emitProgress(onProgress, 15, "preparing", `Hashed ${assets.length} Cloudflare assets…`);

  const jwt = await getCloudflareJwt(accountId, projectName, token, branch);
  if (!jwt) throw new Error("Cloudflare did not return an upload token.");

  // getCloudflareJwt creates the project on first deploy, and Cloudflare
  // accepts the requested project name even when its global *.pages.dev
  // subdomain is taken, then silently assigns a suffixed address
  // ("koko" -> "koko-cec"). Publishing to an address the user did not ask for
  // is a silent address change, so verify the project's real subdomain BEFORE
  // hashing/uploading anything and fail with a clear error instead of
  // continuing. A project that already existed with the requested subdomain
  // passes as-is, so the normal re-deploy path keeps working.
  let verifiedProject = existingProject;
  if (!verifiedProject) {
    // A read right after create can briefly miss; retry a few times.
    for (let attempt = 0; attempt < 3 && !verifiedProject; attempt += 1) {
      if (attempt) await delay(600);
      verifiedProject = await getCloudflareProject(accountId, projectName, token);
    }
  }
  const actualSubdomain = verifiedProject
    ? normalizeCloudflarePagesName(
        verifiedProject.subdomain ||
          (Array.isArray(verifiedProject.domains)
            ? verifiedProject.domains
                .map((item) => (typeof item === "string" ? item : item?.name || ""))
                .find((item) => /\.pages\.dev$/i.test(String(item || "")))
                ?.replace(/\.pages\.dev$/i, "")
            : ""),
        "",
      )
    : "";
  if (actualSubdomain && actualSubdomain !== projectName) {
    throw new Error(
      takenMessage({
        service: "Cloudflare Pages",
        nameLabel: "Pages project/subdomain",
        name: `${projectName}.pages.dev`,
      }) +
        ` Cloudflare assigned "${actualSubdomain}.pages.dev" to that project name. ` +
        `Choose a different subdomain, or deploy to the existing project by using "${actualSubdomain}" as the project name.`,
    );
  }
  emitProgress(onProgress, 22, "uploading", "Checking Cloudflare asset cache…");

  const missingHashes = await findMissingCloudflareHashes(jwt, hashes);
  await uploadCloudflareAssets(jwt, assets, missingHashes, onProgress);
  await upsertCloudflareHashes(jwt, hashes);
  emitProgress(onProgress, 78, "processing", "Creating Cloudflare deployment…");

  const form = multipartForm({
    manifest: JSON.stringify(manifest),
    branch,
    commit_message: "Deploy static site from Infinitely Studio",
  });

  const result = await request(
    `${CLOUDFLARE_API}/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}/deployments`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": form.contentType,
      },
      body: form.body,
    },
    { label: "Cloudflare deployment" },
  );

  let deployment = result?.result || {};
  if (deployment.id) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const stage = String(
        deployment.latest_stage?.status || deployment.status || "",
      ).toLowerCase();
      if (["success", "failure", "error", "canceled", "cancelled"].includes(stage)) break;
      await delay(1500);
      try {
        const fresh = await getCloudflareDeployment(
          accountId,
          projectName,
          deployment.id,
          token,
        );
        if (fresh?.result) deployment = fresh.result;
      } catch {
        // The deployment was accepted; status polling is only a convenience.
      }
    }
  }

  const state = deployment.latest_stage?.status || deployment.status || "queued";
  const failed = /failure|error|canceled|cancelled/i.test(state);
  emitProgress(onProgress, 88, "verifying", "Checking Cloudflare deployment status…");
  const project =
    existingProject || (await getCloudflareProject(accountId, projectName, token));
  const productionBranch = String(project?.production_branch || branch || "main");
  const existingDomains = (project?.domains || [])
    .map((item) => (typeof item === "string" ? item : item?.name || ""))
    .filter(Boolean);
  const domainAlreadyAttached =
    Boolean(customDomain) &&
    existingDomains.some((item) => item.toLowerCase() === customDomain.toLowerCase());
  const domainMessage = domainAlreadyAttached
    ? ""
    : await attachCloudflareDomain(accountId, projectName, customDomain, token);
  emitProgress(onProgress, 100, "done", "Cloudflare deploy complete.");

  const pagesDevDomain = existingDomains.find((item) =>
    /\.pages\.dev$/i.test(String(item || "")),
  );
  const pagesDevHost = normalizeCloudflarePagesName(
    project?.subdomain ||
      String(pagesDevDomain || "").replace(/\.pages\.dev$/i, "") ||
      projectName,
    projectName,
  );
  const deploymentAliases = (deployment.aliases || [])
    .map((item) => safeSiteUrl(typeof item === "string" ? item : item?.url || ""))
    .filter(Boolean);
  const aliasBranchUrl = deploymentAliases.find((item) => {
    try {
      const host = new URL(item).hostname.toLowerCase();
      return host.startsWith(`${String(branch).toLowerCase()}.`) && host.endsWith(".pages.dev");
    } catch {
      return false;
    }
  });
  const rootUrl = `https://${pagesDevHost}.pages.dev/`;
  const branchUrl = aliasBranchUrl || `https://${branch}.${pagesDevHost}.pages.dev/`;
  const canonicalUrl =
    customDomain && !domainMessage
      ? `https://${customDomain}/`
      : branch === productionBranch
        ? rootUrl
        : branchUrl;

  let persistChanged = false;
  if (saved.projectName !== projectName) {
    saved.projectName = projectName;
    persistChanged = true;
  }
  if (saved.subdomain !== pagesDevHost) {
    saved.subdomain = pagesDevHost;
    persistChanged = true;
  }
  if (customDomain && saved.customDomain !== customDomain) {
    saved.customDomain = customDomain;
    persistChanged = true;
  }
  if (persistChanged) await persistCredentials();

  const messages = [];
  if (failed) {
    messages.push(
      `Cloudflare reported "${state}". Open the Pages deployment in your Cloudflare dashboard for the build log.`,
    );
  } else {
    messages.push(`Published to ${canonicalUrl}`);
    if (!customDomain) {
      messages.push(
        "This is the project's production address, not the temporary hash-based preview URL.",
      );
    }
  }
  if (domainMessage) messages.push(domainMessage);

  return {
    provider: "cloudflare",
    title: failed
      ? "Cloudflare deployment needs attention"
      : domainMessage
        ? "Deployed — custom domain needs attention"
        : "Deployed to Cloudflare Pages",
    url: canonicalUrl,
    defaultUrl: branch === productionBranch ? rootUrl : branchUrl,
    previewUrl: deployment.url || deployment.aliases?.[0] || "",
    projectName,
    subdomain: pagesDevHost,
    productionBranch,
    deploymentId: deployment.id,
    state,
    customDomain,
    fileCount: files.length,
    message: messages.join(" "),
  };
}

// ---------------------------------------------------------------------------
// GitHub Pages / repository commit
// ---------------------------------------------------------------------------

const TEXT_EXTENSIONS = new Set([
  ".html", ".htm", ".css", ".js", ".mjs", ".json", ".txt", ".xml",
  ".svg", ".md", ".yml", ".yaml", ".webmanifest", ".map", ".gitignore",
]);

function isTextFile(filePath) {
  const type = contentTypeFor(filePath);
  return (
    type.startsWith("text/") ||
    ["application/javascript", "application/json", "application/xml", "image/svg+xml"].includes(type) ||
    TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase())
  );
}

async function getGithubRepo(owner, repo, headers) {
  return request(`${GITHUB_API}/repos/${owner}/${repo}`, { headers }, { label: "GitHub repository" });
}

async function ensureGithubRepo(owner, repo, headers, login = "") {
  try {
    return await getGithubRepo(owner, repo, headers);
  } catch (error) {
    if (error.status !== 404) throw error;
  }

  const isOwnAccount =
    Boolean(login) && login.toLowerCase() === String(owner).toLowerCase();
  const createUrl = isOwnAccount
    ? `${GITHUB_API}/user/repos`
    : `${GITHUB_API}/orgs/${encodeURIComponent(owner)}/repos`;

  let created;
  try {
    // The POST response already contains default_branch. Using it avoids the
    // eventual-consistency gap that made the old polling loop fail.
    created = await request(
      createUrl,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: repo,
          private: false,
          auto_init: true,
          description: "Static site published from Infinitely Studio",
        }),
      },
      { label: "GitHub repository creation" },
    );
  } catch (error) {
    if (
      login &&
      !isOwnAccount &&
      (error.status === 403 || error.status === 404)
    ) {
      throw new Error(
        `This token can't create a repository under "${owner}". ` +
          `Use "${login}" as the owner, or give the token access to that organization.`,
      );
    }
    if (error.status === 422 && /already exists/i.test(error.message || "")) {
      throw new Error(
        `The GitHub repository name "${repo}" is already taken or unavailable for ${owner}. ` +
          `Choose another repository name and deploy again. If you meant to use an existing repository, ` +
          `grant this token access to ${owner}/${repo}.`,
      );
    }
    throw error;
  }

  if (created?.default_branch) return created;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    try {
      const ready = await getGithubRepo(owner, repo, headers);
      if (ready?.default_branch) return ready;
    } catch {}
  }

  throw new Error(
    `GitHub created ${owner}/${repo} but hasn't finished setting it up. ` +
      `Wait a minute and deploy again — the repository will be reused.`,
  );
}

// Never create refs with the API: fine-grained tokens frequently lack that
// permission. Use the requested branch only when it already exists, otherwise
// fall back to the repository's default branch.
async function resolveGithubBranch(owner, repo, requested, repository, headers) {
  const defaultBranch =
    String(repository?.default_branch || "main").trim() || "main";
  const wanted = String(requested || "").trim();

  if (!wanted || wanted === defaultBranch) {
    return { branch: defaultBranch, usedDefault: false };
  }

  try {
    await request(
      `${GITHUB_API}/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(wanted)}`,
      { headers },
      { label: "GitHub branch" },
    );
    return { branch: wanted, usedDefault: false };
  } catch {
    return { branch: defaultBranch, usedDefault: true };
  }
}

function encodeContentPath(filePath) {
  return String(filePath)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

// Fallback publisher for tokens that reject the Git Data API but accept the
// Contents API. It costs one commit per file, so it is only used when needed.
async function deployGithubViaContents({
  owner,
  repo,
  branch,
  prefix,
  files,
  headers,
  message,
  onProgress,
  progressStart = 12,
  progressEnd = 74,
}) {
  const repoApi = `${GITHUB_API}/repos/${owner}/${repo}`;
  let lastCommitUrl = "";
  let uploadedFiles = 0;

  for (const file of files) {
    const filePath = prefix ? `${prefix}/${file.path}` : file.path;
    const apiPath = encodeContentPath(filePath);
    const maxAttempts = 5;
    let saved;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      let sha;
      try {
        const existing = await request(
          `${repoApi}/contents/${apiPath}?ref=${encodeURIComponent(branch)}`,
          { headers },
          { label: "GitHub file lookup" },
        );
        if (!Array.isArray(existing)) sha = existing?.sha;
      } catch (error) {
        if (error.status !== 404) throw error;
      }

      try {
        saved = await request(
          `${repoApi}/contents/${apiPath}`,
          {
            method: "PUT",
            headers,
            body: JSON.stringify({
              message: String(message || "Deploy static site from Infinitely Studio").slice(0, 200),
              content: file.buffer.toString("base64"),
              branch,
              ...(sha ? { sha } : {}),
            }),
          },
          { label: "GitHub file upload" },
        );
        break;
      } catch (error) {
        if (!isContentsWriteRace(error) || attempt === maxAttempts) throw error;
        await delay(300 * attempt);
      }
    }

    if (saved?.commit?.html_url) lastCommitUrl = saved.commit.html_url;

    uploadedFiles += 1;
    emitProgress(
      onProgress,
      progressStart +
        (uploadedFiles / Math.max(files.length, 1)) * (progressEnd - progressStart),
      "uploading",
      `Uploading GitHub files (${uploadedFiles}/${files.length})…`,
    );
  }

  return lastCommitUrl;
}

// A successful push is NOT a live site: GitHub returns 404 until Pages is
// configured. GET returns 404 while Pages is off, POST turns it on, and the
// response contains the real html_url (project sites live under /<repo>/).
// Classic PATs need `repo`; fine-grained tokens need Pages:write + Admin:write.
async function configureGithubPages(owner, repo, branch, prefix, headers, customDomain = "") {
  const pagesApi = `${GITHUB_API}/repos/${owner}/${repo}/pages`;
  const cleanPath = safeRelativePath(prefix).replace(/\/$/, "");
  // Pages only supports "/" or "/docs" as its source directory.
  const source = { branch, path: cleanPath === "docs" ? "/docs" : "/" };

  let current;
  try {
    current = await request(pagesApi, { headers }, { label: "GitHub Pages" });
  } catch (error) {
    if (error.status !== 404) {
      return { url: "", error: error.message || "Could not read GitHub Pages settings." };
    }
  }

  if (current?.html_url) {
    const sameBranch = String(current.source?.branch || "") === branch;
    const samePath = !current.source?.path || current.source.path === source.path;
    const sameDomain = String(current.cname || "").toLowerCase() === customDomain.toLowerCase();
    if (sameBranch && samePath && sameDomain) {
      return {
        url: current.html_url,
        status: current.status || "",
        configured: true,
        customDomain,
      };
    }
    try {
      await request(
        pagesApi,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({ source, cname: customDomain || null }),
        },
        { label: "GitHub Pages settings update" },
      );
      return {
        url: current.html_url,
        status: "building",
        configured: true,
        customDomain,
      };
    } catch (error) {
      return {
        url: current.html_url,
        status: current.status || "",
        configured: true,
        customDomain,
        error: isDomainError(error)
          ? takenMessage({
              service: "GitHub Pages",
              nameLabel: "custom domain",
              name: customDomain,
              domain: customDomain,
            })
          : error.message || "Could not update the Pages source branch.",
      };
    }
  }

  // `legacy` serves plain static files. Some repositories reject it, so retry
  // with just the source when GitHub returns 422.
  for (const body of [{ build_type: "legacy", source }, { source }]) {
    try {
      const created = await request(
        pagesApi,
        { method: "POST", headers, body: JSON.stringify(body) },
        { label: "GitHub Pages setup" },
      );
      if (customDomain) {
        try {
          await request(
            pagesApi,
            {
              method: "PUT",
              headers,
              body: JSON.stringify({ source, cname: customDomain }),
            },
            { label: "GitHub Pages custom domain" },
          );
        } catch (error) {
          return {
            url: created?.html_url || "",
            status: created?.status || "",
            configured: true,
            customDomain,
            error: isDomainError(error)
              ? takenMessage({
                  service: "GitHub Pages",
                  nameLabel: "custom domain",
                  name: customDomain,
                  domain: customDomain,
                })
              : error.message || "Could not set the GitHub Pages custom domain.",
          };
        }
      }
      return {
        url: created?.html_url || "",
        status: created?.status || "",
        configured: true,
        customDomain,
      };
    } catch (error) {
      if (error.status === 409) {
        // Pages was enabled between the GET and POST. Read the real URL back.
        try {
          const raced = await request(pagesApi, { headers }, { label: "GitHub Pages" });
          return {
            url: raced?.html_url || "",
            status: raced?.status || "",
            configured: true,
            customDomain,
          };
        } catch {}
      }
      if (error.status === 422 && body.build_type) continue;
      return { url: "", error: error.message || "Could not enable GitHub Pages." };
    }
  }

  return { url: "", error: "GitHub did not accept the Pages configuration." };
}

// GitHub project Pages always resolve to a deterministic public address. Reading
// it back is best-effort, but the URL must never disappear just because the API
// response was delayed or the token cannot read Pages settings.
function githubPagesFallbackUrl(owner, repo) {
  const safeOwner = String(owner || "").trim();
  const safeRepo = String(repo || "").trim();
  if (!safeOwner || !safeRepo) return "";
  const encodedOwner = encodeURIComponent(safeOwner);
  const encodedRepo = encodeURIComponent(safeRepo);
  if (safeRepo.toLowerCase() === `${safeOwner.toLowerCase()}.github.io`) {
    return `https://${encodedOwner}.github.io/`;
  }
  return `https://${encodedOwner}.github.io/${encodedRepo}/`;
}

async function readGithubPagesSite(owner, repo, headers) {
  try {
    const page = await request(
      `${GITHUB_API}/repos/${owner}/${repo}/pages`,
      { headers },
      { label: "GitHub Pages" },
    );
    return {
      url: safeSiteUrl(page?.html_url),
      status: String(page?.status || ""),
      customDomain: String(page?.cname || "").trim(),
    };
  } catch {
    // A missing Pages read must not block the deterministic URL below.
    return { url: "", status: "", customDomain: "" };
  }
}

async function resolveGithubPagesUrl(owner, repo, headers, pages = {}, customDomain = "") {
  const fallback = githubPagesFallbackUrl(owner, repo);
  const cname = String(customDomain || pages?.customDomain || "").trim();
  if (pages?.url) {
    return { ...pages, customDomain: cname || pages.customDomain || "" };
  }
  const found = await readGithubPagesSite(owner, repo, headers);
  return {
    ...pages,
    url: found.url || fallback,
    status: found.status || pages.status || "",
    configured: Boolean(found.url || fallback),
    customDomain: cname || found.customDomain || "",
  };
}

function githubDeployResult({
  repository,
  owner,
  repo,
  branchName,
  usedDefault,
  files,
  writeMode,
  commit,
  commitUrl,
  commitMessage,
  pages,
  prefix,
}) {
  // Always give the user a real link to the repo so they can find the files.
  const repoUrl = repository?.html_url || `https://github.com/${owner}/${repo}`;
  const resolvedCommitSha = String(
    commit?.sha || String(commitUrl || "").match(/\/commit\/([0-9a-f]{7,40})/)?.[1] || "",
  );
  const customFolder = safeRelativePath(prefix);
  const fallbackSiteUrl = githubPagesFallbackUrl(owner, repo);
  const siteUrl = safeSiteUrl(pages?.url) || fallbackSiteUrl;
  const pagesConfigured = !pages?.error && Boolean(siteUrl);
  const customUrl = pages?.customDomain
    ? `https://${pages.customDomain}/`
    : "";
  // A website link is always produced automatically, even when Pages settings
  // could not be read back; the repo link remains separate.
  const target = customUrl || siteUrl || repoUrl;

  let message;
  if (pages?.error) {
    message =
      `Files were pushed, but GitHub Pages could not be ${pages.configured ? "updated" : "enabled"} automatically: ${pages.error} ` +
      `Open ${repoUrl}/settings/pages, set Source to "${branchName}" / root, and save.`;
  } else if (pagesConfigured) {
    message = usedDefault
      ? `Published to the default branch (${branchName}). GitHub Pages is configured; it can take a minute to go live.`
      : `GitHub Pages is configured; it can take a minute to go live.`;
    if (pages.customDomain) {
      message += ` Custom domain: ${pages.customDomain}. Point its DNS at GitHub Pages and wait for the certificate.`;
    }
  } else {
    message = `Files pushed to ${branchName}. Enable GitHub Pages in Settings → Pages if it is not live yet.`;
  }
  if (customFolder && customFolder !== "docs") {
    message += ` Note: GitHub Pages only serves the repository root or /docs, so files in "${customFolder}" will not appear on the live site.`;
  }

  return {
    provider: "github",
    title: "Pushed to GitHub",
    url: target,
    previewUrl: customUrl && siteUrl && siteUrl !== customUrl ? siteUrl : "",
    repoUrl,
    repoFullName: repository?.full_name || `${owner}/${repo}`,
    commitSha: resolvedCommitSha,
    commitUrl: commitUrl || commit?.html_url || "",
    commitMessage: String(
      commitMessage || commit?.message || "Deploy static site from Infinitely Studio",
    ),
    owner,
    repo,
    branch: branchName,
    fileCount: files.length,
    writeMode,
    pagesConfigured,
    pagesStatus: pages?.status || "",
    pagesError: pages?.error || "",
    customDomain: pages?.customDomain || "",
    message,
  };
}

// Build and push one commit, re-reading the branch head on every attempt.
// GitHub rejects a ref update when another writer moved the branch after we
// read it; rebuilding on the current head makes that a normal fast-forward.
async function pushGithubCommit({ repoApi, branchName, prefix, files, headers, message, onProgress }) {
  const treeEntries = [];
  let uploadedFiles = 0;
  const reportFile = () => {
    uploadedFiles += 1;
    emitProgress(
      onProgress,
      12 + (uploadedFiles / Math.max(files.length, 1)) * 55,
      "uploading",
      `Uploading GitHub files (${uploadedFiles}/${files.length})…`,
    );
  };

  for (const file of files) {
    const filePath = prefix ? `${prefix}/${file.path}` : file.path;
    if (isTextFile(file.path)) {
      treeEntries.push({
        path: filePath,
        mode: "100644",
        type: "blob",
        content: file.buffer.toString("utf8"),
      });
      reportFile();
      continue;
    }

    const blob = await request(
      `${repoApi}/git/blobs`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ content: file.buffer.toString("base64"), encoding: "base64" }),
      },
      { label: "GitHub file upload" },
    );
    treeEntries.push({ path: filePath, mode: "100644", type: "blob", sha: blob.sha });
    reportFile();
  }

  const maxAttempts = 6;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const ref = await request(
      `${repoApi}/git/ref/heads/${encodeURIComponent(branchName)}`,
      { headers },
      { label: "GitHub branch" },
    );
    const parentSha = String(ref?.object?.sha || "");
    if (!parentSha) throw new Error("GitHub did not return the current branch commit.");

    const parentCommit = await request(
      `${repoApi}/git/commits/${parentSha}`,
      { headers },
      { label: "GitHub parent commit" },
    );
    if (!parentCommit?.tree?.sha) {
      throw new Error("GitHub did not return the current branch tree.");
    }

    const createdTree = await request(
      `${repoApi}/git/trees`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree: treeEntries }),
      },
      { label: "GitHub tree" },
    );

    // A unique committer date creates a new commit object even when the files
    // and message are identical, so every deploy produces a real push event.
    const commit = await request(
      `${repoApi}/git/commits`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: String(message || "Deploy static site from Infinitely Studio").slice(0, 200),
          tree: createdTree.sha,
          parents: [parentSha],
          committer: {
            name: "Infinitely Studio",
            email: "deploy@infinitely.studio",
            date: new Date().toISOString(),
          },
        }),
      },
      { label: "GitHub commit" },
    );

    // Last freshness check immediately before the write. If a different writer
    // moved the branch while the commit was being built, rebuild instead of
    // sending a PATCH that GitHub would certainly reject.
    const currentRef = await request(
      `${repoApi}/git/ref/heads/${encodeURIComponent(branchName)}`,
      { headers },
      { label: "GitHub branch" },
    );
    if (String(currentRef?.object?.sha || "") !== parentSha) {
      lastError = new Error("GitHub branch update: reference moved before write (stale ref).");
      if (attempt === maxAttempts) break;
      await delay(300 * attempt);
      continue;
    }

    emitProgress(
      onProgress,
      72 + attempt * 2,
      "publishing",
      `Updating GitHub branch (attempt ${attempt})…`,
    );
    try {
      const updated = await request(
        `${repoApi}/git/refs/heads/${encodeURIComponent(branchName)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ sha: commit.sha, force: false }),
        },
        { label: "GitHub branch update" },
      );
      if (updated?.object?.sha && String(updated.object.sha) !== commit.sha) {
        throw new Error("GitHub branch update: reference moved after write (stale ref).");
      }
      emitProgress(onProgress, 84, "publishing", "GitHub branch updated.");
      return { commit, parentSha, attempts: attempt };
    } catch (error) {
      lastError = error;
      if (!isRefUpdateRace(error) || attempt === maxAttempts) throw error;
      await delay(400 * attempt);
    }
  }

  throw lastError || new Error("GitHub could not update the branch.");
}

async function deployGithub(payload = {}, onProgress) {
  const saved = loadCredentials().github || {};
  const token = String(payload.token || saved.token || "").trim();
  let owner = String(payload.owner || saved.owner || "").trim();
  let repo = cleanGithubRepo(payload.repo ?? saved.repo ?? "");
  // Only the explicit current form value is honored. Saved branches are ignored
  // so reopening Deploy cannot silently move the site off the default branch.
  const branch = String(payload.branch || "").trim();
  const prefix = safeRelativePath(payload.path ?? saved.path ?? "");
  const customDomain = normalizeDomain(payload.customDomain || saved.customDomain);

  if (!token) throw new Error("Add your GitHub token first.");
  emitProgress(onProgress, 5, "preparing", "Preparing GitHub upload…");

  const headers = githubHeaders(token);
  const login = await getGithubLogin(headers);
  if (!owner) owner = login;
  if (!repo) {
    throw new Error("Add a GitHub repository name. There is no default repository.");
  }
  if (!owner) throw new Error("Add a GitHub owner and repository name.");

  const repository = await ensureGithubRepo(owner, repo, headers, login);
  // Authoritative preflight: a real write, with a Contents API fallback for
  // fine-grained tokens that reject the Git Data API.
  const writeMode = await githubWriteProbe(owner, repo, headers);
  const { branch: branchName, usedDefault } = await resolveGithubBranch(
    owner,
    repo,
    branch,
    repository,
    headers,
  );
  if (customDomain && saved.customDomain !== customDomain) {
    saved.customDomain = customDomain;
    await persistCredentials();
  }

  const files = await readStaticFiles(payload.file);
  const repoApi = `${GITHUB_API}/repos/${owner}/${repo}`;
  emitProgress(onProgress, 12, "uploading", "Starting GitHub file upload…");

  if (writeMode === "contents") {
    const commitUrl = await deployGithubViaContents({
      owner,
      repo,
      branch: branchName,
      prefix,
      files,
      headers,
      message: payload.message,
      onProgress,
    });
    emitProgress(onProgress, 88, "verifying", "Configuring GitHub Pages…");
    let pages = await configureGithubPages(
      owner,
      repo,
      branchName,
      prefix,
      headers,
      customDomain,
    );
    pages = await resolveGithubPagesUrl(owner, repo, headers, pages, customDomain);
    emitProgress(onProgress, 100, "done", "GitHub deploy complete.");

    return githubDeployResult({
      repository,
      owner,
      repo,
      branchName,
      usedDefault,
      files,
      writeMode,
      commitUrl,
      commitMessage: payload.message,
      pages,
      prefix,
    });
  }

  let commit;
  let commitUrl = "";
  try {
    ({ commit } = await pushGithubCommit({
      repoApi,
      branchName,
      prefix,
      files,
      headers,
      message: payload.message,
      onProgress,
    }));
  } catch (error) {
    if (!isRefUpdateRace(error)) throw error;

    // A real concurrent writer can still move the branch after all safe
    // rebuilds, or GitHub can keep serving a stale ref. Fall back to per-file
    // Contents API writes instead of failing the deploy or force-pushing.
    emitProgress(
      onProgress,
      84,
      "publishing",
      "Branch changed during upload — publishing files individually…",
    );
    try {
      commitUrl = await deployGithubViaContents({
        owner,
        repo,
        branch: branchName,
        prefix,
        files,
        headers,
        message: payload.message,
        onProgress,
        progressStart: 84,
        progressEnd: 88,
      });
    } catch (fallbackError) {
      throw new Error(
        "GitHub kept rejecting the branch update because another writer changed the branch " +
          "while the site was uploading. The safe retry and the per-file fallback both failed; " +
          "nothing was force-pushed or overwritten. " +
          `Details: ${fallbackError?.message || error.message}`,
      );
    }
  }

  emitProgress(onProgress, 88, "verifying", "Configuring GitHub Pages…");
  let pages = await configureGithubPages(
    owner,
    repo,
    branchName,
    prefix,
    headers,
    customDomain,
  );
  pages = await resolveGithubPagesUrl(owner, repo, headers, pages, customDomain);
  emitProgress(onProgress, 100, "done", "GitHub deploy complete.");

  return githubDeployResult({
    repository,
    owner,
    repo,
    branchName,
    usedDefault,
    files,
    writeMode,
    commit,
    commitUrl,
    pages,
    prefix,
  });
}

// ---------------------------------------------------------------------------
// Static folder
// ---------------------------------------------------------------------------

async function saveToFolder(payload = {}, onProgress) {
  emitProgress(onProgress, 5, "preparing", "Preparing static folder export…");
  const selection = await dialog.showOpenDialog({
    title: "Choose a folder for the static website",
    properties: ["openDirectory", "createDirectory"],
  });

  if (selection.canceled || !selection.filePaths?.[0]) return { canceled: true };

  const root = path.resolve(selection.filePaths[0]);
  const files = await readStaticFiles(payload.file);
  emitProgress(onProgress, 10, "writing", "Writing static files to folder…");

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const target = path.resolve(root, file.path);
    if (target !== root && !target.startsWith(root + path.sep)) {
      throw new Error(`Unsafe path in static site archive: ${file.path}`);
    }
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(target, file.buffer);
    emitProgress(
      onProgress,
      10 + ((index + 1) / Math.max(files.length, 1)) * 86,
      "writing",
      `Writing static files (${index + 1}/${files.length})…`,
    );
  }
  emitProgress(onProgress, 100, "done", "Static folder export complete.");

  return {
    canceled: false,
    provider: "folder",
    title: "Static site exported",
    path: root,
    fileCount: files.length,
    message: `${files.length} files written to the selected folder.`,
  };
}

// ---------------------------------------------------------------------------
// IPC registration
// ---------------------------------------------------------------------------

// Two overlapping GitHub pushes can read the same parent and make GitHub reject
// the second ref update. Serializing pushes keeps the retry loop effective and
// turns a potential "Update is not a fast forward" into a normal second push.
let githubDeployQueue = Promise.resolve();
function queueGithubDeploy(payload, onProgress) {
  const run = githubDeployQueue.then(
    () => deployGithub(payload, onProgress),
    () => deployGithub(payload, onProgress),
  );
  githubDeployQueue = run.catch(() => {});
  return run;
}

// MCP publish path. The tool layer never accepts or returns a token; the saved
// credential in this main process is the only source. Progress stays silent to
// MCP and is reported only by the result metadata.
function mcpGithubDeploy(payload = {}) {
  const { token: _ignoredToken, ...safePayload } = payload || {};
  const projectId = cleanProjectId(safePayload.projectId);
  return queueGithubDeploy(safePayload, () => {}).then((result) =>
    rememberDeployResult({ ...result, projectId }),
  );
}

function registerDeployIpc() {
  secureHandle("deploy:credentials:status", () => credentialStatus());
  secureHandle("deploy:credentials:reveal", (_event, provider) =>
    revealCredential(provider),
  );
  secureHandle("deploy:credentials:set", (_event, provider, values) => setCredentials(provider, values));
  secureHandle("deploy:credentials:clear", (_event, provider) => clearCredentials(provider));
  secureHandle("deploy:sites:list", (_event, payload) =>
    listDeployedSites(payload?.projectId),
  );
  secureHandle("deploy:sites:add", (_event, payload) => addDeployedSite(payload || {}));
  secureHandle("deploy:sites:sync", (_event, payload) => syncDeploySite(payload || {}));
  secureHandle("deploy:sites:remove", (_event, payload) =>
    removeDeployedSite(payload || {}),
  );
  secureHandle("deploy:sites:clear", (_event, payload) =>
    clearDeployedSites(payload || {}),
  );
  secureHandle("deploy:sites:adopt-legacy", (_event, payload) =>
    adoptLegacyDeployedSites(payload || {}),
  );
  secureHandle("deploy:cloudflare:accounts", (_event, payload) =>
    listCloudflareAccounts(payload?.token),
  );
  secureHandle("deploy:cloudflare:check", (_event, payload) =>
    checkCloudflareAccess(payload || {}),
  );
  secureHandle("deploy:github:identity", (_event, payload) =>
    getGithubLogin(githubHeaders(String(payload?.token || "").trim())).then(
      (login) => ({ login }),
    ),
  );
  secureHandle("deploy:github:check", (_event, payload) =>
    checkGithubAccess(payload || {}),
  );
  secureHandle("deploy:github:history", (_event, payload) =>
    getGithubHistory(payload || {}),
  );
  secureHandle("deploy:netlify", async (event, payload) =>
    rememberDeployResult({
      ...(await deployNetlify(payload, progressEmitter(event, payload))),
      projectId: cleanProjectId(payload?.projectId),
    }),
  );
  secureHandle("deploy:netlify:status", () => checkNetlifyStatus());
  secureHandle("deploy:cloudflare", async (event, payload) =>
    rememberDeployResult({
      ...(await deployCloudflare(payload, progressEmitter(event, payload))),
      projectId: cleanProjectId(payload?.projectId),
    }),
  );
  secureHandle("deploy:github", async (event, payload) =>
    rememberDeployResult({
      ...(await queueGithubDeploy(payload, progressEmitter(event, payload))),
      projectId: cleanProjectId(payload?.projectId),
    }),
  );
  secureHandle("deploy:save-folder", (event, payload) =>
    saveToFolder(payload, progressEmitter(event, payload)),
  );
}

module.exports = {
  registerDeployIpc,
  progressEmitter,
  credentialStatus,
  checkGithubAccess,
  mcpGithubDeploy,
  listDeployedSites,
  addDeployedSite,
  removeDeployedSite,
  clearDeployedSites,
  rememberDeployResult,
  syncDeploySite,
};
