import { Button } from "@/components/Protos/Button";
import { Icons } from "@/components/Icons/Icons";
import { Input } from "@/components/Editor/Protos/Input";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { db } from "@/helpers/db";
import {
  getProjectData,
  getProjectId,
  getStaticSiteZip,
  isWordpress,
} from "@/helpers/functions";
import { checkFeaturesLimit } from "@/helpers/projectPlanLimit";
import { useBusyCallback, useTasksState } from "@/hooks/useBusyCallback";
import { usePlanLimitDialog } from "@/hooks/usePlanLimitDialog";
import { electronApi } from "@/utils/electronApi";
import { useEditorMaybe } from "@grapesjs/react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

/* -------------------------------------------------------------------------- */
/* Deploy progress + background feedback                                       */
/* -------------------------------------------------------------------------- */

// These live at module scope so a deploy keeps reporting progress, and keeps
// its final result for the next open, even after the modal unmounts. Errors are
// never toasted from a closed modal; they are shown inside it when it returns.
let progressListenerAttached = false;
let activeProgressToastId = null;
let activeRequestId = "";
let pendingDeployFeedback = null;

function ensureDeployProgressListener() {
  if (progressListenerAttached || !electronApi?.deploy?.onProgress) return;
  electronApi.deploy.onProgress((info) => {
    const requestId = String(info?.requestId || "");
    if (!requestId || requestId !== activeRequestId || !activeProgressToastId) return;

    const percent = Math.max(0, Math.min(100, Number(info.percent) || 0));
    toast.update(activeProgressToastId, {
      render: (
        <ToastMsgInfo msg={`${info.message || info.phase || "Deploying"} ${percent}%`} />
      ),
      progress: percent / 100,
      autoClose: false,
      isLoading: true,
    });
  });
  progressListenerAttached = true;
}

function startDeployProgress(message) {
  if (activeProgressToastId) toast.dismiss(activeProgressToastId);
  activeProgressToastId = toast.loading(<ToastMsgInfo msg={message} />, {
    autoClose: false,
  });
}

function finishDeployProgress({ ok, message, silent = false }) {
  const toastId = activeProgressToastId;
  activeProgressToastId = null;
  activeRequestId = "";
  if (!toastId) return;

  if (silent) {
    toast.dismiss(toastId);
    return;
  }

  toast.update(toastId, {
    render: <ToastMsgInfo msg={message} />,
    type: ok ? "success" : "error",
    isLoading: false,
    // Deploy errors are long and need action. Never auto-dismiss them; the
    // user closes them only after reading (or reopens Deploy for the inline copy).
    autoClose: ok ? 3500 : false,
    closeOnClick: ok,
    progress: 1,
    progressClassName: ok ? "bg-[#07bc0c]" : "bg-[red]",
  });
}

function newDeployRequestId() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    `deploy-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

/* -------------------------------------------------------------------------- */
/* Brand marks                                                                 */
/* -------------------------------------------------------------------------- */

const NetlifyMark = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
    <path d="M12 2.5 21.5 12 12 21.5 2.5 12 12 2.5Z" stroke="currentColor" strokeWidth="1.6" />
    <path d="M12 2.5 17.3 7.8 12 13.1 6.7 7.8 12 2.5Z" fill="currentColor" opacity=".9" />
    <path d="M12 13.1 17.3 18.4 12 21.5 6.7 18.4 12 13.1Z" fill="currentColor" opacity=".35" />
  </svg>
);

const CloudflareMark = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
    <path
      d="M7 18.5h10.2a3.8 3.8 0 0 0 .4-7.6 5.8 5.8 0 0 0-11-1.5A4.6 4.6 0 0 0 7 18.5Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M12 2v2M5.2 5l1.4 1.4M18.8 5l-1.4 1.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const GithubMark = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M12 .5C5.37.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.2 11.39.6.11.82-.26.82-.58v-2.2c-3.34.72-4.04-1.42-4.04-1.42-.55-1.4-1.34-1.77-1.34-1.77-1.1-.75.08-.73.08-.73 1.21.09 1.85 1.25 1.85 1.25 1.08 1.85 2.83 1.31 3.52 1 .11-.78.42-1.31.77-1.61-2.67-.3-5.48-1.34-5.48-5.95 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.62-2.82 5.64-5.5 5.94.43.37.82 1.1.82 2.22v3.29c0 .32.22.7.83.58A12.01 12.01 0 0 0 24 12.5C24 5.87 18.63.5 12 .5Z" />
  </svg>
);

const FolderMark = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
    <path
      d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M3 10.5h18" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

const PROVIDERS = [
  {
    id: "netlify",
    label: "Netlify",
    description: "Choose your .netlify.app name",
    color: "#2DE1C2",
    Icon: NetlifyMark,
  },
  {
    id: "cloudflare",
    label: "Cloudflare Pages",
    description: "Choose your .pages.dev name",
    color: "#F6821F",
    Icon: CloudflareMark,
  },
  {
    id: "github",
    label: "GitHub",
    description: "Commit + GitHub Pages",
    color: "#A5B4FC",
    Icon: GithubMark,
  },
  {
    id: "folder",
    label: "Static folder",
    description: "Save files on this computer",
    color: "#C084FC",
    Icon: FolderMark,
  },
];

const EMPTY_FORMS = {
  netlify: { token: "", siteId: "", subdomain: "", customDomain: "" },
  cloudflare: {
    token: "",
    accountId: "",
    projectName: "",
    customDomain: "",
  },
  github: {
    token: "",
    owner: "",
    repo: "",
    branch: "main",
    path: "",
    customDomain: "",
    message: "Deploy static site from Infinitely Studio",
  },
};

// Explicit keys let useBusyCallback keep these tasks "loading" in Recoil even
// when the modal is closed and remounted while an IPC deploy is still running.
const DEPLOY_TASK_KEYS = {
  deploy: "deploy-modal:deploy",
  export: "deploy-modal:export",
  save: "deploy-modal:save-credentials",
  fallback: "deploy-modal:cloudflare-fallback",
};

// Builder UI tokens with the publish-center glass/gradient treatment.
const inputClass =
  "!w-full !rounded-xl !border !border-border-default/50 !bg-surface-main/70 !px-3 !py-2.5 !text-sm !font-normal !text-text-primary placeholder:!text-slate-500 !outline-none transition focus:!border-brand-primary focus:!bg-surface-main";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

const ghostButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border-default/50 bg-surface-tertiary/50 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-brand-primary/60 hover:bg-surface-tertiary hover:text-white disabled:cursor-not-allowed disabled:opacity-50";

// Older builds saved this as a repo default. It is only recognized here to be
// erased; it is never used as a default or shown in the input.
const LEGACY_DEFAULT_REPO = "infinitely-site";
function cleanGithubRepo(value) {
  const clean = String(value || "").trim();
  return clean.toLowerCase() === LEGACY_DEFAULT_REPO ? "" : clean;
}

// No implicit GitHub repository name.
const slugify = (value, fallback = "") =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50) || fallback;

// Deploy addresses belong to the project open in the editor. Reading it at
// call time keeps background deploys and quick project switches isolated.
function activeProjectId() {
  return Number(getProjectId()) || 0;
}

// Only the non-secret repository name is remembered in project data. Tokens
// stay in the encrypted desktop credential store and never reach IndexedDB.
async function persistGithubRepo(repo) {
  const value = cleanGithubRepo(repo);
  const projectId = activeProjectId();
  if (!projectId) return false;
  try {
    const project = await db.projects.get(projectId);
    if (!project || (project.github_repo || "") === value) return true;
    // Clearing the field removes the remembered repo; it must not restore a
    // hidden default the next time the project opens.
    await db.projects.update(projectId, { github_repo: value });
    return true;
  } catch {
    // Repo memory is a convenience. A locked/legacy DB must never block deploy.
    return false;
  }
}

// Deploy addresses belong to THIS project, not to the desktop credential
// store. The Cloudflare Pages project name/subdomain and the Netlify subdomain
// are remembered in project data (like github_repo above) so opening project B
// never shows project A's domain. Tokens/account ids stay global + encrypted.
async function persistDeployAddress(provider, patch = {}) {
  const projectId = activeProjectId();
  if (!projectId) return false;
  const allowed = ["cloudflare", "netlify"];
  if (!allowed.includes(provider)) return false;
  try {
    const project = await db.projects.get(projectId);
    if (!project) return false;
    const deploy = { ...(project.deploy || {}) };
    const current = { ...(deploy[provider] || {}) };
    for (const [key, value] of Object.entries(patch)) {
      const clean = String(value ?? "").trim();
      if (clean) current[key] = clean;
      else delete current[key];
    }
    deploy[provider] = current;
    await db.projects.update(projectId, { deploy });
    return true;
  } catch {
    // Address memory is a convenience. A locked/legacy DB must never block deploy.
    return false;
  }
}

function downloadZip(site) {
  const blob = new Blob([site.file], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = site.name?.endsWith(".zip")
    ? site.name
    : `${site.name || "site"}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const Field = ({ label, hint, action, children }) => (
  <div className="block">
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-slate-300">{label}</span>
      {action}
    </div>
    {children}
    {hint && (
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{hint}</p>
    )}
  </div>
);

const HintLink = ({ href, children }) => (
  <button
    type="button"
    className="font-semibold text-blue-400 underline-offset-2 hover:text-blue-300 hover:underline"
    onClick={() => {
      if (electronApi?.openExternal) {
        electronApi.openExternal(href).catch(() => {});
        return;
      }
      window.open(href, "_blank", "noopener,noreferrer");
    }}
  >
    {children}
  </button>
);

const MiniAction = ({ children, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="rounded-lg bg-blue-500/15 px-2.5 py-1 text-[11px] font-bold text-blue-300 transition hover:bg-blue-500/25 disabled:opacity-50"
  >
    {children}
  </button>
);

const formatHistoryDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const CommitRow = ({ commit, onOpen }) => (
  <li className="rounded-xl border border-border-default/40 bg-surface-main/40 px-3 py-2 transition hover:border-brand-primary/50 hover:bg-brand-primary/[0.06]">
    <div className="flex items-start justify-between gap-3">
      <button
        type="button"
        onClick={() => onOpen(commit.url)}
        className="min-w-0 flex-1 text-left"
      >
        <p className="truncate text-xs font-semibold text-slate-200">
          {commit.title || "(no commit message)"}
        </p>
        {commit.message && commit.message !== commit.title && (
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
            {commit.message}
          </p>
        )}
      </button>
      {commit.shortSha && (
        <span className="shrink-0 rounded-md bg-surface-tertiary px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
          {commit.shortSha}
        </span>
      )}
    </div>
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
      <span>{commit.author || "Unknown"}</span>
      {commit.date && <span>{formatHistoryDate(commit.date)}</span>}
      {commit.url && (
        <button
          type="button"
          onClick={() => onOpen(commit.url)}
          className="font-semibold text-blue-400 hover:text-blue-300"
        >
          View ↗
        </button>
      )}
    </div>
  </li>
);

const HistoryEmpty = ({ children }) => (
  <div className="rounded-xl border border-dashed border-border-default/50 bg-surface-main/30 px-4 py-6 text-center text-xs leading-relaxed text-slate-500">
    {children}
  </div>
);

export const DeployModal = () => {
  const editor = useEditorMaybe();
  const { showPlanLimitDialog } = usePlanLimitDialog();
  const [wordpressMode] = useState(() => isWordpress());
  const [provider, setProvider] = useState(() =>
    isWordpress() ? "github" : "netlify",
  );
  const [status, setStatus] = useState({ desktop: Boolean(electronApi?.deploy) });
  const [forms, setForms] = useState(EMPTY_FORMS);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [cfAccounts, setCfAccounts] = useState([]);
  const [cfBusy, setCfBusy] = useState(false);
  const [cfCheck, setCfCheck] = useState(null);
  const [cfCheckBusy, setCfCheckBusy] = useState(false);
  const [ghLogin, setGhLogin] = useState("");
  const [ghBusy, setGhBusy] = useState(false);
  const [ghCheck, setGhCheck] = useState(null);
  const [ghCheckBusy, setGhCheckBusy] = useState(false);
  const [ghHistory, setGhHistory] = useState(null);
  const [ghHistoryBusy, setGhHistoryBusy] = useState(false);
  const [netlifyChecking, setNetlifyChecking] = useState(false);
  const [sites, setSites] = useState([]);
  const [sitesBusy, setSitesBusy] = useState(false);
  const [showAddSite, setShowAddSite] = useState(false);
  const [confirmClearSites, setConfirmClearSites] = useState(false);
  const [newSiteLabel, setNewSiteLabel] = useState("");
  const [newSiteUrl, setNewSiteUrl] = useState("");
  const ghAutoLoadKey = useRef("");
  const githubRepoEditedRef = useRef(false);
  const lastSiteRef = useRef(null);
  const mountedRef = useRef(true);

  const desktopReady = Boolean(electronApi?.deploy);
  const projectId = activeProjectId();
  const visibleProviders = wordpressMode
    ? PROVIDERS.filter((item) => item.id === "github" || item.id === "folder")
    : PROVIDERS;
  const activeProvider =
    visibleProviders.find((item) => item.id === provider) || visibleProviders[0];
  const saved = status[provider] || {};
  const form = forms[provider] || {};
  // The saved-website UI was removed for every provider; the deploy result now
  // owns the website link. This derived list is kept only so backend address-book
  // state stays project-scoped for MCP status.
  const visibleSites =
    provider === "folder" || provider === "github"
      ? []
      : sites.filter(
          (site) => site.provider === provider && site.projectId === projectId,
        );

  // The saved-list UI was removed, but a deploy that already happened must still
  // be visible as soon as its provider tab opens.
  const latestSite =
    provider === "folder"
      ? null
      : sites
          .filter(
            (site) =>
              site.provider === provider &&
              site.projectId === projectId &&
              /^https?:\/\/\S+$/i.test(String(site.url || "")),
          )
          .slice()
          .sort((a, b) =>
            String(b.deployedAt || "").localeCompare(String(a.deployedAt || "")),
          )[0] || null;

  // The saved-link preview uses THIS project's deploy fields only (seeded from
  // project data on mount and kept in step by the deploy result). The global
  // credential store is shared across projects, so reading it here would show
  // another project's address. Empty project fields mean no preview link.
  const normalizeCloudflarePagesName = (value) => {
    let raw = String(value ?? "").trim();
    if (!raw) return "";
    const hadPagesHost = /(?:^https?:\/\/|\.pages\.dev\b|\/)/i.test(raw);
    if (/^https?:\/\//i.test(raw)) {
      try {
        raw = new URL(raw).hostname;
      } catch {
        raw = raw.replace(/^https?:\/\//i, "");
      }
    }
    raw = raw.split(/[/?#]/, 1)[0].trim().toLowerCase();
    for (let i = 0; i < 4; i += 1) {
      const next = raw
        .replace(/\.pages\.dev$/i, "")
        .replace(hadPagesHost ? /-pages-dev$/i : /(?!)/, "")
        .replace(/\.+$/g, "");
      if (next === raw) break;
      raw = next;
    }
    return slugify(raw);
  };
  // The "Deployed website" link reflects REALITY ONLY: a site that was
  // actually deployed for this project (the per-project sites list). Typing a
  // subdomain in the form must never fabricate a link for a site that does
  // not exist yet - the link appears after a successful deploy.
  const visibleSiteUrl = latestSite?.url || "";
  const displayResult =
    result &&
    (result.provider === provider ||
      (provider === "netlify" && result.provider === "cloudflare"))
      ? result
      : null;

  const ghBranches = ghHistory?.ok ? ghHistory.branches || [] : [];
  const ghCommitCount = ghBranches.reduce(
    (total, branch) => total + (branch.commits?.length || 0),
    0,
  );

  const refreshStatus = useCallback(async () => {
    if (!electronApi?.deploy?.credentials?.status) return;
    try {
      const next = await electronApi.deploy.credentials.status();
      if (!mountedRef.current) return;
      setStatus(next || { desktop: true });

      setForms((current) => ({
        ...current,
        netlify: {
          ...current.netlify,
          siteId: next?.netlify?.siteId || current.netlify.siteId,
          // The subdomain is PER-PROJECT (project data seeds it on mount and
          // deploy flows update it). The global credential store must never
          // leak another project's subdomain into this form.
          customDomain:
            next?.netlify?.customDomain || current.netlify.customDomain,
        },
        cloudflare: {
          ...current.cloudflare,
          accountId: next?.cloudflare?.accountId || current.cloudflare.accountId,
          // Same: Pages project name/subdomain belong to THIS project. Only
          // the account id (account-level) is restored from the global store.
          customDomain:
            next?.cloudflare?.customDomain || current.cloudflare.customDomain,
        },
        github: {
          ...current.github,
          owner: next?.github?.owner || current.github.owner,
          // The active project's repo wins. A legacy default saved by an older
          // build is treated as empty, and an explicit edit is never overwritten.
          repo: (() => {
            const currentRepo = cleanGithubRepo(current.github.repo);
            const statusRepo = cleanGithubRepo(next?.github?.repo);
            return githubRepoEditedRef.current
              ? currentRepo
              : currentRepo || statusRepo;
          })(),
          // Branches are not restored from saved credentials: start at main
          // and let Check access replace it with the repository default.
          branch: current.github.branch,
          path: next?.github?.path || current.github.path,
          customDomain:
            next?.github?.customDomain || current.github.customDomain,
        },
      }));
    } catch (error) {
      console.error("[deploy] status failed:", error);
    }
  }, []);

  useEffect(() => {
    let alive = true;

    const restoreSavedTokens = async () => {
      if (!electronApi?.deploy?.credentials?.reveal) return;
      const providers = ["netlify", "cloudflare", "github"];
      const revealed = await Promise.all(
        providers.map(async (item) => {
          try {
            const value = await electronApi.deploy.credentials.reveal(item);
            return [item, String(value?.token || "")];
          } catch {
            return [item, ""];
          }
        }),
      );

      if (!alive) return;
      setForms((current) => {
        const next = { ...current };
        for (const [item, token] of revealed) {
          // Never overwrite something the user typed while this was loading.
          if (token && !next[item]?.token) {
            next[item] = { ...next[item], token };
          }
        }
        return next;
      });
    };

    // Old address-book rows were written before projects owned their links.
    // Claim only rows that contain this project's name or saved repo, so an
    // existing GitHub Pages link stays with its project and vanishes elsewhere.
    const adoptLegacySites = async (data) => {
      const id = activeProjectId();
      if (!id || !electronApi?.deploy?.sites?.adoptLegacy) return;
      try {
        const tokens = [
          data?.name,
          slugify(data?.name),
          data?.github_repo,
        ].filter(Boolean);
        const list = await electronApi.deploy.sites.adoptLegacy({
          projectId: id,
          tokens,
        });
        if (alive && Array.isArray(list)) setSites(list);
      } catch {
        // Migration is best-effort; newly saved links are already isolated.
      }
    };

    const hydrate = async () => {
      try {
        await refreshStatus();
      } catch {
        // A stale desktop credential store must not block project defaults.
      }
      await restoreSavedTokens();

      try {
        const data = await getProjectData();
        if (!alive) return;
        await adoptLegacySites(data);
        // No hidden defaults. Netlify subdomain, Cloudflare Pages project name
        // and GitHub repo stay empty unless the user entered/saved them.
        const name = slugify(data?.name);
        const rawSavedRepo = String(data?.github_repo || "").trim();
        const savedRepo = cleanGithubRepo(rawSavedRepo);
        if (rawSavedRepo && !savedRepo) await persistGithubRepo("");
        // Per-project deploy addresses: project data WINS over the global
        // credential store, and an empty value stays empty - another project's
        // subdomain must never leak into this project's tab.
        const projectDeploy = data?.deploy || {};
        setForms((current) => ({
          ...current,
          netlify: {
            ...current.netlify,
            subdomain: String(projectDeploy?.netlify?.subdomain ?? ""),
          },
          cloudflare: {
            ...current.cloudflare,
            projectName: String(projectDeploy?.cloudflare?.projectName ?? ""),
            subdomain: String(projectDeploy?.cloudflare?.subdomain ?? ""),
          },
          github: {
            ...current.github,
            repo: githubRepoEditedRef.current
              ? current.github.repo
              : savedRepo || current.github.repo,
          },
        }));
      } catch {
        // The builder still works if the active project row cannot be read.
      }
    };

    void hydrate();

    return () => {
      alive = false;
    };
  }, [refreshStatus]);

  const setField = (key, value) => {
    setForms((current) => ({
      ...current,
      [provider]: { ...current[provider], [key]: value },
    }));
  };

  const [saveCredentials] = useBusyCallback(
    async () => {
      if (!desktopReady || provider === "folder") return;
      try {
        await electronApi.deploy.credentials.set(provider, form);
        if (provider === "github") await persistGithubRepo(form.repo);
        // Keep the token visible after saving so the setup field always
        // reflects what is actually stored on this device.
        await refreshStatus();
        if (mountedRef.current) toast.success(<ToastMsgInfo msg="Saved securely" />);
      } catch (error) {
        const message = error?.message || "Could not save";
        if (mountedRef.current) {
          setError(message);
          toast.error(<ToastMsgInfo msg={message} />);
        } else {
          pendingDeployFeedback = {
            ...(pendingDeployFeedback || {}),
            error: message,
          };
        }
      }
    },
    { key: DEPLOY_TASK_KEYS.save },
  );

  const clearCredentials = async () => {
    if (!desktopReady || provider === "folder") return;
    try {
      await electronApi.deploy.credentials.clear(provider);
      if (mountedRef.current) {
        setForms((current) => ({
          ...current,
          [provider]: { ...current[provider], token: "" },
        }));
        setGhCheck(null);
        setGhHistory(null);
        ghAutoLoadKey.current = "";
      }
      await refreshStatus();
      if (mountedRef.current)
        toast.info(<ToastMsgInfo msg="Saved credentials cleared" />);
    } catch (error) {
      const message = error?.message || "Could not clear";
      if (mountedRef.current) {
        setError(message);
        toast.error(<ToastMsgInfo msg={message} />);
      } else {
        pendingDeployFeedback = {
          ...(pendingDeployFeedback || {}),
          error: message,
        };
      }
    }
  };

  const detectCloudflareAccounts = async () => {
    if (!desktopReady) return;
    setCfBusy(true);
    setError("");
    try {
      const accounts = await electronApi.deploy.cloudflareAccounts({
        token: forms.cloudflare.token,
      });
      setCfAccounts(accounts || []);
      if (accounts?.length === 1) {
        setForms((current) => ({
          ...current,
          cloudflare: { ...current.cloudflare, accountId: accounts[0].id },
        }));
      }
    } catch (error) {
      setError(
        `${error?.message || "Could not detect accounts"}. You can paste the account ID manually below.`,
      );
    } finally {
      setCfBusy(false);
    }
  };

  const checkCloudflareAccess = async () => {
    if (!desktopReady) return;
    setCfCheckBusy(true);
    setError("");
    try {
      const info = await electronApi.deploy.cloudflareCheck({
        token: forms.cloudflare.token,
        accountId: forms.cloudflare.accountId,
        projectName: forms.cloudflare.projectName,
      });
      setCfCheck(info);
      if (info?.accounts?.length) setCfAccounts(info.accounts);
      const nextSubdomain = normalizeCloudflarePagesName(info?.subdomain || "");
      setForms((current) => ({
        ...current,
        cloudflare: {
          ...current.cloudflare,
          accountId: info?.account?.id || current.cloudflare.accountId,
          projectName:
            info?.subdomainMismatch && nextSubdomain
              ? nextSubdomain
              : current.cloudflare.projectName,
        },
      }));
      if (info?.subdomainMismatch && nextSubdomain) {
        setError(
          `Cloudflare assigned the real Pages address https://${nextSubdomain}.pages.dev/ for project "${forms.cloudflare.projectName}". I updated the Pages subdomain/project name field to the working value.`,
        );
      }
    } catch (error) {
      setCfCheck({
        ok: false,
        message: error?.message || "Could not check Cloudflare access.",
      });
    } finally {
      setCfCheckBusy(false);
    }
  };

  const detectGithubLogin = async () => {
    if (!desktopReady) return;
    setGhBusy(true);
    setError("");
    try {
      const { login } = await electronApi.deploy.githubIdentity({
        token: forms.github.token,
      });
      if (login) {
        setGhLogin(login);
        setForms((current) => ({
          ...current,
          github: { ...current.github, owner: current.github.owner || login },
        }));
      } else {
        setError("This token did not return a username. Enter the owner manually.");
      }
    } catch (error) {
      setError(error?.message || "Could not detect your GitHub username.");
    } finally {
      setGhBusy(false);
    }
  };

  const checkGithubAccess = async () => {
    if (!desktopReady) return;
    setGhCheckBusy(true);
    setError("");
    try {
      const info = await electronApi.deploy.githubCheck({
        token: forms.github.token,
        owner: forms.github.owner,
        repo: cleanGithubRepo(forms.github.repo),
      });
      setGhCheck(info);
      await persistGithubRepo(info?.repo || forms.github.repo);
      if (info?.owner) {
        setForms((current) => ({
          ...current,
          github: {
            ...current.github,
            owner: current.github.owner || info.owner,
            repo: cleanGithubRepo(
              githubRepoEditedRef.current
                ? current.github.repo
                : current.github.repo || info.repo,
            ),
            // Access checks are also the explicit "use this repo's default".
            branch: info.defaultBranch || current.github.branch,
          },
        }));
      }
    } catch (error) {
      setGhCheck({
        ok: false,
        message: error?.message || "Could not check GitHub access.",
      });
    } finally {
      setGhCheckBusy(false);
    }
  };

  const loadGithubHistory = useCallback(
    async () => {
      if (!desktopReady) {
        setGhHistory({ ok: false, message: "GitHub history needs the desktop app." });
        return;
      }

      const owner = forms.github.owner || status.github?.owner;
      // An explicit edit (including clearing the field) wins over saved
      // credentials, so changing the repo name loads that repo's history.
      const repo = cleanGithubRepo(
        githubRepoEditedRef.current
          ? forms.github.repo
          : forms.github.repo || status.github?.repo,
      );
      if (!owner || !repo) {
        setGhHistory({
          ok: false,
          message: "Add a GitHub owner and repository name to load branches and commits.",
        });
        return;
      }

      setGhHistoryBusy(true);
      try {
        const info = await electronApi.deploy.githubHistory({
          token: forms.github.token,
          owner,
          repo,
          limit: 100,
        });
        setGhHistory(info || { ok: false, message: "No history was returned." });
        if (info?.ok && info?.defaultBranch && !forms.github.branch) {
          setForms((current) => ({
            ...current,
            github: { ...current.github, branch: info.defaultBranch },
          }));
        }
      } catch (error) {
        setGhHistory({
          ok: false,
          message: error?.message || "Could not load GitHub history.",
        });
      } finally {
        setGhHistoryBusy(false);
      }
    },
    [
      desktopReady,
      forms.github.token,
      forms.github.owner,
      forms.github.repo,
      forms.github.branch,
      status.github?.owner,
      status.github?.repo,
    ],
  );

  const githubHistoryKey = () => {
    const owner = forms.github.owner || status.github?.owner || "";
    const repo = cleanGithubRepo(
      githubRepoEditedRef.current
        ? forms.github.repo
        : forms.github.repo || status.github?.repo || "",
    );
    return `${owner}|${repo}|${forms.github.token ? "token" : "no-token"}`;
  };

  // Repo edits are debounced so typing does not fire one request per character;
  // the repo field's blur handler forces an immediate reload.
  const reloadGithubHistoryNow = () => {
    if (!desktopReady || !forms.github.token) return;
    const key = githubHistoryKey();
    if (key.includes("||")) {
      setGhHistory(null);
      return;
    }
    ghAutoLoadKey.current = key;
    setGhHistory(null);
    void loadGithubHistory();
  };

  // Branch history loads only for the active project's repo. The key prevents
  // a rerender loop while still reloading when the project repo changes.
  useEffect(() => {
    if (provider !== "github" || !desktopReady || !forms.github.token) return;
    const key = githubHistoryKey();
    if (key.includes("||") || ghAutoLoadKey.current === key) return;
    const timer = setTimeout(() => {
      if (ghAutoLoadKey.current === key) return;
      ghAutoLoadKey.current = key;
      setGhHistory(null);
      void loadGithubHistory();
    }, 250);
    return () => clearTimeout(timer);
  }, [
    provider,
    desktopReady,
    forms.github.token,
    forms.github.owner,
    forms.github.repo,
    status.github?.owner,
    status.github?.repo,
    loadGithubHistory,
  ]);

  // The durable list lives in the main process. Reading it is best-effort so a
  // missing/legacy desktop build never blocks the Deploy panel.
  const loadSites = useCallback(async () => {
    if (!projectId || !electronApi?.deploy?.sites?.list) {
      if (mountedRef.current) setSites([]);
      return;
    }
    try {
      const list = await electronApi.deploy.sites.list({ projectId });
      if (mountedRef.current) setSites(Array.isArray(list) ? list : []);
    } catch {
      // The address book is a convenience, not a deploy prerequisite.
    }
  }, [projectId]);

  // Keep each host's saved links in step with the subdomain/custom domain the
  // user is configuring. Debounced so typing a domain does not spam IPC.
  const siteSyncKey = [
    provider,
    form.siteId,
    form.subdomain,
    form.customDomain,
    form.projectName,
    form.owner,
    form.repo,
    status.netlify?.siteId,
    status.cloudflare?.projectName,
    status.github?.owner,
    status.github?.repo,
  ].join("|");

  useEffect(() => {
    if (
      !desktopReady ||
      !projectId ||
      provider === "folder" ||
      !electronApi?.deploy?.sites?.sync
    ) {
      return;
    }
    const timer = setTimeout(() => {
      electronApi.deploy.sites
        .sync({
          projectId,
          provider,
          siteId: status.netlify?.siteId || form.siteId,
          projectName: status.cloudflare?.projectName || form.projectName,
          owner: form.owner || status.github?.owner,
          repo: cleanGithubRepo(form.repo || status.github?.repo),
          subdomain:
            provider === "cloudflare"
              ? status.cloudflare?.subdomain || form.projectName
              : form.subdomain,
          customDomain: form.customDomain,
        })
        .then((list) => {
          if (mountedRef.current && Array.isArray(list)) setSites(list);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
    // siteSyncKey covers every form/status value used in the payload.
  }, [siteSyncKey, desktopReady, projectId, provider]);

  useEffect(() => {
    mountedRef.current = true;
    ensureDeployProgressListener();
    if (mountedRef.current) setSites([]);
    void loadSites();

    // A deploy that finished while the modal was closed leaves its result or
    // error here so reopening feels like the panel never went away.
    const pending = pendingDeployFeedback;
    if (pending) {
      pendingDeployFeedback = null;
      if (pending.error) setError(pending.error);
      if (pending.result) setResult(pending.result);
    }

    return () => {
      mountedRef.current = false;
    };
  }, [loadSites]);

  const recheckNetlify = async () => {
    if (!electronApi?.deploy?.netlifyStatus) return;
    setNetlifyChecking(true);
    setError("");
    try {
      const info = await electronApi.deploy.netlifyStatus();
      setResult((current) =>
        current?.provider === "netlify"
          ? {
              ...current,
              url: info.url || current.url,
              reachable: Boolean(info.reachable),
              urlChecked: Boolean(info.urlChecked),
              urlFailureReason: info.urlFailureReason || "",
              message: info.message || current.message,
              title: info.reachable
                ? "Deployed to Netlify"
                : "Deployed — site not reachable yet",
            }
          : current,
      );
    } catch (error) {
      setError(error?.message || "Could not check the Netlify site.");
    } finally {
      setNetlifyChecking(false);
    }
  };

  const buildSite = async () => {
    if (mountedRef.current) setStep("Building a clean static site…");
    await editor?.store?.();
    const site = await getStaticSiteZip();
    if (!site?.file) throw new Error("The static site archive could not be built.");
    lastSiteRef.current = site;
    return site;
  };

  const [deploy] = useBusyCallback(
    async () => {
      setError("");
      setResult(null);

      if (!visibleProviders.some((item) => item.id === provider)) {
        setError("Choose a deploy provider available for this project type.");
        return;
      }

      try {
        const features = await checkFeaturesLimit(getProjectId());
        if (features.some((feature) => feature.reached)) {
          showPlanLimitDialog({ feature: "deploy and export" });
          return;
        }

        if (provider !== "folder" && !desktopReady) {
          throw new Error(
            "Cloud deployment requires the desktop app. Export a static zip and upload it manually from the browser.",
          );
        }

        const requestId = newDeployRequestId();
        activeRequestId = requestId;
        startDeployProgress(`Preparing ${activeProvider.label} upload…`);

        if (provider === "cloudflare" && desktopReady) {
          if (mountedRef.current) setStep("Checking Cloudflare Pages name…");
          // A new deploy run supersedes any previous check message, so the
          // user never sees a stale "Ready." next to a fresh error.
          if (mountedRef.current) setCfCheck(null);
          const check = await electronApi.deploy.cloudflareCheck({
            token: form.token,
            accountId: form.accountId,
            projectName: form.projectName,
          });
          if (mountedRef.current) setCfCheck(check);
          const actual = slugify(check?.subdomain || "");
          if (check?.subdomainMismatch && actual) {
            setForms((current) => ({
              ...current,
              cloudflare: { ...current.cloudflare, projectName: actual },
            }));
            // The real Pages name belongs to this project: remember it so the
            // tab and the next deploy use the working address, never the
            // requested-but-taken one.
            void persistDeployAddress("cloudflare", { projectName: actual, subdomain: actual });
            await refreshStatus();
            const msg = `Cloudflare Pages subdomain "${form.projectName}" is not the real working address. The actual address for this project is https://${actual}.pages.dev/. I replaced the field with "${actual}". Click Deploy again to publish to the real address.`;
            if (mountedRef.current) setError(msg);
            finishDeployProgress({
              ok: false,
              message: msg,
              silent: !mountedRef.current,
            });
            return;
          }
          if (check && check.ok === false) {
            const msg = check.message || "Cloudflare check failed.";
            if (mountedRef.current) setError(msg);
            finishDeployProgress({
              ok: false,
              message: msg,
              silent: !mountedRef.current,
            });
            return;
          }
        }

        const site = await buildSite();

        if (provider === "folder") {
          if (mountedRef.current) setStep("Opening the folder picker…");
          if (desktopReady) {
            const savedResult = await electronApi.deploy.saveFolder({
              file: site.file,
              name: site.name,
              provider: "folder",
              requestId,
            });
            if (savedResult?.canceled) {
              finishDeployProgress({ ok: true, message: "Folder export canceled", silent: true });
              return;
            }
            if (mountedRef.current) setResult(savedResult);
            else {
              pendingDeployFeedback = {
                ...(pendingDeployFeedback || {}),
                result: savedResult,
              };
            }
          } else {
            downloadZip(site);
            const downloaded = {
              title: "Static zip downloaded",
              message: "Unzip it and upload the files to your host.",
            };
            if (mountedRef.current) setResult(downloaded);
            else {
              pendingDeployFeedback = {
                ...(pendingDeployFeedback || {}),
                result: downloaded,
              };
            }
          }
          finishDeployProgress({ ok: true, message: "Static site exported" });
          return;
        }

        if (provider === "github") await persistGithubRepo(forms.github.repo);
        if (mountedRef.current)
          setStep(`Uploading to ${activeProvider.label}…`);
        const payload = {
          file: site.file,
          name: site.name,
          ...form,
          provider,
          requestId,
          // The main process needs this to save the result under this project.
          projectId: activeProjectId(),
        };

        let publishResult;
        if (provider === "netlify")
          publishResult = await electronApi.deploy.netlify(payload);
        if (provider === "cloudflare")
          publishResult = await electronApi.deploy.cloudflare(payload);
        if (provider === "github")
          publishResult = await electronApi.deploy.github(payload);

        if (mountedRef.current) {
          setResult(publishResult);
          if (provider === "cloudflare" && publishResult?.subdomain) {
            const realName = slugify(publishResult.subdomain);
            setForms((current) => ({
              ...current,
              cloudflare: {
                ...current.cloudflare,
                projectName: realName,
              },
            }));
            // Cloudflare may normalize the name: save the REAL working
            // address under this project so the tab shows this project's own
            // domain (never another project's).
            void persistDeployAddress("cloudflare", {
              projectName: realName,
              subdomain: realName,
            });
          }
          if (provider === "netlify") {
            void persistDeployAddress("netlify", {
              subdomain: publishResult?.subdomain || forms.netlify.subdomain,
            });
          }
        } else {
          pendingDeployFeedback = {
            ...(pendingDeployFeedback || {}),
            result: publishResult,
          };
        }
        await refreshStatus();
        void loadSites();

        if (provider === "github" && mountedRef.current) {
          ghAutoLoadKey.current = githubHistoryKey();
          void loadGithubHistory();
        }

        finishDeployProgress({
          ok: true,
          message: publishResult?.title || "Deployment complete",
        });
      } catch (error) {
        const message = error?.message || "Deployment failed.";
        // Only ONE message survives a failure: the error. Any earlier
        // "Ready." check message is dropped so the two can never contradict
        // each other on screen.
        if (mountedRef.current) {
          setCfCheck(null);
          setError(message);
        }
        else {
          pendingDeployFeedback = {
            ...(pendingDeployFeedback || {}),
            error: message,
          };
        }
        finishDeployProgress({ ok: false, message, silent: !mountedRef.current });
      } finally {
        if (mountedRef.current) setStep("");
      }
    },
    { key: DEPLOY_TASK_KEYS.deploy },
  );

  const [exportZip] = useBusyCallback(
    async () => {
      setError("");
      try {
        downloadZip(await buildSite());
      } catch (error) {
        setError(error?.message || "Export failed.");
      } finally {
        if (mountedRef.current) setStep("");
      }
    },
    { key: DEPLOY_TASK_KEYS.export },
  );

  // *.netlify.app can be blocked by a local firewall/ISP while the Netlify API
  // and Cloudflare Pages both work. Republish the same static archive there.
  const [deployCloudflareFallback, { isLoading: isCloudflareFallbackLoading }] =
    useBusyCallback(
      async () => {
        if (
          !desktopReady ||
          !visibleProviders.some((item) => item.id === "cloudflare")
        ) {
          return;
        }

        const site = lastSiteRef.current;
        if (!site?.file) {
          setError("Build the site once more, then use the Cloudflare fallback.");
          return;
        }

        const cloudflareForm = { ...forms.cloudflare };
        if (!cloudflareForm.token) {
          setProvider("cloudflare");
          setResult(null);
          setError(
            "Save your Cloudflare token and account ID to use the fallback, then press Deploy.",
          );
          return;
        }
        if (!cloudflareForm.projectName) {
          cloudflareForm.projectName =
            result?.subdomain || forms.netlify.subdomain || "";
        }

        const requestId = newDeployRequestId();
        activeRequestId = requestId;
        startDeployProgress("Preparing Cloudflare fallback upload…");
        if (mountedRef.current)
          setStep("Deploying the same site to Cloudflare Pages…");
        setError("");
        try {
          const publishResult = await electronApi.deploy.cloudflare({
            file: site.file,
            name: site.name,
            ...cloudflareForm,
            provider: "cloudflare",
            requestId,
            projectId: activeProjectId(),
          });
          if (mountedRef.current) {
            setResult(publishResult);
            if (publishResult?.subdomain) {
              setForms((current) => ({
                ...current,
                cloudflare: {
                  ...current.cloudflare,
                  projectName: publishResult.subdomain,
                },
              }));
            }
          } else {
            pendingDeployFeedback = {
              ...(pendingDeployFeedback || {}),
              result: publishResult,
            };
          }
          await refreshStatus();
          void loadSites();
          finishDeployProgress({
            ok: true,
            message: publishResult?.title || "Deployed to Cloudflare Pages",
          });
        } catch (error) {
          const message = error?.message || "Cloudflare fallback failed.";
          if (mountedRef.current) setError(message);
          else {
            pendingDeployFeedback = {
              ...(pendingDeployFeedback || {}),
              error: message,
            };
          }
          finishDeployProgress({ ok: false, message, silent: !mountedRef.current });
        } finally {
          if (mountedRef.current) setStep("");
        }
      },
      { key: DEPLOY_TASK_KEYS.fallback },
    );

  const { isLoading: busy } = useTasksState(Object.values(DEPLOY_TASK_KEYS));

  const openResultUrl = (url) => {
    if (!/^https?:\/\//i.test(url || "")) return;
    if (electronApi?.openExternal) {
      electronApi.openExternal(url).catch(() => {});
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const siteProviderLabel = (value) =>
    ({
      netlify: "Netlify",
      cloudflare: "Cloudflare Pages",
      github: "GitHub Pages",
      site: "Website",
    }[value] || value || "Website");

  const saveSite = async () => {
    if (!electronApi?.deploy?.sites?.add) return;
    const url = newSiteUrl.trim();
    if (!/^https?:\/\/[^\s]+$/i.test(url)) {
      setError("Enter a full website address starting with https://");
      return;
    }
    const siteProjectId = activeProjectId();
    if (!siteProjectId) return;
    setSitesBusy(true);
    setError("");
    try {
      await electronApi.deploy.sites.add({
        projectId: siteProjectId,
        url,
        label: newSiteLabel.trim(),
        provider,
      });
      setNewSiteLabel("");
      setNewSiteUrl("");
      setShowAddSite(false);
      await loadSites();
      toast.success("Website saved to your list.");
    } catch (error) {
      setError(error?.message || "Could not save this website.");
    } finally {
      setSitesBusy(false);
    }
  };

  const removeSite = async (id) => {
    if (!electronApi?.deploy?.sites?.remove) return;
    const siteProjectId = activeProjectId();
    if (!siteProjectId) return;
    setSitesBusy(true);
    try {
      await electronApi.deploy.sites.remove({ id, projectId: siteProjectId });
      await loadSites();
    } catch (error) {
      setError(error?.message || "Could not remove this website.");
    } finally {
      setSitesBusy(false);
    }
  };

  const clearSites = async () => {
    if (!electronApi?.deploy?.sites?.clear) return;
    if (!confirmClearSites) {
      setConfirmClearSites(true);
      return;
    }
    const siteProjectId = activeProjectId();
    if (!siteProjectId) return;
    setSitesBusy(true);
    try {
      await electronApi.deploy.sites.clear({ provider, projectId: siteProjectId });
      setConfirmClearSites(false);
      await loadSites();
    } catch (error) {
      setError(error?.message || "Could not clear the website list.");
    } finally {
      setSitesBusy(false);
    }
  };

  const copySiteUrl = (url) => {
    if (!navigator?.clipboard?.writeText) return;
    navigator.clipboard.writeText(url).catch(() => {});
  };

  const renderFields = () => {
    if (provider === "netlify") {
      return (
        <div className="grid gap-4">
          <Field
            label="Netlify access token"
            hint={
              <>
                Find it in User settings →{" "}
                <HintLink href="https://app.netlify.com/user/applications">
                  Applications
                </HintLink>
                . Stored encrypted on this device.
              </>
            }
          >
            <Input
              type="text"
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
              placeholder="Paste your Netlify token"
              value={form.token || ""}
              onInput={(event) => setField("token", event.target.value)}
            />
          </Field>

          <Field
            label="Netlify subdomain (new sites)"
            hint="This becomes yourname.netlify.app. If it is taken, choose another name before deploying."
          >
            <Input
              className={inputClass}
              placeholder="my-site"
              value={form.subdomain || ""}
              onInput={(event) => setField("subdomain", event.target.value)}
            />
          </Field>

          <Field
            label="Custom domain (optional)"
            hint="Use a domain you control, such as www.example.com. Netlify will show the DNS records to add."
          >
            <Input
              className={inputClass}
              placeholder="www.example.com"
              value={form.customDomain || ""}
              onInput={(event) => setField("customDomain", event.target.value)}
            />
          </Field>

          <details className="group rounded-xl border border-border-default/40 bg-surface-main/30">
            <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold text-slate-400 transition hover:text-slate-200 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between">
                Advanced — update an existing site
                <span className="transition group-open:rotate-180 [&>svg]:h-3.5 [&>svg]:w-3.5">
                  {Icons.arrow("#94A3B8", 2)}
                </span>
              </span>
            </summary>
            <div className="border-t border-border-default/40 p-3">
              <Field label="Site ID">
                <Input
                  className={inputClass}
                  placeholder="Leave blank to create a new site"
                  value={form.siteId || ""}
                  onInput={(event) => setField("siteId", event.target.value)}
                />
              </Field>
            </div>
          </details>
        </div>
      );
    }

    if (provider === "cloudflare") {
      return (
        <div className="grid gap-4">
          <Field
            label="Cloudflare API token"
            action={
              <MiniAction
                disabled={cfCheckBusy || !desktopReady}
                onClick={checkCloudflareAccess}
              >
                {cfCheckBusy ? "Checking…" : "Check access"}
              </MiniAction>
            }
            hint={
              <>
                Create a <span className="text-slate-400">Custom Token</span> with{" "}
                <span className="text-slate-300">Account → Cloudflare Pages → Edit</span>,
                with Account Resources set to the account below.{" "}
                <HintLink href="https://dash.cloudflare.com/profile/api-tokens">
                  Open API tokens
                </HintLink>
              </>
            }
          >
            <Input
              type="text"
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
              placeholder="Paste your Cloudflare token"
              value={form.token || ""}
              onInput={(event) => setField("token", event.target.value)}
            />
          </Field>

          <Field
            label="Account ID"
            action={
              <MiniAction disabled={cfBusy || !desktopReady} onClick={detectCloudflareAccounts}>
                {cfBusy ? "Detecting…" : "Detect accounts"}
              </MiniAction>
            }
            hint={
              <>
                Cloudflare dashboard → your account → ID in the right sidebar.{" "}
                <HintLink href="https://dash.cloudflare.com/">Open dashboard</HintLink>
              </>
            }
          >
            {cfAccounts.length > 0 ? (
              <select
                className={inputClass}
                value={form.accountId || ""}
                onChange={(event) => setField("accountId", event.target.value)}
              >
                <option value="">Choose an account…</option>
                {cfAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} — {account.id}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                className={inputClass}
                placeholder="Paste Cloudflare account ID"
                value={form.accountId || ""}
                onInput={(event) => setField("accountId", event.target.value)}
              />
            )}
          </Field>

          <Field
            label="Pages subdomain / project name"
            hint="This becomes yourname.pages.dev. If the name is taken, Cloudflare assigns a different subdomain and the deploy FAILS with a clear error - choose another name and deploy again. The deployed link appears here only after a successful deploy."
          >
            <Input
              className={inputClass}
              placeholder="my-site"
              value={form.projectName || ""}
              onInput={(event) => setField("projectName", event.target.value)}
            />
          </Field>

          <Field
            label="Custom domain (optional)"
            hint="Use a domain you control. Cloudflare returns the DNS/TXT records needed to verify it."
          >
            <Input
              className={inputClass}
              placeholder="www.example.com"
              value={form.customDomain || ""}
              onInput={(event) => setField("customDomain", event.target.value)}
            />
          </Field>

          {cfCheck && !error && (
            <div
              className={`rounded-xl border p-3 text-xs leading-relaxed ${
                cfCheck.ok
                  ? "border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200"
                  : "border-amber-400/25 bg-amber-400/[0.08] text-amber-200"
              }`}
            >
              <span className="font-bold">
                {cfCheck.ok ? "Ready." : "Needs attention."}
              </span>{" "}
              {cfCheck.message}
              {cfCheck.account && (
                <span className="mt-1 block text-[11px] opacity-80">
                  {cfCheck.account.name} — {cfCheck.account.id}
                </span>
              )}
            </div>
          )}
        </div>
      );
    }

    if (provider === "github") {
      const defaultBranch =
        ghCheck?.defaultBranch || ghHistory?.defaultBranch || "main";
      return (
        <div className="grid gap-4">
          <Field
            label="GitHub token"
            action={
              <MiniAction
                disabled={ghCheckBusy || !desktopReady}
                onClick={checkGithubAccess}
              >
                {ghCheckBusy ? "Checking…" : "Check access"}
              </MiniAction>
            }
            hint={
              <>
                Use a <span className="text-slate-400">classic token with the repo scope</span>.
                Open{" "}
                <HintLink href="https://github.com/settings/tokens">Token settings</HintLink>, then{" "}
                <HintLink href="https://github.com/settings/tokens/new">
                  Generate new token
                </HintLink>{" "}
                and choose <span className="text-slate-300">Generate new token (classic)</span>.
              </>
            }
          >
            <Input
              type="text"
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
              placeholder="Paste your GitHub token"
              value={form.token || ""}
              onInput={(event) => setField("token", event.target.value)}
            />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Owner"
              action={
                <MiniAction disabled={ghBusy || !desktopReady} onClick={detectGithubLogin}>
                  {ghBusy ? "Checking…" : "Use my username"}
                </MiniAction>
              }
              hint={ghLogin ? `Detected: ${ghLogin}` : "Your GitHub username or organization."}
            >
              <Input
                className={inputClass}
                placeholder="e.g. YousofSayed"
                value={form.owner || ""}
                onInput={(event) => setField("owner", event.target.value)}
              />
            </Field>

            <Field
              label="Repository"
              hint="Remembered for this project. Created automatically as public if it does not exist."
            >
              <Input
                className={inputClass}
                placeholder="my-static-site"
                value={cleanGithubRepo(form.repo || "")}
                onInput={(event) => {
                  githubRepoEditedRef.current = true;
                  setField("repo", event.target.value);
                }}
                onBlur={(event) => {
                  githubRepoEditedRef.current = true;
                  void persistGithubRepo(event.target.value);
                  reloadGithubHistoryNow();
                }}
              />
            </Field>
          </div>

          <Field
            label="Custom domain (optional)"
            hint="Point the domain at GitHub Pages, then add it here. GitHub will create or verify the certificate."
          >
            <Input
              className={inputClass}
              placeholder="www.example.com"
              value={form.customDomain || ""}
              onInput={(event) => setField("customDomain", event.target.value)}
            />
          </Field>

          <details className="group rounded-xl border border-border-default/40 bg-surface-main/30">
            <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold text-slate-400 transition hover:text-slate-200 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between">
                Advanced — branch, folder and commit message
                <span className="transition group-open:rotate-180 [&>svg]:h-3.5 [&>svg]:w-3.5">
                  {Icons.arrow("#94A3B8", 2)}
                </span>
              </span>
            </summary>
            <div className="grid gap-4 border-t border-border-default/40 p-3 md:grid-cols-3">
              <Field
                label="Branch (optional)"
                action={
                  <MiniAction onClick={() => setField("branch", defaultBranch)}>
                    Use default
                  </MiniAction>
                }
                hint={`Repository default: ${defaultBranch}. An unknown branch falls back to it automatically.`}
              >
                <Input
                  className={inputClass}
                  placeholder="Repository default"
                  value={form.branch || ""}
                  onInput={(event) => setField("branch", event.target.value)}
                />
              </Field>
              <Field label="Folder in repo">
                <Input
                  className={inputClass}
                  placeholder="Site root"
                  value={form.path || ""}
                  onInput={(event) => setField("path", event.target.value)}
                />
              </Field>
              <Field label="Commit message">
                <Input
                  className={inputClass}
                  placeholder="Deploy static site"
                  value={form.message || ""}
                  onInput={(event) => setField("message", event.target.value)}
                />
              </Field>
            </div>
          </details>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-border-default/40 bg-surface-main/40 p-4">
        <p className="text-sm leading-relaxed text-slate-300">
          Pick any folder on your computer. Only the published website files are
          written — <span className="text-slate-100">index.html</span>, pages, css,
          js, fonts and assets.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {["index.html", "pages", "css", "js", "fonts", "assets"].map((item) => (
            <span
              key={item}
              className="rounded-lg border border-border-default/40 bg-surface-tertiary/50 px-2 py-1 text-[11px] text-slate-400"
            >
              {item}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Editor metadata, templates and AI chats are never included.
        </p>
        {!desktopReady && (
          <p className="mt-2 text-xs text-amber-300/80">
            Browser mode downloads a zip instead of writing to a folder.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl bg-surface-main text-text-primary">
      {/* ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 8% 0%, rgba(37,99,235,.18), transparent 60%), radial-gradient(55% 45% at 92% 8%, rgba(99,102,241,.16), transparent 60%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #60a5fa 1px, transparent 1px), linear-gradient(to bottom, #60a5fa 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage: "linear-gradient(to bottom, black, transparent)",
        }}
      />

      <div className="relative flex h-full flex-col gap-4 overflow-y-auto hideScrollBar p-5">
        {/* hero */}
        <header className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-blue-300/90">
                Builder · Publish
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Ship your site
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-400">
              Build once, deploy anywhere. Tokens stay encrypted on this device.
            </p>
          </div>
          <div className="relative hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-border-default/50 bg-surface-tertiary/50 text-blue-300 sm:flex">
            <div className="absolute inset-0 animate-pulse rounded-2xl bg-blue-500/10 blur-xl" />
            <span className="relative">
              {Icons.deploy({ strokeColor: "currentColor", width: 22, height: 22 })}
            </span>
          </div>
        </header>

        {/* provider picker */}
        <div className={`grid gap-3 ${wordpressMode ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}>
          {visibleProviders.map((item) => {
            const active = item.id === provider;
            const connected = Boolean(status[item.id]?.configured);
            const Icon = item.Icon;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setProvider(item.id);
                  setResult(null);
                  setError("");
                  setGhHistory(null);
                }}
                className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                  active
                    ? "-translate-y-0.5 border-brand-primary/60 bg-brand-primary/[0.10] shadow-lg shadow-blue-950/30"
                    : "border-border-default/40 bg-surface-secondary/50 hover:-translate-y-0.5 hover:border-border-default hover:bg-surface-tertiary/50"
                }`}
              >
                {active && (
                  <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-blue-400 to-indigo-400" />
                )}
                <span
                  className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ background: `${item.color}1f`, color: item.color }}
                >
                  <Icon />
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">{item.label}</span>
                  {connected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="Connected" />
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* setup panel */}
        <section className="rounded-2xl border border-border-default/50 bg-surface-secondary/80 p-4 shadow-2xl shadow-black/20 backdrop-blur-xl">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl"
                style={{
                  background: `${activeProvider.color}1f`,
                  color: activeProvider.color,
                }}
              >
                <activeProvider.Icon />
              </span>
              <div>
                <h3 className="text-sm font-bold text-white">
                  {activeProvider.label} setup
                </h3>
                <p className="text-[11px] text-slate-500">
                  {activeProvider.description}
                </p>
              </div>
            </div>
            {saved.configured && (
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                Connected
              </span>
            )}
          </div>

          {!desktopReady && provider !== "folder" && (
            <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.07] p-3 text-xs leading-relaxed text-amber-200/90">
              Cloud publishing works in the desktop app. In the browser, use
              “Download static zip” and upload it manually.
            </p>
          )}

          {renderFields()}

          {provider === "github" && ghCheck && (
            <div
              className={`mt-4 rounded-xl border p-3 text-xs leading-relaxed ${
                ghCheck.ok === false
                  ? "border-red-400/25 bg-red-500/[0.08] text-red-200"
                  : ghCheck.canWrite === false || ghCheck.canWrite == null
                    ? "border-amber-400/25 bg-amber-400/[0.08] text-amber-200"
                    : "border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200"
              }`}
            >
              {ghCheck.ok === false ? (
                ghCheck.message
              ) : ghCheck.canWrite === false ? (
                <>
                  <span className="font-bold">Read-only token.</span>{" "}
                  {ghCheck.owner}/{ghCheck.repo} can be read but not written.
                  Use a classic token with the <span className="font-semibold">repo</span> scope —
                  open Token settings → Generate new token → Generate new token (classic),
                  tick <span className="font-semibold">repo</span>, then save it again.
                  Organizations may also need SSO approval.
                </>
              ) : ghCheck.canWrite == null ? (
                <>
                  <span className="font-bold">Repository not visible.</span>{" "}
                  {ghCheck.owner}/{ghCheck.repo} may not exist, or this token
                  cannot see it. Deployment will try to create it; if that
                  fails, grant this token access to the repository or use your
                  own account as owner.
                </>
              ) : ghCheck.exists ? (
                <>
                  <span className="font-bold">Ready.</span> Can write to{" "}
                  {ghCheck.owner}/{ghCheck.repo}.
                  {ghCheck.writeMode === "contents" ? (
                    <> Using the Contents API fallback.</>
                  ) : null}
                </>
              ) : null}
            </div>
          )}

          {provider !== "folder" && desktopReady && (
            <div className="mt-4 flex items-center gap-2 border-t border-border-default/40 pt-4">
              <Button className={ghostButtonClass} disabled={busy} onClick={saveCredentials}>
                Save credentials
              </Button>
              {saved.configured && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={clearCredentials}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-white/5 hover:text-slate-300 disabled:opacity-50"
                >
                  Clear saved
                </button>
              )}
            </div>
          )}
        </section>

        {provider === "github" && (
          <section className="rounded-2xl border border-border-default/50 bg-surface-secondary/80 p-4 shadow-2xl shadow-black/20 backdrop-blur-xl">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-400/10 text-slate-300">
                  {Icons.git("currentColor", 2)}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Branches &amp; commits
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Only this project’s saved repository · newest branches first
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {ghHistory?.ok && (
                  <span className="rounded-full border border-border-default/50 bg-surface-main/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {ghBranches.length} branches · {ghCommitCount} commits
                  </span>
                )}
                <MiniAction
                  disabled={ghHistoryBusy || !desktopReady}
                  onClick={loadGithubHistory}
                >
                  {ghHistoryBusy ? "Loading…" : ghHistory ? "Refresh" : "Load history"}
                </MiniAction>
              </div>
            </div>

            {!desktopReady ? (
              <HistoryEmpty>
                GitHub branch history is available in the desktop app. Restart Infinitely
                Studio after updating the desktop files, then load again.
              </HistoryEmpty>
            ) : ghHistoryBusy ? (
              <div className="flex items-center gap-2 rounded-xl border border-border-default/40 bg-surface-main/30 px-4 py-6 text-xs text-slate-400">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-blue-500/40 border-t-blue-400" />
                Reading branches and commit messages…
              </div>
            ) : ghHistory && !ghHistory.ok ? (
              <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.08] p-3 text-xs leading-relaxed text-amber-200">
                {ghHistory.message}
              </div>
            ) : !ghHistory ? (
              <HistoryEmpty>
                Load this project’s repository history to review every branch and
                all its commit messages.
              </HistoryEmpty>
            ) : ghBranches.length ? (
              <>
                {ghHistory?.warnings?.length > 0 && (
                  <div className="mb-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-[11px] leading-relaxed text-amber-200/90">
                    {ghHistory.warnings.join(" ")}
                  </div>
                )}
                <div className="flex flex-col gap-3">
                  {ghBranches.map((branch) => (
                    <article
                      key={branch.name}
                      className="rounded-xl border border-border-default/40 bg-surface-main/30 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default/40 pb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-200">
                            {branch.name}
                          </span>
                          {branch.name === ghHistory.defaultBranch && (
                            <span className="rounded-md bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              default
                            </span>
                          )}
                          {branch.protected && (
                            <span className="rounded-md bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              protected
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500">
                            {branch.commits?.length || 0} commits
                          </span>
                          {branch.commits?.[0]?.date && (
                            <span className="text-[10px] text-slate-500">
                              latest {formatHistoryDate(branch.commits[0].date)}
                            </span>
                          )}
                        </div>
                        <MiniAction onClick={() => setField("branch", branch.name)}>
                          Use branch
                        </MiniAction>
                      </div>
                      {branch.error && (
                        <p className="mt-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-200">
                          {branch.error}
                        </p>
                      )}
                      <ul className="mt-2 flex flex-col gap-2">
                        {branch.commits?.length ? (
                          branch.commits.map((commit, index) => (
                            <CommitRow
                              key={commit.sha || index}
                              commit={commit}
                              onOpen={openResultUrl}
                            />
                          ))
                        ) : (
                          <li className="rounded-lg border border-dashed border-border-default/40 px-3 py-2 text-[11px] text-slate-500">
                            No commits were returned for this branch.
                          </li>
                        )}
                      </ul>
                    </article>
                  ))}
                </div>
                <div className="mt-3 text-[10px] text-slate-500">
                  Repository:{" "}
                  {cleanGithubRepo(forms.github.repo || status.github?.repo) || "not set"}
                </div>
              </>
            ) : (
              <HistoryEmpty>
                No branches were found in{" "}
                {cleanGithubRepo(forms.github.repo || status.github?.repo) || "this project’s repository"}.
              </HistoryEmpty>
            )}
          </section>
        )}

        {error && (
          <div className="rounded-xl border border-red-400/25 bg-red-500/[0.08] p-3 text-sm leading-relaxed text-red-200">
            {error}
          </div>
        )}

        {!displayResult && visibleSiteUrl && (
          <div className="rounded-xl border border-blue-400/25 bg-blue-500/[0.06] p-4">
            <p className="text-sm font-bold text-blue-200">Deployed website</p>
            <button
              type="button"
              onClick={() => openResultUrl(visibleSiteUrl)}
              className="mt-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-border-default/40 bg-surface-tertiary/50 px-3 py-1.5 text-xs text-blue-300 transition hover:border-brand-primary/50 hover:text-blue-200"
            >
              <span className="truncate">{visibleSiteUrl}</span>
              <span aria-hidden>↗</span>
            </button>
            {latestSite?.repoUrl && latestSite?.repoUrl !== latestSite?.url && (
              <button
                type="button"
                onClick={() => openResultUrl(latestSite?.repoUrl)}
                className="mt-2 block max-w-full truncate text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
              >
                Repository: {latestSite?.repoUrl} ↗
              </button>
            )}
            {latestSite?.deployedAt && (
              <p className="mt-2 text-[11px] text-slate-500">
                Deployed {formatHistoryDate(latestSite?.deployedAt)}
              </p>
            )}
          </div>
        )}

        {displayResult &&
          (() => {
            const result = displayResult;
            return (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] p-4">
            <p className="text-sm font-bold text-emerald-200">
              {result.title || "Done"}
            </p>
            {result.repoUrl && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Repository
                </span>
                <button
                  type="button"
                  onClick={() => openResultUrl(result.repoUrl)}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border-default/40 bg-surface-tertiary/50 px-3 py-1.5 text-xs text-slate-200 transition hover:border-brand-primary/50 hover:text-white"
                >
                  <span className="truncate">
                    {result.repoFullName || result.repoUrl}
                  </span>
                  <span aria-hidden>↗</span>
                </button>
              </div>
            )}
            {/* GitHub has no saved-website card; the result itself is the link. */}
            {result.url &&
              !(result.provider === "github" && result.url === result.repoUrl) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {result.provider === "github"
                      ? "Website"
                      : result.pagesConfigured
                        ? "Live site"
                        : "Open"}
                  </span>
                  <button
                    type="button"
                    onClick={() => openResultUrl(result.url)}
                    className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border-default/40 bg-surface-tertiary/50 px-3 py-1.5 text-xs text-blue-300 transition hover:border-brand-primary/50 hover:text-blue-200"
                  >
                    <span className="truncate">{result.url}</span>
                    <span aria-hidden>↗</span>
                  </button>
                </div>
              )}
            {result.provider === "netlify" &&
              result.urlChecked &&
              result.reachable === false && (
                <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] p-3 text-[11px] leading-relaxed text-amber-200/90">
                  {result.urlFailureReason && (
                    <p className="mb-2">{result.urlFailureReason}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <MiniAction disabled={netlifyChecking} onClick={recheckNetlify}>
                      {netlifyChecking ? "Checking…" : "Check again"}
                    </MiniAction>
                    {result.defaultUrl && result.defaultUrl !== result.url && (
                      <button
                        type="button"
                        onClick={() => openResultUrl(result.defaultUrl)}
                        className="text-blue-400 transition hover:text-blue-300 hover:underline"
                      >
                        Open default Netlify address ↗
                      </button>
                    )}
                    {visibleProviders.some((item) => item.id === "cloudflare") && (
                      <MiniAction disabled={busy} onClick={deployCloudflareFallback}>
                        {isCloudflareFallbackLoading
                          ? "Deploying…"
                          : "Deploy same site to Cloudflare Pages"}
                      </MiniAction>
                    )}
                  </div>
                  <p className="mt-2 text-amber-200/70">
                    A custom domain you own can also be added in the Netlify setup
                    fields above; Netlify subdomains are served from edge IPs that
                    this network is refusing.
                  </p>
                </div>
              )}
            {result.previewUrl && result.previewUrl !== result.url && (
              <p className="mt-2 break-all text-[11px] text-slate-500">
                Preview URL:{" "}
                <button
                  type="button"
                  onClick={() => openResultUrl(result.previewUrl)}
                  className="text-blue-400 hover:text-blue-300 hover:underline"
                >
                  {result.previewUrl}
                </button>
              </p>
            )}
            {result.commitUrl && (
              <button
                type="button"
                onClick={() => openResultUrl(result.commitUrl)}
                className="mt-2 block text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
              >
                View commit
              </button>
            )}
            {result.path && (
              <p className="mt-2 break-all text-xs text-slate-400">{result.path}</p>
            )}
            {result.message && (
              <p className="mt-2 text-xs text-emerald-100/70">{result.message}</p>
            )}
            {Boolean(result.fileCount) && (
              <p className="mt-1 text-xs text-emerald-100/60">
                {result.fileCount} files published
              </p>
            )}
              </div>
            );
          })()}

        {/* action bar */}
        <div className="sticky bottom-0 mt-auto flex flex-wrap items-center gap-2 rounded-2xl border border-border-default/50 bg-surface-secondary/90 p-3 shadow-2xl shadow-black/30 backdrop-blur-xl">
          <Button
            className={primaryButtonClass}
            disabled={busy}
            onClick={deploy}
          >
            {busy ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                {step || "Working…"}
              </>
            ) : provider === "folder" ? (
              "Choose folder & export"
            ) : (
              `Deploy to ${activeProvider.label}`
            )}
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={exportZip}
            className={ghostButtonClass}
          >
            Download static zip
          </button>
          <span className="ml-auto hidden text-[11px] text-slate-600 sm:block">
            Static files only · no editor data
          </span>
        </div>
      </div>
    </div>
  );
};
