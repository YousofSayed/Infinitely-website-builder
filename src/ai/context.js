import {
  clip,
  estimateTokens,
  groupMessages,
  groupTokens,
  messageTokens,
  trimHistory,
} from "@/ai/text";

export { groupMessages, groupTokens, messageTokens };

// Context engineering for small/free models. The goal is to keep the *decision
// state* of a long task while dropping the bulk (old tool payloads, long files,
// repeated image attachments). Everything here is deterministic and offline.

export const OMITTED = "[older tool output omitted to save context; call the tool again if you need it]";
export const COMPACTED_NOTICE =
  "[Earlier conversation was compacted to fit the context window. The structured checkpoint and working memory below preserve the remaining work; re-read any file whose exact text you need.]";

// Provider wordings vary, but they all mean the same thing: the request no longer fits.
// Keeping detection here means the agent can compact and retry instead of dumping a long raw API error.
export const CONTEXT_OVERFLOW =
  /(?:maximum\s+(?:context\s+)?(?:length|tokens?)|context[_\s-]?length[_\s-]?exceeded|context\s+window\s+(?:is\s+)?full|prompt\s+is\s+too\s+long|input\s+token\s+count|token\s+count\s+exceeds|too\s+many\s+tokens|exceeds\s+the\s+maximum\s+number\s+of\s+tokens|reduce\s+the\s+length\s+of\s+the\s+messages|requested\s+token\s+count|compact(?:ed|ion)?\s+conversation)/i;

export const isContextOverflow = (message) => CONTEXT_OVERFLOW.test(String(message || ""));

const DEFAULTS = {
  tinyWindow: 16000,
  fallbackWindow: 32000,
  outputReserve: 2500,
  systemReserve: 3500,
  toolMessageCap: 2600,
  memoryCap: 3200,
};

function number(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Work out how much room the model really has. A model's advertised context
 * window includes the system prompt, tools, history and the answer.
 */
export function resolveBudget({ model, maxTokens, settings } = {}) {
  const policy = String(settings?.contextPolicy || "auto");
  const output = Math.max(512, number(maxTokens, 4096));
  let windowTokens = number(
    model?.max_input_tokens || model?.context_window || model?.contextWindow,
    0,
  );
  if (!windowTokens) windowTokens = policy === "safe" ? DEFAULTS.tinyWindow : DEFAULTS.fallbackWindow;
  if (policy === "safe") windowTokens = Math.min(windowTokens, DEFAULTS.tinyWindow);
  if (policy === "full") windowTokens = Math.max(windowTokens, 64000);

  const reserve = Math.min(windowTokens - 1024, output + DEFAULTS.systemReserve);
  const total = Math.max(4096, windowTokens - reserve);
  return {
    windowTokens,
    outputReserve: output,
    budget: total,
    historyBudget: Math.floor(total * 0.55),
    toolBudget: Math.floor(total * 0.25),
    tiny: windowTokens <= 16000,
    policy,
  };
}

/** Reduce the usable budget after an overflow so the retry is safely smaller. */
export function shrinkBudget(budget, factor = 0.6) {
  const current = Math.max(1200, Number(budget?.budget) || 4096);
  const target = Math.max(1200, Math.floor(current * factor));
  return {
    ...budget,
    budget: target,
    historyBudget: Math.floor(target * 0.4),
    toolBudget: Math.floor(target * 0.25),
  };
}

const contentOf = (message) =>
  typeof message?.content === "string"
    ? message.content
    : JSON.stringify(message?.content ?? "");

export function conversationTokens(messages, system = "") {
  return estimateTokens(system) + messages.reduce((sum, message) => sum + messageTokens(message), 0);
}

/** Shorten one tool result without breaking the tool-call/result pairing. */
export function compactToolMessage(message, cap = DEFAULTS.toolMessageCap) {
  const text = contentOf(message);
  if (estimateTokens(text) <= cap) return message;
  const half = Math.floor((cap * 3) / 2);
  const head = text.slice(0, half).trimEnd();
  const tail = text.slice(-Math.floor(half / 2)).trimStart();
  return {
    ...message,
    content: `${head}\n\n[... ${estimateTokens(text) - cap} tokens omitted from this tool result ...]\n\n${tail}`,
  };
}

/**
 * Compact oldest-first without splitting a tool call from its results. Tool
 * output is shortened before whole groups are dropped; the task and newest
 * instruction always survive.
 */
export function compactConversation(messages, system = "", budget = 4096) {
  let groups = groupMessages(messages);
  const totalOf = (list = groups) =>
    estimateTokens(system) + list.reduce((sum, group) => sum + groupTokens(group), 0);
  if (totalOf() <= budget)
    return { messages: [...messages], total: totalOf(), dropped: 0 };

  const toolRefs = [];
  groups.forEach((group, groupIndex) =>
    group.forEach((message, messageIndex) => {
      if (message?.role === "tool") toolRefs.push({ groupIndex, messageIndex });
    }),
  );

  for (const { groupIndex, messageIndex } of toolRefs) {
    if (totalOf() <= budget) break;
    const group = groups[groupIndex];
    group[messageIndex] = compactToolMessage(
      group[messageIndex],
      Math.floor(DEFAULTS.toolMessageCap / 2),
    );
  }

  let dropped = 0;
  for (const { groupIndex, messageIndex } of toolRefs) {
    if (totalOf() <= budget) break;
    const group = groups[groupIndex];
    if (contentOf(group[messageIndex]) !== OMITTED) {
      group[messageIndex] = { ...group[messageIndex], content: OMITTED };
      dropped++;
    }
  }

  const firstUser = groups.findIndex((group) => group.some((message) => message.role === "user"));
  let lastUser = -1;
  groups.forEach((group, index) => {
    if (group.some((message) => message.role === "user")) lastUser = index;
  });

  const keep = groups.map(() => true);
  for (let index = 0; index < groups.length && totalOf() > budget; index++) {
    if (index === firstUser || index === lastUser) continue;
    keep[index] = false;
    dropped++;
  }

  groups = groups.filter((_, index) => keep[index]);
  let result = groups.flat();
  let total = totalOf();

  // A single huge user message (for example an attached document) can still be
  // too large. Clip only user text; tool-call groups are already kept intact.
  if (total > budget) {
    const userMessages = result.filter((message) => message?.role === "user");
    const capChars = Math.max(900, Math.floor((budget * 3) / Math.max(1, userMessages.length)));
    result = result.map((message) => {
      if (message?.role !== "user") return message;
      const text = contentOf(message);
      return text.length > capChars ? { ...message, content: clip(text, capChars) } : message;
    });
    total = conversationTokens(result, system);
  }

  return { messages: result, total, dropped };
}

export function createMemory() {
  return { facts: [], tools: [], proposals: [], files: [], checkpoint: "" };
}

function remember(list, value, cap) {
  const item = String(value || "").replace(/\s+/g, " ").trim().slice(0, 240);
  if (!item || list.includes(item)) return;
  list.push(item);
  if (list.length > cap) list.shift();
}

export function recordTool(memory, name, outcome, args) {
  if (!memory || outcome?.isError) return;
  remember(memory.tools, `${name}: ${String(outcome?.content || "").split("\n")[0]}`, 12);
  const path = args?.path || args?.dir;
  if (typeof path === "string") remember(memory.files, path, 20);
}

export function recordProposal(memory, proposal) {
  if (!memory || !proposal) return;
  remember(
    memory.proposals,
    `${proposal.kind}: ${proposal.title} (id ${proposal.id}, ${proposal.status})`,
    12,
  );
}

export function recordFact(memory, fact) {
  if (memory) remember(memory.facts, fact, 16);
}

/** A structured checkpoint that survives compaction, like OpenCode's summary. */
export function recordCheckpoint(memory, { task, text, steps, proposals }) {
  if (!memory) return;
  const done = (steps || [])
    .filter((step) => step.ok)
    .slice(-6)
    .map((step) => `${step.name}: ${step.summary || "ok"}`);
  const pending = (proposals || [])
    .filter((proposal) => proposal.status !== "applied")
    .slice(-4)
    .map((proposal) => `${proposal.kind}: ${proposal.title} (id ${proposal.id}, ${proposal.status})`);
  const sections = [
    `## Objective\n${String(task || "").slice(0, 600) || "Finish the user's request inside Infinitely."}`,
    `## Completed\n${done.length ? done.map((item) => `- ${item}`).join("\n") : "- No tool result recorded yet."}`,
    `## Proposals\n${pending.length ? pending.map((item) => `- ${item}`).join("\n") : "- None prepared yet."}`,
    `## Next Move\n${String(text || "").trim().split("\n").slice(-5).join(" ").slice(0, 500) || "Continue with the remaining checklist items now."}`,
  ];
  memory.checkpoint = sections.join("\n\n").slice(0, 1800);
}

/**
 * Replace the sent conversation with a compacted copy and a structured checkpoint.
 * The full messages stay in memory for this run, but are no longer sent to the model.
 */
export function compactState({
  history = [],
  tail = [],
  system = "",
  budget,
  memory,
  task = "",
  text = "",
  steps = [],
  proposals = [],
}) {
  const beforeMessages = [...history, ...tail];
  const before = conversationTokens(beforeMessages, system);
  const nextBudget = shrinkBudget(budget, 0.58);
  const compacted = compactConversation(beforeMessages, system, nextBudget.budget);
  recordCheckpoint(memory, { task, text, steps, proposals });
  recordFact(
    memory,
    `Context compacted (${before} -> ${compacted.total} estimated tokens). Re-read a file if exact older text is needed.`,
  );
  return {
    history: [],
    tail: compacted.messages,
    budget: nextBudget,
    before,
    after: compacted.total,
    dropped: compacted.dropped,
  };
}

/** A tiny, factual summary of what has happened, injected before each model call. */
export function memoryBlock(memory, maxChars = DEFAULTS.memoryCap) {
  if (!memory) return "";
  const lines = [];
  if (memory.checkpoint) lines.push(`CONTINUATION CHECKPOINT (the task is not done yet):\n${memory.checkpoint}`);
  if (memory.facts.length) lines.push(`Confirmed facts:\n- ${memory.facts.join("\n- ")}`);
  if (memory.files.length) lines.push(`Files inspected: ${memory.files.join(", ")}`);
  if (memory.tools.length) lines.push(`Useful results:\n- ${memory.tools.join("\n- ")}`);
  if (memory.proposals.length) lines.push(`Changes applied in this task:\n- ${memory.proposals.join("\n- ")}`);
  if (!lines.length) return "";
  return `WORKING MEMORY (facts from earlier steps in this task; do not repeat work):\n${lines.join("\n\n")}`.slice(0, maxChars);
}

/**
 * Prepare a compact, tool-safe conversation for a model call. The memory block
 * replaces dropped history so small models do not "forget" what they decided.
 */
export function prepareConversation({
  system,
  history = [],
  tail = [],
  userContent = "",
  followUp = "",
  budget,
  memory,
  task,
}) {
  const base = [
    ...trimHistory(history, budget.historyBudget || Math.floor(budget.budget / 2)),
    ...tail,
  ];
  const block = memoryBlock(memory);
  const alreadyRemembered = base.some(
    (message) =>
      message.role === "user" &&
      typeof message.content === "string" &&
      message.content.startsWith("WORKING MEMORY"),
  );
  const firstUser = base.findIndex((message) => message.role === "user");
  if (block && !alreadyRemembered) {
    const memoryMessage = { role: "user", content: block };
    if (firstUser >= 0) base.splice(firstUser + 1, 0, memoryMessage);
    else base.unshift(memoryMessage);
  }
  if (userContent) base.push({ role: "user", content: userContent });
  if (followUp) base.push({ role: "user", content: followUp });
  const compacted = compactConversation(base, system, budget.budget);
  const taskLine = task ? `CURRENT TASK (finish every part of it): ${task}\n\n` : "";
  const first = compacted.messages.findIndex((message) => message.role === "user");
  if (first >= 0 && taskLine) {
    const content = contentOf(compacted.messages[first]);
    if (!content.startsWith("CURRENT TASK")) {
      compacted.messages[first] = {
        ...compacted.messages[first],
        content: `${taskLine}${content}`,
      };
    }
  }
  return compacted;
}

export function briefToolResult(value, maxChars = 2200) {
  if (typeof value === "string") return clip(value, maxChars);
  return clip(JSON.stringify(value, null, 1), maxChars);
}
