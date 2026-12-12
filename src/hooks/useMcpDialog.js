import { useCallback } from "react";
import { atom, useRecoilState } from "recoil";

export const mcpDialogState = atom({
  key: "mcpDialogState",
  default: false,
});

export function useMcpDialog() {
  const [isOpen, setIsOpen] = useRecoilState(mcpDialogState);

  const showMcpDialog = useCallback(() => setIsOpen(true), []);
  const hideMcpDialog = useCallback(() => setIsOpen(false), []);

  return {
    isMcpDialogOpen: isOpen,
    showMcpDialog,
    hideMcpDialog,
  };
}
