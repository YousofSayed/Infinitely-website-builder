// Cross-mount registry for Infinitely AI chat runs.
//
// A chat response must keep running (and keep saving) even when the chat panel
// unmounts because the user switched to another editor view. Until now the run
// lived only inside the unmounted component instance: the next mount read the
// last saved draft (still marked streaming) once and never re-attached, so the
// UI showed a frozen "Working on it…" forever, the finished reply never
// appeared, and "Stop" pointed at the old instance's abort controller.
//
// This module is the shared, dependency-free source of truth for:
//   - which chats currently have a run (so a remounted panel re-attaches,
//     blocks duplicate sends and can abort a run it does not own);
//   - "messages changed" notifications (a run saves its draft/final messages
//     and every mounted panel instance for that chat reloads them);
//   - "chats changed" notifications (a detached run renames the chat).
//
// It is plain ESM with no imports so it can be unit-tested directly
// (mcp/test/ai-chat-runs.mjs) and imported from any component.

const runs = new Map(); // chatId -> { controller, startedAt }
const runListeners = new Set();
const messageListeners = new Map(); // chatId -> Set<() => void>
const chatsListeners = new Set();

const safeCall = (fn) => {
  try {
    fn();
  } catch {
    // A broken listener must never break the run or the other listeners.
  }
};

export function startRun(chatId, controller) {
  if (!chatId) return;
  runs.set(String(chatId), { controller: controller || null, startedAt: Date.now() });
  notifyRunsChanged();
}

export function endRun(chatId) {
  if (!chatId) return;
  runs.delete(String(chatId));
  notifyRunsChanged();
}

export function getRun(chatId) {
  if (!chatId) return null;
  return runs.get(String(chatId)) || null;
}

export function hasActiveRun(chatId) {
  return Boolean(getRun(chatId));
}

export function listActiveRuns() {
  return [...runs.keys()];
}

export function notifyRunsChanged() {
  for (const fn of [...runListeners]) safeCall(fn);
}

export function subscribeRuns(fn) {
  runListeners.add(fn);
  return () => {
    runListeners.delete(fn);
  };
}

// Fired after the messages of a chat were written to project storage, so a
// panel instance that is not the run's owner can pick the new content up.
export function publishMessagesChanged(chatId) {
  if (!chatId) return;
  const set = messageListeners.get(String(chatId));
  if (!set) return;
  for (const fn of [...set]) safeCall(fn);
}

export function subscribeMessages(chatId, fn) {
  const key = String(chatId);
  let set = messageListeners.get(key);
  if (!set) {
    set = new Set();
    messageListeners.set(key, set);
  }
  set.add(fn);
  return () => {
    set.delete(fn);
    if (!set.size) messageListeners.delete(key);
  };
}

export function publishChatsChanged() {
  for (const fn of [...chatsListeners]) safeCall(fn);
}

export function subscribeChats(fn) {
  chatsListeners.add(fn);
  return () => {
    chatsListeners.delete(fn);
  };
}
