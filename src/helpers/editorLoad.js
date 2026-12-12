import { InfinitelyEvents } from "@/constants/infinitelyEvents";

// Page switching has its own "discard unsaved changes?" confirmation. The
// storage plugins must not ask a second "save before reloading?" question or
// wait forever for a store that was skipped.
export const PAGE_SWITCH_LOAD_OPTION = "infinitelyPageSwitch";

export function pageSwitchLoadOptions(extra = {}) {
  return { ...extra, [PAGE_SWITCH_LOAD_OPTION]: true };
}

export function isPageSwitchLoad(options) {
  return Boolean(options && options[PAGE_SWITCH_LOAD_OPTION] === true);
}

// Never leave the editor behind its loader because a storeEnd event was
// skipped. Returning lets the caller continue with a bounded warning instead.
export function waitForStoreEnd(editor, { timeoutMs = 12000 } = {}) {
  return new Promise((resolve) => {
    if (!editor) {
      resolve({ timedOut: false, skipped: true });
      return;
    }

    let settled = false;
    let timer = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      editor.off?.(InfinitelyEvents.storage.storeEnd, onEnd);
      if (result.timedOut) editor.infStore = false;
      resolve(result);
    };

    const onEnd = () => finish({ timedOut: false, skipped: false });

    editor.on?.(InfinitelyEvents.storage.storeEnd, onEnd);
    if (!editor.infStore) {
      finish({ timedOut: false, skipped: true });
      return;
    }
    timer = setTimeout(() => finish({ timedOut: true, skipped: false }), timeoutMs);
  });
}
