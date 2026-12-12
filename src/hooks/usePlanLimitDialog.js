
import { useCallback, useState } from "react";
import { atom, useRecoilState } from "recoil";

export const planLimitDialogState = atom({
    key: "planLimitDialogState",
    default: {
        open: false,
        feature: "this feature",
        currentPlan: "Free",
        limit: undefined,
    },
})

export function usePlanLimitDialog() {
  const [limitDialog, setLimitDialog] = useRecoilState(planLimitDialogState);

  const showPlanLimitDialog = useCallback((options = {}) => {
    setLimitDialog({
      open: true,
      feature: options.feature ?? "this feature",
      currentPlan: options.currentPlan ?? "Free",
      limit: options.limit,
    });
  }, []);

  const hidePlanLimitDialog = useCallback(() => {
    setLimitDialog((current) => ({
      ...current,
      open: false,
    }));
     window.projectId = null;
  }, []);

  return {
    limitDialog,
    showPlanLimitDialog,
    hidePlanLimitDialog,
  };
}
