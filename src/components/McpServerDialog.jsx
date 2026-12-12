import Portal from "@/components/Editor/Portal";
import { Icons } from "@/components/Icons/Icons";
import { copyPermanentMcpLink, getProjectData } from "@/helpers/functions";
import { buildMcpProjectPayload, describeProjectIntegrations } from "@/helpers/mcpProject";
import { electronApi } from "@/utils/electronApi";
import { useCallback, useEffect, useRef, useState } from "react";

const INPUT_CLASS =
  "w-full rounded-lg border border-border-default bg-surface-main px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-primary/40 focus:border-brand-primary focus-visible:ring-1 focus-visible:ring-brand-primary/30";

const PRIMARY =
  "whitespace-nowrap rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50";

const SECONDARY =
  "whitespace-nowrap rounded-lg border border-border-default bg-surface-tertiary/70 px-4 py-2 text-sm font-medium text-text-primary/80 transition hover:text-text-primary disabled:opacity-50";

const RUNNING_BADGE =
  "rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-300";

const STOPPED_BADGE =
  "rounded-full border border-border-default/50 bg-surface-tertiary px-2 py-0.5 text-xs text-text-primary/60";

const WARNING_BANNER =
  "rounded-lg border border-amber-400/25 bg-amber-400/[0.08] px-3 py-2 text-sm text-amber-200";

const ERROR_BANNER =
  "rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200";

const CARD = "rounded-xl border border-border-default/60 bg-surface-secondary/60 p-4";
const LINK_CARD = "rounded-xl border border-border-default/60 bg-surface-secondary/50 p-3";
const LABEL = "text-[11px] font-semibold uppercase tracking-wide text-text-primary/50";
const CLOSE_BUTTON =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default/60 bg-surface-tertiary/60 text-text-primary/60 transition hover:text-text-primary";

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-primary/60">{label}</span>
      <div className="break-words text-sm text-text-primary">{children}</div>
    </div>
  );
}

function maskLink(value = "") {
  if (!value) return "";

  try {
    const parsed = new URL(value);
    parsed.username = "";
    parsed.password = "";
    parsed.hash = "";
    if (parsed.searchParams.has("token")) {
      parsed.searchParams.set("token", "REDACTED");
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

export function McpServerDialog({ open, onClose }) {
  const api = electronApi?.mcp;
  const [status, setStatus] = useState(null);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fixedLink, setFixedLink] = useState(null);
  const [fixedToken, setFixedToken] = useState("");
  const [copied, setCopied] = useState("");
  const copyTimer = useRef(null);

  const clearCopyTimer = useCallback(() => {
    if (copyTimer.current) {
      window.clearTimeout(copyTimer.current);
      copyTimer.current = null;
    }
  }, []);

  const load = useCallback(async () => {
    const [nextStatus, nextProject, nextFixedLink] = await Promise.all([
      api ? api.status() : Promise.resolve(null),
      getProjectData(),
      api?.fixedLinkStatus ? api.fixedLinkStatus() : Promise.resolve(null),
    ]);

    return {
      status: nextStatus || null,
      project: nextProject || null,
      fixedLink: nextFixedLink || null,
    };
  }, [api]);

  const close = useCallback(() => {
    clearCopyTimer();
    setCopied("");
    setError("");
    setNotice("");
    setFixedToken("");
    onClose();
  }, [clearCopyTimer, onClose]);

  useEffect(() => {
    if (!open) return undefined;

    let active = true;
    clearCopyTimer();
    setStatus(null);
    setProject(null);
    setFixedLink(null);
    setFixedToken("");
    setError("");
    setNotice("");
    setCopied("");
    setLoading(true);

    load()
      .then((next) => {
        if (!active) return;
        setStatus(next.status);
        setProject(next.project);
        setFixedLink(next.fixedLink);
      })
      .catch((loadError) => {
        if (!active) return;
        setStatus(null);
        setProject(null);
        setFixedLink(null);
        setError(loadError?.message || "Could not load MCP status or the active project.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, load, clearCopyTimer]);

  useEffect(() => {
    if (!open || !api) return undefined;

    let active = true;
    const pollStatus = async () => {
      try {
        const next = await api.status();
        if (!active || !next) return;
        setStatus(next);
        // The fixed-link pin can be discovered while a tunnel starts or retries.
        // Refreshing it here removes the claim button without reopening the dialog.
        if (next.fixedLink) setFixedLink(next.fixedLink);
      } catch {
        // Keep the last known status; the next poll will retry.
      }
    };
    const timer = window.setInterval(pollStatus, 1500);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [open, api]);

  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  if (!open) return null;

  const isRunning = Boolean(status?.running);
  const maskedUrl = maskLink(status?.url);
  const maskedPublicUrl = maskLink(status?.publicUrl);
  const maskedQuickUrl = maskLink(status?.quickPublicUrl);
  const maskedLocalHttpsUrl = maskLink(status?.localHttpsUrl);
  const publicReady = Boolean(api && status?.publicLinkAvailable && maskedPublicUrl);
  const quickReady = Boolean(api && status?.quickPublicLinkAvailable && maskedQuickUrl);
  const localHttpsReady = Boolean(
    api && status?.localHttpsLinkAvailable && maskedLocalHttpsUrl,
  );
  const runningProjectId = status?.activeProject?.id ?? null;
  const projectChangedWhileRunning = Boolean(
    isRunning &&
      project &&
      runningProjectId != null &&
      String(runningProjectId) !== String(project.id),
  );
  const integrations = describeProjectIntegrations(project);
  // Every project can run the MCP server. Integration tools appear from the
  // active project's saved connections; no credentials are ever requested here.
  const ready = Boolean(api && project);
  const run = async (action, fallbackMessage) => {
    setBusy(true);
    setError("");

    try {
      const next = await action();
      if (next && typeof next === "object" && "running" in next) {
        setStatus(next);
      }
    } catch (actionError) {
      setError(actionError?.message || fallbackMessage);
    } finally {
      setBusy(false);
    }
  };

  const startActiveProject = async () => {
    if (!api || !project) return;
    await run(
      () => api.start(buildMcpProjectPayload(project)),
      "Could not start the MCP server.",
    );
  };

  // Applying a new fixed-link token or rotating the MCP token cannot be done
  // only in the renderer: the main process owns the listeners and tunnel.
  const restartActiveProject = async () => {
    if (!api?.restart || !project) return null;
    return api.restart(buildMcpProjectPayload(project));
  };

  const copyWith = async (kind, action, fallbackMessage) => {
    clearCopyTimer();
    setCopied("");

    await run(async () => {
      await action();
      setCopied(kind);
      copyTimer.current = window.setTimeout(() => setCopied(""), 1800);
    }, fallbackMessage);
  };

  const copyPublicLink = () =>
    copyWith(
      "public",
      async () => {
        const copied = await copyPermanentMcpLink();
        if (!copied) throw new Error("Could not copy the public HTTPS MCP link.");
      },
      "Could not copy the public HTTPS MCP link.",
    );

  const copyQuickPublicLink = () =>
    copyWith(
      "quick-public",
      () => api.copyQuickPublicLink(),
      "Could not copy the temporary HTTPS MCP link.",
    );

  const copyLocalHttpsLink = () =>
    copyWith(
      "local-https",
      () => api.copyLocalHttpsLink(),
      "Could not copy the local HTTPS MCP link.",
    );

  const copyLocalHttpsCertificate = () =>
    copyWith(
      "local-cert",
      () => api.copyLocalHttpsCertificate(),
      "Could not copy the local HTTPS certificate.",
    );

  const copyLink = () =>
    copyWith("local", () => api.copyLink(), "Could not copy the local MCP link.");

  const retryPublicLink = () => {
    if (!api || !project || !isRunning) return;
    return run(
      () => api.start(buildMcpProjectPayload(project)),
      "Could not retry the public HTTPS tunnel.",
    );
  };

  const saveFixedLinkToken = async () => {
    if (!api?.setFixedLinkToken || !fixedToken.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await api.setFixedLinkToken(fixedToken.trim());
      setFixedLink(next);
      setFixedToken("");
      if (isRunning && api.restart && project) {
        const restarted = await restartActiveProject();
        if (restarted) setStatus(restarted);
        setNotice(
          "Free fixed link saved locally. The server restarted and is switching the public HTTPS link.",
        );
      } else {
        setNotice(
          isRunning
            ? "Free fixed link saved locally. Restart the server to switch the public HTTPS link."
            : "Free fixed link saved locally. Start the server to use it.",
        );
      }
    } catch (actionError) {
      setError(
        actionError?.message ||
          "Could not save the free fixed-link token and restart the server.",
      );
    } finally {
      setBusy(false);
    }
  };

  const clearFixedLinkToken = async () => {
    if (!api?.clearFixedLinkToken) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await api.clearFixedLinkToken();
      setFixedLink(next);
      if (isRunning && api.restart && project) {
        const restarted = await restartActiveProject();
        if (restarted) setStatus(restarted);
        setNotice(
          "Fixed-link token removed. The server restarted and is returning to the temporary HTTPS link.",
        );
      } else {
        setNotice(
          isRunning
            ? "Fixed-link token removed. Restart the server to return to the temporary HTTPS link."
            : "Fixed-link token removed.",
        );
      }
    } catch (actionError) {
      setError(
        actionError?.message || "Could not remove the free fixed-link token and restart the server.",
      );
    } finally {
      setBusy(false);
    }
  };

  const rotateLinkIdentity = async () => {
    if (!api?.rotateLinkToken) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await api.rotateLinkToken();
      if (isRunning && api.restart && project) {
        const restarted = await restartActiveProject();
        if (restarted) setStatus(restarted);
        setNotice(
          "MCP link token rotated. The server restarted; copy the new HTTPS link for your clients.",
        );
      } else {
        setNotice(
          next?.persistent
            ? "MCP link token rotated and saved locally. Start the server so clients use the new link."
            : "MCP link token rotated for this session. Start the server so clients use the new link.",
        );
      }
    } catch (actionError) {
      setError(
        actionError?.message || "Could not rotate the MCP link token and restart the server.",
      );
    } finally {
      setBusy(false);
    }
  };

  const usingFixedLink = Boolean(status?.publicLinkFixed);
  const fixedStable = Boolean(fixedLink?.stable);
  // If status is briefly stale after a tunnel retry, the pinned host still gives
  // the exact public MCP link shape; the token stays hidden here.
  const fixedMaskedUrl =
    fixedStable && fixedLink?.host
      ? `https://${fixedLink.host}/mcp?token=REDACTED`
      : "";
  const visiblePublicUrl = maskedPublicUrl || fixedMaskedUrl;
  const fixedClaimUrl = fixedLink?.claimUrl || "https://dashboard.ngrok.com/domains";
  const fixedSourceLabel =
    fixedLink?.source === "encrypted-local"
      ? "stored locally"
      : fixedLink?.source === "ngrok-config"
        ? "detected from installed ngrok"
        : fixedLink?.source === "environment"
          ? "detected on this machine"
          : "";

  return (
    <Portal>
      <div
        className="hideScrollBar fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-blue-950/40 p-4 auto-animate animate-go-to"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="mcp-dialog-title"
          className="my-auto flex max-h-[min(90dvh,820px)] w-[600px] max-w-full flex-col overflow-hidden rounded-2xl border border-border-default bg-surface-main text-text-primary shadow-2xl"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border-default/60 bg-surface-secondary/50 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-primary/15 text-brand-primary">
                {Icons.mcp("currentColor", 1.8)}
              </span>
              <div className="min-w-0">
                <h2 id="mcp-dialog-title" className="truncate text-base font-semibold">
                  Infinitely Studio MCP
                </h2>
                <p className="mt-0.5 truncate text-xs text-text-primary/60">
                  Secure local and public access to the active project.
                </p>
              </div>
            </div>
            <button
              type="button"
              className={CLOSE_BUTTON}
              onClick={close}
              aria-label="Close MCP server dialog"
            >
              ✕
            </button>
          </header>

          <div className="hideScrollBar flex flex-col gap-5 overflow-y-auto px-5 py-5">
            {!api && (
              <p className={WARNING_BANNER}>
                This button works in the desktop app. The web build has no local MCP runtime.
              </p>
            )}
            {error && <p className={ERROR_BANNER}>{error}</p>}
            {notice && <p className={WARNING_BANNER}>{notice}</p>}

            {(isRunning || fixedStable) && visiblePublicUrl && (
              <section
                className="rounded-xl border border-brand-primary/40 bg-brand-primary/[0.06] p-3"
                data-mcp-id="mcp-permanent-link-card"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-primary">
                    MCP link — permanent — copy this
                  </span>
                  <span className={publicReady ? RUNNING_BADGE : STOPPED_BADGE}>
                    {publicReady ? "Ready to copy" : "Ready from saved link"}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    className={INPUT_CLASS}
                    readOnly
                    value={visiblePublicUrl}
                    onFocus={(event) => event.target.select()}
                    aria-label="Public HTTPS MCP link with hidden token"
                  />
                  <button
                    type="button"
                    className={PRIMARY}
                    onClick={copyPublicLink}
                    disabled={!api || busy}
                    title={visiblePublicUrl}
                    data-mcp-id="mcp-permanent-link-copy"
                  >
                    {copied === "public" ? "Copied" : "Copy"}
                  </button>
                </div>
                <span className="text-xs text-text-primary/40">
                  The token is hidden here and copied in full. Paste the copied URL into any MCP
                  connector that requires a public HTTPS endpoint. If a connector shows a free-plan
                  warning page, add the static header “ngrok-skip-browser-warning: 1” alongside the
                  bearer token. If you later own a domain, a Cloudflare named tunnel can give a
                  branded hostname.
                </span>
              </section>
            )}

            <section className={CARD}>
              <div className="flex items-center justify-between gap-3">
                <span className={LABEL}>Session</span>
                <span className={isRunning ? RUNNING_BADGE : STOPPED_BADGE}>
                  {isRunning ? "Running" : "Stopped"}
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <DetailRow label="Active project">{project?.name || "—"}</DetailRow>
                <DetailRow label="Project type">
                  {project?.app_type || "Standard project"}
                </DetailRow>
                <DetailRow label="Integrations">
                  <span className="rounded-md border border-border-default/60 bg-surface-tertiary px-2 py-0.5 text-xs">
                    {integrations.label}
                  </span>
                  {integrations.detail && (
                    <span className="ml-2 text-xs text-text-primary/60">
                      {integrations.detail}
                    </span>
                  )}
                </DetailRow>
                <DetailRow label="Loopback host/port">
                  <code className="text-xs">
                    {status?.host || "127.0.0.1"}:{status?.port ?? "—"}
                  </code>
                </DetailRow>
              </div>

              <div className="mt-3 border-t border-border-default/40 pt-3">
                <DetailRow label="Public HTTPS tunnel">
                  {status?.tunnelStatus === "running"
                    ? usingFixedLink
                      ? "Running (fixed hostname)"
                      : "Running (temporary)"
                    : status?.tunnelStatus === "starting"
                      ? "Starting..."
                      : status?.tunnelStatus === "error"
                        ? "Unavailable"
                        : "Stopped"}
                </DetailRow>
              </div>

              {integrations.connected.length === 0 && (
                <p className="mt-3 text-xs leading-relaxed text-text-primary/50">
                  Builder, editor, page, workspace, and file tools work in every project.
                  Integration tools become available from the active project&apos;s saved connections.
                </p>
              )}

              {status?.tunnelError && (
                <div className="mt-3 flex flex-col gap-2">
                  <p className={ERROR_BANNER}>{status.tunnelError}</p>
                  <button
                    type="button"
                    className={SECONDARY}
                    onClick={retryPublicLink}
                    disabled={!ready || busy || loading}
                  >
                    Retry HTTPS tunnel
                  </button>
                </div>
              )}
            </section>

              <section className={CARD}>
                <div className="flex items-center justify-between gap-3">
                  <span className={LABEL}>Free fixed HTTPS</span>
                  <span className={fixedLink?.configured ? RUNNING_BADGE : STOPPED_BADGE}>
                    {fixedLink?.configured ? (fixedStable ? "Permanent" : "Temporary host") : "Optional"}
                  </span>
                </div>

                {fixedLink?.configured ? (
                  <>
                    <p className="mt-3 text-xs leading-relaxed text-text-primary/60">
                      {fixedStable
                        ? "Your free static ngrok dev domain is active. The full public URL stays the same across app runs, so a saved connector keeps working. MCP control traffic is small and heavy files stay on this computer. Keep Infinitely Studio open while the link is in use."
                        : "Your free ngrok token is saved, but this account has no static dev domain yet, so ngrok issues a new random host each time. Claim the free dev domain once (no card, no domain purchase) and the link becomes permanent. MCP control traffic is small and heavy files stay on this computer."}
                    </p>
                    <div className="mt-3">
                      <DetailRow label="Local token">
                        {fixedSourceLabel}
                        {fixedLink.last4 ? ` · ending ${fixedLink.last4}` : ""}
                        {fixedLink.encrypted ? " · encrypted" : ""}
                      </DetailRow>
                      <DetailRow label="Public host">
                        {fixedLink.host
                          ? `${fixedLink.host} · ${fixedStable ? "permanent" : "changes each run"}`
                          : "assigning"}
                      </DetailRow>
                    </div>
                    {!fixedStable && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className={PRIMARY}
                          onClick={() => {
                            const target = fixedClaimUrl;
                            if (electronApi?.openExternal) {
                              electronApi.openExternal(target).catch(() => {});
                            } else {
                              window.open(target, "_blank", "noopener,noreferrer");
                            }
                          }}
                          disabled={!api || busy || loading}
                        >
                          Claim free permanent domain
                        </button>
                        <span className="text-xs leading-relaxed text-text-primary/50">
                          One click at ngrok, free and no card. After claiming, restart the MCP link
                          once so the stable host is picked up.
                        </span>
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={SECONDARY}
                        onClick={clearFixedLinkToken}
                        disabled={!api || busy}
                      >
                        Remove fixed-link token
                      </button>
                      <button
                        type="button"
                        className={SECONDARY}
                        onClick={rotateLinkIdentity}
                        disabled={!api || busy}
                      >
                        Rotate MCP link token
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-xs leading-relaxed text-text-primary/60">
                      Want the same public URL every run? Create a free ngrok account (no card, no
                      domain), copy its authtoken, and save it here once. The MCP access token is also
                      stored encrypted locally, so copied links keep working. Already installed ngrok
                      is detected automatically.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input
                        className={`${INPUT_CLASS} min-w-[240px] flex-1`}
                        type="password"
                        value={fixedToken}
                        onChange={(event) => setFixedToken(event.target.value)}
                        placeholder="Paste free ngrok authtoken"
                        aria-label="Free fixed HTTPS token"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        className={PRIMARY}
                        onClick={saveFixedLinkToken}
                        disabled={!api || busy || !fixedLink?.encrypted || !fixedToken.trim()}
                      >
                        Save locally
                      </button>
                    </div>
                    {!fixedLink?.encrypted && (
                      <p className={ERROR_BANNER}>
                        This computer does not offer encrypted local storage, so a fixed-link token
                        cannot be saved safely here.
                      </p>
                    )}
                  </>
                )}
              </section>

              {isRunning &&
                usingFixedLink &&
                (maskedQuickUrl ||
                  status?.quickTunnelStatus === "starting" ||
                  status?.quickTunnelError) && (
                  <section className={LINK_CARD}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className={LABEL}>Temporary HTTPS (Cloudflare)</span>
                      <span className="rounded-full border border-border-default/60 bg-surface-tertiary px-2 py-0.5 text-[10px] text-text-primary/60">
                        Backup URL
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        className={`${INPUT_CLASS} min-w-[240px] flex-1`}
                        readOnly
                        value={maskedQuickUrl}
                        onFocus={(event) => event.target.select()}
                        aria-label="Temporary HTTPS MCP link with hidden token"
                      />
                      <button
                        type="button"
                        className={SECONDARY}
                        onClick={copyQuickPublicLink}
                        disabled={!api || busy || !quickReady}
                      >
                        {copied === "quick-public" ? "Copied" : "Copy temporary link"}
                      </button>
                    </div>
                    {status?.quickTunnelStatus === "starting" && (
                      <span className="text-xs text-amber-200/80">
                        The temporary tunnel is still becoming reachable.
                      </span>
                    )}
                    {status?.quickTunnelError && (
                      <p className={ERROR_BANNER}>{status.quickTunnelError}</p>
                    )}
                    <span className="text-xs text-text-primary/40">
                      This trycloudflare.com URL changes on every run. It stays available beside the
                      fixed ngrok link, so you can use either one for cloud MCP connectors.
                    </span>
                  </section>
                )}

              {isRunning && maskedLocalHttpsUrl && (
                <section className={LINK_CARD}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className={LABEL}>Local HTTPS</span>
                    <span className="rounded-full border border-border-default/60 bg-surface-tertiary px-2 py-0.5 text-[10px] text-text-primary/60">
                      Self-signed
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      className={`${INPUT_CLASS} min-w-[240px] flex-1`}
                      readOnly
                      value={maskedLocalHttpsUrl}
                      onFocus={(event) => event.target.select()}
                      aria-label="Local HTTPS MCP link with hidden token"
                    />
                    <button
                      type="button"
                      className={PRIMARY}
                      onClick={copyLocalHttpsLink}
                      disabled={!api || busy || !localHttpsReady}
                    >
                      {copied === "local-https" ? "Copied" : "Copy local HTTPS"}
                    </button>
                    <button
                      type="button"
                      className={SECONDARY}
                      onClick={copyLocalHttpsCertificate}
                      disabled={!api || busy || !localHttpsReady}
                    >
                      {copied === "local-cert" ? "Copied" : "Copy cert"}
                    </button>
                  </div>
                  {status?.localHttpsError && (
                    <p className={ERROR_BANNER}>{status.localHttpsError}</p>
                  )}
                  <span className="text-xs text-text-primary/40">
                    This is loopback-only HTTPS at localhost for clients on this computer that
                    can trust the local certificate. “Copy cert” provides it for explicit trust
                    setup. Cloud connectors still need the public HTTPS link above.
                  </span>
                </section>
              )}

              {isRunning && maskedUrl && (
                <section className={LINK_CARD}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className={LABEL}>Local HTTP</span>
                    <span className="rounded-full border border-border-default/60 bg-surface-tertiary px-2 py-0.5 text-[10px] text-text-primary/60">
                      This computer
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      className={INPUT_CLASS}
                      readOnly
                      value={maskedUrl}
                      onFocus={(event) => event.target.select()}
                      aria-label="Local MCP link with hidden token"
                    />
                    <button
                      type="button"
                      className={SECONDARY}
                      onClick={copyLink}
                      disabled={!api || busy || !status?.linkAvailable || !maskedUrl}
                    >
                      {copied === "local" ? "Copied" : "Copy local link"}
                    </button>
                  </div>
                  <span className="text-xs text-text-primary/40">
                    The token is hidden here. “Copy local link” puts the complete private loopback
                    URL on your clipboard for MCP clients running on this computer. Cloud clients
                    need the HTTPS link above.
                  </span>
                </section>
              )}

              {isRunning && status?.localPortInfo && (
                <p className="text-xs text-text-primary/40">
                  Fixed loopback ports: HTTP {status.localPortInfo.http ?? "—"} and HTTPS{" "}
                  {status.localPortInfo.https ?? "—"}. If a port is already taken, the next free
                  port is chosen once and remembered, so copied local links stay stable.
                </p>
              )}

              {!loading && api && !project && (
                <p className={WARNING_BANNER}>
                  Open a project in Infinitely Studio, then start the server.
                </p>
              )}

              {!isRunning && (
                <p className="text-xs text-text-primary/40">
                  Start the server to create private loopback HTTP and HTTPS links plus a public
                  HTTPS link for cloud MCP connectors — fixed when a free token is saved, otherwise
                  temporary.
                </p>
              )}

              {projectChangedWhileRunning && (
                <p className={WARNING_BANNER}>
                  The server is still bound to another project. Restart it to use the current
                  project and clear the old session credentials.
                </p>
              )}

              <section className={CARD}>
                <span className={LABEL}>Server control</span>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={PRIMARY}
                    disabled={!ready || busy || isRunning || loading}
                    onClick={startActiveProject}
                  >
                    {busy && !isRunning ? "Starting..." : "Start server"}
                  </button>
                  {projectChangedWhileRunning && (
                    <button
                      type="button"
                      className={PRIMARY}
                      disabled={busy || loading}
                      onClick={startActiveProject}
                    >
                      {busy ? "Restarting..." : "Restart on current project"}
                    </button>
                  )}
                  <button
                    type="button"
                    className={SECONDARY}
                    disabled={!api || busy || !isRunning}
                    onClick={() => run(() => api.stop(), "Could not stop the MCP server.")}
                  >
                    {busy && isRunning ? "Stopping..." : "Stop server"}
                  </button>
                  <button
                    type="button"
                    className={SECONDARY}
                    disabled={!api || !api.restart || busy || loading || !isRunning || !project}
                    onClick={() =>
                      run(
                        () => restartActiveProject(),
                        "Could not restart the MCP link on the current project.",
                      )
                    }
                  >
                    {busy ? "Restarting..." : "Restart link"}
                  </button>
                </div>
                {loading && (
                  <p className="mt-3 text-xs text-text-primary/40">Loading server status…</p>
                )}
              </section>

            <p className="rounded-lg border border-border-default/40 bg-surface-tertiary/30 px-3 py-2 text-xs leading-relaxed text-text-primary/50">
              Loopback only. Local HTTPS uses a self-signed certificate; the public HTTPS link uses
              your saved free fixed hostname when available, otherwise a temporary Cloudflare
              Quick Tunnel. Every request needs the session token, and all links stop when
              Infinitely Studio quits or the server stops. Project credentials are session-only;
              the optional fixed-link token is encrypted locally and never written to an MCP client
              config.
            </p>
          </div>
        </section>
      </div>
    </Portal>
  );
}
