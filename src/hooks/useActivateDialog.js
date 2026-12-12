import { useCallback, useState } from "react";
import { atom, useRecoilState } from "recoil";

export const activateDialogState = atom({
    key: 'activateDialogState',
    default: false
})

export function useActivateDialog() {
  const [isActivateDialogOpen, setIsActivateDialogOpen] = useRecoilState(activateDialogState);

  const showActivateDialog = useCallback(() => {
    setIsActivateDialogOpen(true);
  }, []);

  const hideActivateDialog = useCallback(() => {
    setIsActivateDialogOpen(false);
  }, []);

  return {
    isActivateDialogOpen,
    showActivateDialog,
    hideActivateDialog,
  };
}