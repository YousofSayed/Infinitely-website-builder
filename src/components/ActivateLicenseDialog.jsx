import {
  activateLicense,
  deactivateLicense,
  getCurrentPlan,
  getLicense,
  validateLicense,
} from "@/api/license.api";
import Portal from "@/components/Editor/Portal";
import { Button } from "@/components/Protos/Button";
import { useBusyCallback } from "@/hooks/useBusyCallback";
import { useEffect, useRef, useState } from "react";

const UPGRADE_URL =
  "https://infinitely.lemonsqueezy.com/checkout/buy/b6417f99-9fc1-4522-8ef5-d58733dd2c18";

const STATUS_CONFIG = {
  active: {
    label: "Verified",
    icon: "✓",
    color: "text-emerald-400",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    description: "Your license has been verified successfully.",
  },
  offline: {
    label: "Unverified",
    icon: "!",
    color: "text-amber-400",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    description:
      "Your saved license could not be verified because the service is unavailable.",
  },
  invalid: {
    label: "Invalid",
    icon: "!",
    color: "text-red-400",
    badge: "border-red-500/30 bg-red-500/10 text-red-300",
    description: "This license could not be validated.",
  },
};

const maskLicenseKey = (key = "") => {
  if (!key) return "Unavailable";

  return `${"•".repeat(Math.min(20, Math.max(8, key.length - 4)))}${key.slice(-4)}`;
};

const formatDate = (date) => {
  if (!date) return null;

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
};

const formatDateTime = (date) => {
  if (!date) return null;

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
};

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-[#e5e7eb]/50">{label}</span>
      <div className="break-words text-sm text-white">{children}</div>
    </div>
  );
}

function ActivationUsage({ license }) {
  const usage = license.activationUsage;
  const limit = license.activationLimit;

  if (
    typeof usage !== "number" ||
    typeof limit !== "number" ||
    !Number.isFinite(usage) ||
    !Number.isFinite(limit)
  ) {
    return null;
  }

  const safeUsage = Math.max(0, usage);
  const safeLimit = Math.max(0, limit);
  const percentage =
    safeLimit > 0
      ? Math.min(100, Math.round((safeUsage / safeLimit) * 100))
      : 0;
  const remaining = Math.max(0, safeLimit - safeUsage);

  return (
    <div className="border-t border-[#1e293b] pt-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-[#e5e7eb]/60">
          Activations used
        </span>

        <span className="text-sm font-semibold tabular-nums">
          {safeUsage} / {safeLimit}
        </span>
      </div>

      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-[#1e293b]"
        role="progressbar"
        aria-label="License activation usage"
        aria-valuemin={0}
        aria-valuemax={safeLimit}
        aria-valuenow={Math.min(safeUsage, safeLimit)}
      >
        <div
          className="h-full rounded-full bg-blue-500 transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[#e5e7eb]/50">
        <span>
          {remaining} {remaining === 1 ? "activation" : "activations"} available
        </span>
        <span>{percentage}%</span>
      </div>

      <p className="mt-2 text-xs leading-5 text-[#e5e7eb]/40">
        This count comes from the licensing service. It does not identify
        individual devices.
      </p>
    </div>
  );
}

export function ActivateLicenseDialog({ open, onClose }) {
  const [licenseKey, setLicenseKey] = useState("");
  const [license, setLicense] = useState(null);
  const [plan, setPlan] = useState(null);

  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isManaging, setIsManaging] = useState(false);
  const [showActivationForm, setShowActivationForm] = useState(false);

  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);

  const displayedPlan = plan ?? getCurrentPlan();


  
  const [handleSubmit, { isLoading: isSubmitting }] = useBusyCallback(
    async (event) => {
      event.preventDefault();
      setError("");
      setNotice("");

      const key = licenseKey.trim();

      if (!key) {
        setError("Please enter your license key.");
        inputRef.current?.focus();
        return;
      }

      try {
        const result = await activateLicense(key);

        setLicense(result.license);
        setPlan(result.plan);
        setLicenseKey("");
        setStatus("active");
        setShowActivationForm(false);
        setNotice("Your Infinitely Studio license has been activated successfully.");
      } catch (err) {
        setError(
          err?.message || "License activation failed. Please try again."
        );
      }
    }
  );

  const busy = isSubmitting || isManaging || status === "checking";

  // Load and validate the saved license whenever the dialog opens.
  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const loadLicense = async () => {
      setError("");
      setNotice("");
      setLicenseKey("");

      const savedLicense = getLicense();

      if (!savedLicense?.licenseKey || !savedLicense?.instanceId) {
        setLicense(null);
        setPlan(getCurrentPlan());
        setStatus("idle");
        setShowActivationForm(true);
        return;
      }

      // Show cached details immediately while online validation runs.
      setLicense(savedLicense);
      setPlan(getCurrentPlan());
      setStatus("checking");
      setShowActivationForm(false);

      try {
        const result = await validateLicense();

        if (cancelled) return;

        if (result.valid) {
          setLicense(result.license);
          setPlan(result.plan);
          setStatus("active");
        } else {
          // validateLicense clears the stored license for invalid responses.
          setLicense(null);
          setPlan(result.plan);
          setStatus("invalid");
          setShowActivationForm(true);
          setNotice(
            "Your saved license is no longer valid. Activate another license to continue."
          );
        }
      } catch {
        if (cancelled) return;

        // A network failure does not prove that the license is invalid.
        setLicense(savedLicense);
        setPlan(getCurrentPlan());
        setStatus("offline");
        setShowActivationForm(false);
        setNotice(
          "We couldn't verify your license online. Your saved details remain available, but current validity could not be confirmed."
        );
      }
    };

    loadLicense();

    return () => {
      cancelled = true;
    };
  }, [open]);

  // Remember and restore keyboard focus when the dialog opens and closes.
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement;

    return () => {
      const previous = previousFocusRef.current;

      if (previous && typeof previous.focus === "function") {
        previous.focus();
      }
    };
  }, [open]);

  // Focus the most useful control whenever the dialog or its main view changes.
  useEffect(() => {
    if (!open || status === "checking") return;

    if (showActivationForm) {
      inputRef.current?.focus();
    } else {
      closeButtonRef.current?.focus();
    }
  }, [open, showActivationForm, status]);

  // Handle Escape without allowing the dialog to close during an operation.
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();

        if (!isSubmitting && !isManaging && status !== "checking") {
          handleClose();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isSubmitting, isManaging, status]);

  const handleRecheck = async () => {
    setError("");
    setNotice("");
    setIsManaging(true);
    setStatus("checking");

    try {
      const result = await validateLicense();

      if (result.valid) {
        setLicense(result.license);
        setPlan(result.plan);
        setStatus("active");
        setShowActivationForm(false);
        setNotice("Your license is valid and active.");
      } else {
        setLicense(null);
        setPlan(result.plan);
        setStatus("invalid");
        setShowActivationForm(true);
        setNotice("Your license is no longer valid. Activate another license to continue.");
      }
    } catch (err) {
      // Preserve cached license details if verification fails due to connectivity.
      setLicense(getLicense());
      setPlan(getCurrentPlan());
      setStatus("offline");
      setShowActivationForm(false);
      setError(
        err?.message ||
          "Unable to verify your license. Check your connection and try again."
      );
    } finally {
      setIsManaging(false);
    }
  };

  const handleDeactivate = async () => {
    const confirmed = window.confirm(
      "Deactivate this installation? This removes the activation for this installation. It does not cancel your subscription."
    );

    if (!confirmed) return;

    setError("");
    setNotice("");
    setIsManaging(true);

    try {
      await deactivateLicense();

      setLicense(null);
      setPlan(getCurrentPlan());
      setStatus("idle");
      setShowActivationForm(true);
      setNotice("License deactivated successfully.");
    } catch (err) {
      setError(
        err?.message || "Unable to deactivate your license. Please try again."
      );
    } finally {
      setIsManaging(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting || isManaging || status === "checking") return;

    setError("");
    setNotice("");
    setLicenseKey("");
    onClose();
  };

  const handleDialogKeyDown = (event) => {
    if (event.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );

    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  const statusInfo = STATUS_CONFIG[status];
  const isVerified = status === "active";
  const hasSavedLicense = Boolean(license);
  const activationUsageAvailable =
    typeof license?.activationUsage === "number" &&
    typeof license?.activationLimit === "number";

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-blue-950/40 p-4 auto-animate animate-go-to"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) handleClose();
        }}
      >
        <section
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="license-dialog-title"
          aria-describedby="license-dialog-description"
          onKeyDown={handleDialogKeyDown}
          className="my-auto flex max-h-[min(90dvh,800px)] w-[460px] max-w-full auto-animate flex-col overflow-hidden rounded-2xl border border-[#475569] bg-[#020617] text-white shadow-2xl"
        >
          {/* Header */}
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#1e293b] px-5 py-4 auto-animate">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/brands/infinitely/logo.svg"
                alt=""
                aria-hidden="true"
                className="h-9 w-9 shrink-0"
              />

              <div className="min-w-0">
                <h2
                  id="license-dialog-title"
                  className="text-sm font-semibold"
                >
                  Infinitely Studio
                </h2>
                <p className="text-xs text-[#e5e7eb]/60">
                  License Management
                </p>
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleClose}
              disabled={busy}
              aria-label="Close license management"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl text-[#e5e7eb]/50 transition hover:bg-[#1e293b] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              ×
            </button>
          </header>

          {/* Scrollable content */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain auto-animate">
            <div className="flex flex-col gap-5 p-5 auto-animate">
              <p
                id="license-dialog-description"
                className="sr-only"
              >
                Activate, verify, or deactivate your Infinitely Studio license.
              </p>

              {/* Status messages */}
              {notice && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm leading-5 text-emerald-300"
                >
                  {notice}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm leading-5 text-red-300"
                >
                  {error}
                </div>
              )}

              {/* Initial / manual verification progress */}
              {status === "checking" && (
                <div
                  className="flex items-center gap-3 rounded-xl border border-[#1e293b] bg-[#0f172a] p-4"
                  role="status"
                  aria-live="polite"
                >
                  <div className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-blue-400/30 border-t-blue-400" />

                  <div>
                    <p className="text-sm font-medium">
                      Checking your license
                    </p>
                    <p className="mt-1 text-xs text-[#e5e7eb]/50">
                      Contacting Lemon Squeezy...
                    </p>
                  </div>
                </div>
              )}

              {/* Saved license */}
              {hasSavedLicense && !showActivationForm && (
                <div className="flex flex-col gap-4 auto-animate">
                  <div className="flex items-start gap-3 auto-animate">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f172a] text-lg font-semibold ${
                        statusInfo?.color ?? "text-[#e5e7eb]/60"
                      }`}
                      aria-hidden="true"
                    >
                      {statusInfo?.icon ?? "…"}
                    </div>

                    <div className="min-w-0 flex-1 auto-animate">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold">
                          {status === "active"
                            ? "License verified"
                            : status === "offline"
                              ? "License saved"
                              : "License details"}
                        </h3>

                        {statusInfo && (
                          <span
                            className={`rounded-md border px-2 py-0.5 text-xs font-medium ${statusInfo.badge}`}
                          >
                            {statusInfo.label}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-sm leading-5 text-[#e5e7eb]/60">
                        {statusInfo?.description}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-4">
                    {/* Plan */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-[#e5e7eb]/60">
                        Current plan
                      </span>

                      <span className="rounded-md bg-blue-500/10 px-2.5 py-1 text-sm font-semibold text-blue-300">
                        {displayedPlan?.name ?? "Unknown"}
                      </span>
                    </div>

                    <div className="my-4 border-t border-[#1e293b]" />

                    {/* License key */}
                    <DetailRow label="License key">
                      <div className="flex items-center justify-between gap-3">
                        <code className="break-all tracking-wider">
                          {maskLicenseKey(license.licenseKey)}
                        </code>
                        <span className="shrink-0 text-xs text-[#e5e7eb]/40">
                          Hidden
                        </span>
                      </div>
                    </DetailRow>

                    {/* Customer */}
                    {license.customerEmail && (
                      <div className="mt-4">
                        <DetailRow label="Customer email">
                          {license.customerEmail}
                        </DetailRow>
                      </div>
                    )}

                    {/* Expiration */}
                    <div className="mt-4 auto-animate">
                      <DetailRow label="License expiration">
                        {license.expiresAt
                          ? formatDate(license.expiresAt) ??
                            "Expiration date unavailable"
                          : "No expiration date provided by the licensing service"}
                      </DetailRow>

                      {!license.expiresAt && (
                        <p className="mt-1 text-xs leading-5 text-[#e5e7eb]/40">
                          This does not confirm your subscription's next renewal
                          date or guarantee that the license will remain valid.
                        </p>
                      )}
                    </div>

                    {/* Activation usage */}
                    <div className="mt-4">
                      <ActivationUsage license={license} />
                    </div>

                    {/* Verification timestamp */}
                    {license.lastValidatedAt && (
                      <div className="mt-4 border-t border-[#1e293b] pt-4">
                        <DetailRow label="Last successful verification">
                          {formatDateTime(license.lastValidatedAt) ??
                            "Date unavailable"}
                        </DetailRow>
                      </div>
                    )}
                  </div>

                  {/* Upgrade */}
                  <a
                    href={UPGRADE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#020617]"
                  >
                    Upgrade your plan
                    <span aria-hidden="true">↗</span>
                  </a>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      onClick={() => {
                        setError("");
                        setNotice("");
                        setLicenseKey("");
                        setShowActivationForm(true);
                      }}
                      disabled={busy}
                      className="bg-surface-tertiary font-medium"
                    >
                      Use another key
                    </Button>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        onClick={handleRecheck}
                        disabled={busy}
                        className="bg-surface-tertiary font-medium"
                      >
                        {isManaging ? "Verifying..." : "Verify"}
                      </Button>

                      <Button
                        type="button"
                        onClick={handleDeactivate}
                        disabled={busy}
                        className="bg-surface-tertiary font-medium"
                      >
                        Deactivate
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Activation form */}
              {showActivationForm && (
                <div className="flex flex-col gap-4">
                  <div>
                    <h3 className="text-lg font-semibold">
                      {status === "invalid"
                        ? "Activate another license"
                        : hasSavedLicense
                          ? "Use another license"
                          : "Activate your license"}
                    </h3>

                    <p className="mt-1 text-sm leading-5 text-[#e5e7eb]/60">
                      Enter your Infinitely Studio license key to activate
                      your plan.
                    </p>
                  </div>

                  <form
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-4"
                  >
                    <div className="flex flex-col gap-2">
                      <label
                        htmlFor="activate-license-key"
                        className="text-sm font-medium text-[#e5e7eb]/80"
                      >
                        License key
                      </label>

                      <input
                        ref={inputRef}
                        id="activate-license-key"
                        name="licenseKey"
                        type="password"
                        value={licenseKey}
                        onChange={(event) => {
                          setLicenseKey(event.target.value);
                          setError("");
                        }}
                        placeholder="Enter your license key"
                        autoComplete="off"
                        spellCheck={false}
                        disabled={busy}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                          error ? "license-key-error" : "license-key-help"
                        }
                        className="w-full rounded-lg border border-[#475569] bg-[#0f172a] px-3 py-3 text-sm text-white outline-none transition placeholder:text-[#e5e7eb]/30 focus:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30 disabled:opacity-60"
                      />

                      {error && (
                        <p
                          id="license-key-error"
                          className="text-xs text-red-300"
                        >
                          {error}
                        </p>
                      )}
                    </div>

                    <p
                      id="license-key-help"
                      className="text-xs leading-5 text-[#e5e7eb]/50"
                    >
                      Your license will be verified by Lemon Squeezy before
                      activation. If activation fails, your existing saved
                      license is not intentionally deactivated by this dialog.
                    </p>

                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#1e293b] pt-4">
                      {hasSavedLicense && (
                        <Button
                          type="button"
                          onClick={() => {
                            setShowActivationForm(false);
                            setError("");
                            setNotice("");
                          }}
                          disabled={busy}
                          className="bg-surface-tertiary font-medium"
                        >
                          Back
                        </Button>
                      )}

                      <Button
                        type="button"
                        onClick={handleClose}
                        disabled={busy}
                        className="bg-surface-tertiary font-medium"
                      >
                        Close
                      </Button>

                      <Button type="submit" disabled={busy}>
                        {isSubmitting ? "Activating..." : "Activate license"}
                      </Button>
                    </div>
                  </form>

                  {!hasSavedLicense && (
                    <a
                      href={UPGRADE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-center text-sm font-medium text-blue-400 hover:text-blue-300"
                    >
                      View plans and upgrade ↗
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </Portal>
  );
}
