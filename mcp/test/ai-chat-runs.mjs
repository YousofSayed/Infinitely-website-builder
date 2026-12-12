import assert from "node:assert/strict";
import {
  endRun,
  getRun,
  hasActiveRun,
  listActiveRuns,
  publishChatsChanged,
  publishMessagesChanged,
  startRun,
  subscribeChats,
  subscribeMessages,
  subscribeRuns,
} from "../../src/ai/chatRuns.js";

// --- run lifecycle + run subscribers ---------------------------------------
let runEvents = 0;
const unsubscribeRuns = subscribeRuns(() => {
  runEvents += 1;
});
assert.equal(hasActiveRun("chat-1"), false);
assert.equal(getRun("chat-1"), null);

const controller = { abort: () => {} };
startRun("chat-1", controller);
assert.equal(hasActiveRun("chat-1"), true);
assert.equal(getRun("chat-1").controller, controller);
assert.ok(getRun("chat-1").startedAt > 0);
assert.deepEqual(listActiveRuns(), ["chat-1"]);
assert.equal(runEvents, 1, "startRun notifies run subscribers");

endRun("chat-1");
assert.equal(hasActiveRun("chat-1"), false);
assert.equal(runEvents, 2, "endRun notifies run subscribers");

unsubscribeRuns();
startRun("chat-2", null);
endRun("chat-2");
assert.equal(runEvents, 2, "unsubscribed listeners stop receiving events");

// --- message change notifications ------------------------------------------
let messageEvents = 0;
const unsubscribeMessages = subscribeMessages("chat-3", () => {
  messageEvents += 1;
});
publishMessagesChanged("chat-3");
publishMessagesChanged("another-chat"); // no listener: must be a safe no-op
assert.equal(messageEvents, 1);

unsubscribeMessages();
publishMessagesChanged("chat-3");
assert.equal(messageEvents, 1, "unsubscribed message listeners stop firing");

// A throwing listener must not break the other listeners or the publisher.
let goodCalls = 0;
const unsubscribeBad = subscribeMessages("chat-4", () => {
  throw new Error("boom");
});
const unsubscribeGood = subscribeMessages("chat-4", () => {
  goodCalls += 1;
});
publishMessagesChanged("chat-4");
assert.equal(goodCalls, 1, "listener errors are isolated");
unsubscribeBad();
unsubscribeGood();

// --- chats change notifications --------------------------------------------
let chatsEvents = 0;
const unsubscribeChats = subscribeChats(() => {
  chatsEvents += 1;
});
publishChatsChanged();
assert.equal(chatsEvents, 1);
unsubscribeChats();
publishChatsChanged();
assert.equal(chatsEvents, 1, "unsubscribed chats listeners stop firing");

// --- duplicate registration for the same chat is idempotent ----------------
startRun("chat-5", controller);
startRun("chat-5", controller);
assert.deepEqual(listActiveRuns(), ["chat-5"]);
endRun("chat-5");
assert.equal(hasActiveRun("chat-5"), false);

console.log(
  "OK: AI chat run registry tracks runs across panel remounts, notifies re-attached listeners, and isolates listener errors.",
);
