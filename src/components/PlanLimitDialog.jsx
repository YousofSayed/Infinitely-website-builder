import { getCurrentPlan } from "@/api/license.api";
import Portal from "@/components/Editor/Portal";
import { Button } from "@/components/Protos/Button";
import { ShowIf } from "@/components/ShowIf";
import { getProjectId } from "@/helpers/functions";
import { checkFeaturesLimit, checkProjectLimit } from "@/helpers/projectPlanLimit";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export function PlanLimitDialog({
  open,
  onClose,
  feature = "this feature",
  currentPlan = "Free",
  limit,
  onUpgrade,
}) {
  if (!open) return null;

  const plan = getCurrentPlan();
  const [features, setFeatures] = useState([]);

  useEffect(() => {
    (async () => {
      const id = getProjectId() || window.projectId;
      const featuresWillBeAdded = id ? (await checkFeaturesLimit(id)).filter(
          (f) => f.reached,
        ) : (await checkProjectLimit()).filter((f) => f.reached);
      setFeatures(
        featuresWillBeAdded
      );
    })();
  }, []);

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[99999] flex items-center justify-center bg-blue-950/40 auto-animate animate-go-to"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="w-[420px] max-w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-[#475569] bg-[#020617] text-white shadow-2xl">
          <div className="flex items-center gap-3 border-b border-[#1e293b] px-5 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
              <span className="text-xl">↗</span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Plan limit reached</div>
              <div className="text-xs text-[#e5e7eb]/60">Infinitely Studio</div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg w-8 h-8 flex items-center justify-center text-lg text-[#e5e7eb]/50 transition hover:bg-[#1e293b] hover:text-white"
            >
              ×
            </button>
          </div>

          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-2">
              <ShowIf condition={features.length}>
                {() => (
                  <>
                    {features.map(({ feature } , index) => (
                      <h2 key={index} className="text-lg font-semibold">
                        ⚠ You've reached your {feature} limit
                      </h2>
                    ))}
                  </>
                )}
              </ShowIf>

              <p className="text-sm leading-6 text-[#e5e7eb]/60">
                Your {plan.name} plan doesn't allow you to continue using this{" "}
                {features.length > 1 ? "features" : "feature"} beyond your
                current limit. Upgrade your plan to unlock more.
              </p>
            </div>

            {limit != null && (
              <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-3">
                <div className="text-xs text-[#e5e7eb]/50">
                  Current plan limit
                </div>
                <div className="mt-1 text-sm font-medium">{limit}</div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#1e293b] px-5 py-4">
            <Button
              type="button"
              onClick={onClose}
              className="bg-surface-tertiary font-medium"
            >
              Maybe later
            </Button>

            <a
              className="flex justify-center items-center p-2 bg-brand-primary rounded-lg font-medium"
              href="https://infinitely.lemonsqueezy.com/checkout/buy/b6417f99-9fc1-4522-8ef5-d58733dd2c18"
              target="_blank"
            >
              Upgrade Plan
            </a>
          </div>
        </div>
      </div>
    </Portal>
  );
}
