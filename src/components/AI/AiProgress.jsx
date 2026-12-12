import React, { useEffect, useState } from "react";

const elapsedLabel = (ms) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
};

const Spinner = () => (
  <svg
    className="animate-spin shrink-0"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      strokeWidth="3"
      opacity="0.25"
    />
    <path
      d="M21 12a9 9 0 0 0-9-9"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

// A calm, informative waiting state. Free models can pause before the first
// token, so this shows what the agent is doing instead of a dead spinner.
export const AiProgress = ({
  startedAt,
  stage = "Getting ready…",
  steps = 0,
  provider = "",
  model = "",
  onStop,
}) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const elapsed = startedAt ? Math.max(0, now - startedAt) : 0;
  const context = [provider, model].filter(Boolean).join(" · ");

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-2 rounded-lg border border-white/10 bg-surface-tertiary/70 p-2 text-xs text-slate-300"
    >
      <div className="flex items-center gap-2">
        <span className="text-brand-primary">
          <Spinner />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-text-primary">
          {stage}
        </span>
        <span className="shrink-0 font-mono tabular-nums text-slate-400">
          {elapsedLabel(elapsed)}
        </span>
        {onStop && (
          <button
            type="button"
            title="Stop generating"
            aria-label="Stop generating"
            onClick={onStop}
            className="shrink-0 rounded px-2 py-0.5 text-slate-300 transition-colors hover:bg-[crimson] hover:text-white"
          >
            Stop
          </button>
        )}
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-surface-secondary">
        <div
          className="h-full rounded-full bg-brand-primary/70 transition-[width] duration-500 ease-linear"
          style={{ width: `${12 + (Math.floor(elapsed / 900) % 8) * 11}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
        {steps > 0 && (
          <span>
            {steps} step{steps > 1 ? "s" : ""} complete
          </span>
        )}
        {context && <span className="min-w-0 truncate">{context}</span>}
        <span>Long requests may take a minute on free models.</span>
      </div>
    </div>
  );
};
