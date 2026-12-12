import { Select } from "@/components/Editor/Protos/Select";
import {
  CONTEXT_POLICIES,
  MAX_TOKEN_OPTIONS,
  displayUsage,
  formatTokens,
  getAiSettings,
  normalizeMaxTokens,
  updateAiSettings,
} from "@/ai/tokenSettings";
import React, { useEffect, useMemo, useState } from "react";

// Shown only after a reply finishes. Exact usage comes from the provider when it
// reports one; otherwise the message length is labelled as an estimate.
export const UsageSummary = ({ projectId, usage, text = "" }) => {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(null);
  const [maxTokens, setMaxTokens] = useState("");
  const [contextPolicy, setContextPolicy] = useState("auto");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const shown = useMemo(() => displayUsage(usage, text), [usage, text]);

  const load = async () => {
    const current = await getAiSettings(projectId);
    setSettings(current);
    setMaxTokens(normalizeMaxTokens(current.max_tokens));
    setContextPolicy(current.contextPolicy || "auto");
  };

  useEffect(() => {
    if (open && !settings) load();
  }, [open, settings, projectId]);

  const maxOptions = useMemo(() => {
    const current = normalizeMaxTokens(maxTokens);
    if (!current) return MAX_TOKEN_OPTIONS;
    if (MAX_TOKEN_OPTIONS.some((option) => option.value === current))
      return MAX_TOKEN_OPTIONS;
    return [
      { value: current, title: `${formatTokens(current)} (current)` },
      ...MAX_TOKEN_OPTIONS,
    ];
  }, [maxTokens]);

  if (!shown.total) return null;

  const save = async () => {
    setSaving(true);
    setStatus("");
    try {
      const patch = {
        max_tokens: maxTokens ? Number(maxTokens) : undefined,
        contextPolicy,
      };
      await updateAiSettings(projectId, patch);
      setSettings((old) => ({ ...(old || {}), ...patch }));
      setStatus("Saved for future replies.");
    } catch (error) {
      setStatus(error?.message || "Could not save token limits.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <details
      className="rounded-lg border border-white/10 bg-surface-tertiary/50 text-xs text-slate-300"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer px-2 py-1 text-slate-400 hover:text-text-primary">
        Tokens · {formatTokens(shown.total)}
        {shown.estimated ? " (estimated)" : ""} — manage limits
      </summary>

      <div className="flex flex-col gap-2 p-2">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-400">
          <span>Input {formatTokens(shown.input)}</span>
          <span>Output {formatTokens(shown.output)}</span>
          <span>Total {formatTokens(shown.total)}</span>
        </div>
        {shown.estimated && (
          <p className="text-slate-500">
            This provider did not report usage, so the total is estimated from
            the reply length.
          </p>
        )}

        <div className="flex flex-col gap-1">
          <span className="text-text-primary">Reply limit</span>
          <Select
            inputClassName="!p-2 bg-surface-secondary"
            containerClassName="!p-0"
            keywords={maxOptions}
            placeholder="8,192 (default)"
            value={maxTokens}
            onAll={(value) => setMaxTokens(String(value || ""))}
          />
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-text-primary">Context window</span>
          <Select
            inputClassName="!p-2 bg-surface-secondary"
            containerClassName="!p-0"
            keywords={CONTEXT_POLICIES}
            placeholder="Auto"
            value={contextPolicy}
            onAll={(value) => setContextPolicy(String(value || "auto"))}
          />
          <p className="text-slate-500">
            Use “Safe” when a free model has a small context window.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving || !settings}
            onClick={save}
            className="rounded bg-brand-primary px-2 py-1 font-medium text-white transition-colors hover:brightness-110 disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save for future replies"}
          </button>
          {status && <span className="text-slate-400">{status}</span>}
        </div>
      </div>
    </details>
  );
};
