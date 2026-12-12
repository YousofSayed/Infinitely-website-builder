import Portal from "@/components/Editor/Portal";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { Icons } from "@/components/Icons/Icons";
import { Loader } from "@/components/Loader";
import {
  deleteRecoverySnapshot,
  listRecoverySnapshots,
  restoreRecoverySnapshot,
} from "@/helpers/recovery";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

const BRAND_STROKE = "var(--color-brand-primary)";

const reasonLabel = (reason) => {
  if (reason === "wordpress-save") return "WordPress save";
  if (reason === "before-restore") return "Before restore";
  return "Editor save";
};

const fullDateFormatter =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;
const timeFormatter =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

const formatDate = (timestamp) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return String(timestamp);
  if (!fullDateFormatter) return date.toLocaleString();
  return fullDateFormatter.format(date);
};

const formatRelative = (timestamp) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return formatDate(timestamp);

  const startOfDay = (value) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const dayDiff = Math.round(
    (startOfDay(new Date()) - startOfDay(date)) / 86_400_000,
  );
  const time = timeFormatter ? timeFormatter.format(date) : "";

  if (dayDiff === 0) return `Today${time ? `, ${time}` : ""}`;
  if (dayDiff === 1) return `Yesterday${time ? `, ${time}` : ""}`;
  return formatDate(timestamp);
};

const focusableSelector = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Per-project recovery panel. Snapshots are created automatically before
 * saves; the newest two are kept for each project.
 */
export const RecoveryPanel = ({ project, onClose }) => {
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSnapshots(await listRecoverySnapshots(project.id));
    } catch (err) {
      setError(err?.message || "Failed to load recovery points.");
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  // Modal keyboard behavior: move focus in, keep Tab inside, close on Escape,
  // and restore focus/body scroll when the panel unmounts.
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll(focusableSelector),
      ).filter((element) => element.offsetParent !== null);
      if (!focusables.length) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  const restore = async (snapshot) => {
    if (
      !confirm(
        `Restore ${formatRelative(snapshot.createdAt)}? Your current local project state and source files will be replaced.`,
      )
    ) {
      return;
    }

    const toastId = toast.loading(
      <ToastMsgInfo msg="Restoring recovery point…" />,
    );
    setBusyId(snapshot.id);
    try {
      await restoreRecoverySnapshot(snapshot.id);
      toast.done(toastId);
      toast.success(
        <ToastMsgInfo msg="Recovery point restored. Reopen the project to see it 👍" />,
      );
      await load();
    } catch (err) {
      toast.dismiss(toastId);
      toast.error(
        <ToastMsgInfo msg={`Restore failed: ${err?.message || "Unknown error"}`} />,
      );
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (snapshot) => {
    if (
      !confirm(
        `Delete the recovery point from ${formatRelative(snapshot.createdAt)}?`,
      )
    ) {
      return;
    }

    setBusyId(snapshot.id);
    try {
      await deleteRecoverySnapshot(snapshot.id);
      toast.success(<ToastMsgInfo msg="Recovery point deleted." />);
      await load();
    } catch (err) {
      toast.error(
        <ToastMsgInfo msg={`Delete failed: ${err?.message || "Unknown error"}`} />,
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Portal>
      <section
        className="fixed inset-0 z-[1100] flex items-center justify-center bg-blue-950/40 p-4 auto-animate animate-go-to"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onCloseRef.current?.();
        }}
      >
        <main
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-panel-title"
          aria-describedby="recovery-panel-description"
          className="flex h-[82vh] max-h-[640px] min-h-[400px] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border-default bg-surface-secondary shadow-2xl shadow-black/60"
        >
          <header className="flex shrink-0 items-center gap-3 border-b border-border-default bg-surface-main px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-primary">
              {Icons.recovery({ strokeColor: "white", width: 20, height: 20 })}
            </span>

            <div className="min-w-0 flex-1">
              <h2
                id="recovery-panel-title"
                className="truncate text-sm font-semibold text-text-primary"
              >
                Recovery points
              </h2>
              <p
                id="recovery-panel-description"
                className="truncate text-xs text-slate-400"
              >
                {project.name}
              </p>
            </div>

            <span className="shrink-0 rounded border border-border-default px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
              2 saved max
            </span>

            <button
              ref={closeButtonRef}
              type="button"
              title="Close"
              aria-label="Close recovery panel"
              onClick={() => onCloseRef.current?.()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-400 transition-colors hover:bg-surface-tertiary hover:text-white focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {Icons.close("currentColor", 2, undefined, 16, 16)}
            </button>
          </header>

          <div className="mx-4 mt-3 flex shrink-0 items-start gap-2 rounded border-l-2 border-brand-primary bg-surface-tertiary px-3 py-2.5">
            <span className="mt-0.5 shrink-0 text-brand-primary">
              {Icons.recovery({ strokeColor: BRAND_STROKE, width: 16, height: 16 })}
            </span>
            <p className="text-xs leading-relaxed text-slate-300">
              Recovery points are saved automatically before editor and
              WordPress saves. The newest two are kept.
            </p>
          </div>

          <section className="min-h-0 flex-1 overflow-y-auto p-4">
            {loading && (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-3">
                <Loader width={30} height={30} />
                <p className="text-xs text-slate-400">Loading recovery points…</p>
              </div>
            )}

            {!loading && error && (
              <div className="rounded border border-red-500/60 bg-red-950/40 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            {!loading && !error && snapshots.length === 0 && (
              <div className="flex min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-border-default bg-surface-main px-6 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-tertiary text-brand-primary">
                  {Icons.recovery({ strokeColor: BRAND_STROKE, width: 22, height: 22 })}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-text-primary">
                  No recovery points yet
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Save the project once to create your first recovery point.
                </p>
              </div>
            )}

            {!loading && !error && snapshots.length > 0 && (
              <ul className="flex flex-col gap-2">
                {snapshots.map((snapshot, index) => {
                  const fileCount = Array.isArray(snapshot.files)
                    ? snapshot.files.length
                    : 0;
                  const isBusy = busyId === snapshot.id;
                  const isLatest = index === 0;

                  return (
                    <li
                      key={snapshot.id}
                      className={`rounded-lg border bg-surface-tertiary p-3 ${
                        isLatest ? "border-brand-primary" : "border-border-default"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isLatest
                                ? "bg-brand-primary text-white"
                                : "bg-surface-main text-slate-400"
                            }`}
                          >
                            {Icons.recovery({
                              strokeColor: isLatest ? "white" : "#94a3b8",
                              width: 18,
                              height: 18,
                            })}
                          </span>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-sm font-semibold text-text-primary">
                                {formatRelative(snapshot.createdAt)}
                              </h3>
                              {isLatest && (
                                <span className="rounded bg-brand-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                                  Latest
                                </span>
                              )}
                            </div>

                            <p className="mt-1 text-xs text-slate-400">
                              {reasonLabel(snapshot.reason)}
                              <span className="mx-1.5 text-slate-600">•</span>
                              {fileCount} source {fileCount === 1 ? "file" : "files"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {formatDate(snapshot.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => restore(snapshot)}
                            title="Restore local project data and source files (remote WordPress content is not changed)"
                            className="inline-flex items-center gap-1.5 rounded bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isBusy ? (
                              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-r-white" />
                            ) : (
                              Icons.recovery({
                                strokeColor: "currentColor",
                                width: 16,
                                height: 16,
                              })
                            )}
                            <span>{isBusy ? "Working…" : "Restore"}</span>
                          </button>

                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => remove(snapshot)}
                            title="Delete this recovery point"
                            className="inline-flex items-center gap-1.5 rounded border border-border-default bg-surface-main px-3 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:bg-surface-secondary hover:text-white focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {Icons.trash("currentColor", 1.8, 14, 14)}
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

        </main>
      </section>
    </Portal>
  );
};
