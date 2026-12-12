import { useCallback, useEffect, useSyncExternalStore } from "react";
import { electronApi } from "@/utils/electronApi";


let updateState = {
  status: "idle",
  update: null,
  progress: 0,
  error: "",
};
let listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return updateState;
}

function setState(newState) {
  updateState = { ...updateState, ...newState };
  listeners.forEach((listener) => listener());
}

let isListenerRegistered = false;

export function useAppUpdate({ enabled = true } = {}) {
  const updater = electronApi?.electronUpdater;
  // Use useSyncExternalStore to share state across different components
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!enabled || !updater || isListenerRegistered) return;
    isListenerRegistered = true;

    updater.onChecking?.(() => setState({ status: "checking", error: "" }));
    updater.onAvailable?.((info) => setState({ update: info, status: "available" }));
    updater.onNotAvailable?.(() => setState({ update: null, status: "latest" }));
    updater.onProgress?.((info) => setState({ progress: info?.percent || 0, status: "downloading" }));
    updater.onDownloaded?.((info) => setState({ update: info, progress: 100, status: "downloaded" }));
    updater.onError?.((info) => setState({ error: info?.message || "Failed to check for updates.", status: "error" }));


    updater.check();
  }, [enabled, updater]);

  const check = useCallback(async () => {
    if (!updater) return;
    setState({ status: "checking", error: "", update: null, progress: 0 });
    await updater.check();
  }, [updater]);

  const download = useCallback(async () => {
    if (!updater) return;
    setState({ status: "downloading", progress: 0 });
    await updater.download();
  }, [updater]);

  const install = useCallback(async () => {
    if (!updater) return;
    setState({ status: "installing" });
    await updater.install();
  }, [updater]);

  const isUpdateAvailable =
    state.status === "available" ||
    state.status === "downloading" ||
    state.status === "downloaded" ||
    state.status === "installing";

  return {
    status: state.status,
    update: state.update,
    progress: state.progress,
    error: state.error,
    isUpdateAvailable,
    check,
    download,
    install,
    isDesktop: !!updater,
  };
}
