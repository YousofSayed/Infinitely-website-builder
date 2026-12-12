// Small pure helpers shared by the AI engine (no builder imports, so they are easy to test).

export const estimateTokens = (value) => Math.ceil(String(value ?? "").length / 3.5);

export function messageTokens(message) {
  return (
    estimateTokens(
      typeof message?.content === "string"
        ? message.content
        : JSON.stringify(message?.content ?? ""),
    ) + (message?.toolCalls ? estimateTokens(JSON.stringify(message.toolCalls)) : 0)
  );
}

/**
 * Keep an assistant tool-call and all of its tool results together. Providers reject
 * a conversation that contains half of a tool exchange, so compaction must never
 * split this pair.
 */
export function groupMessages(messages) {
  const list = Array.isArray(messages) ? messages : [];
  const used = new Set();
  const resultIndexByCall = new Map();
  list.forEach((message, index) => {
    if (message?.role === "tool" && message.toolCallId != null)
      resultIndexByCall.set(message.toolCallId, index);
  });

  const groups = [];
  for (let index = 0; index < list.length; index++) {
    if (used.has(index)) continue;
    const message = list[index];
    if (
      message?.role === "assistant" &&
      Array.isArray(message.toolCalls) &&
      message.toolCalls.length
    ) {
      const indexes = [index];
      used.add(index);
      for (const call of message.toolCalls) {
        const resultIndex = resultIndexByCall.get(call?.id);
        if (resultIndex != null && !used.has(resultIndex)) {
          indexes.push(resultIndex);
          used.add(resultIndex);
        }
      }
      indexes.sort((a, b) => a - b);
      groups.push(indexes.map((at) => list[at]));
    } else {
      used.add(index);
      groups.push([message]);
    }
  }
  return groups;
}

export const groupTokens = (group) =>
  (group || []).reduce((sum, message) => sum + messageTokens(message), 0);

export function clip(text, max = 12000, note = "\n[... truncated ...]") {
  const value = String(text ?? "");
  return value.length > max ? value.slice(0, max) + note : value;
}


export function sliceLines(text, from = 1, to = Infinity, { maxLines = 400, maxChars = 30000 } = {}) {
  const lines = String(text ?? "").split("\n");
  const total = lines.length;
  const start = Math.max(1, Math.floor(from) || 1);
  let end = Math.min(total, Math.floor(to) || total);
  if (end - start + 1 > maxLines) end = start + maxLines - 1;
  let out = [];
  let chars = 0;
  for (let n = start; n <= end; n++) {
    const line = `${n}: ${lines[n - 1]}`;
    chars += line.length + 1;
    if (chars > maxChars) {
      end = n - 1;
      break;
    }
    out.push(line);
  }
  return { text: out.join("\n"), from: start, to: end, total, hasMore: end < total };
}

// Line diff (LCS). Returns [{type: "same"|"add"|"del", text}] with unchanged runs collapsed.

// Keep the newest tool-safe groups that fit the budget. The first and last user
// messages stay so the task and the current instruction are never lost.
export function trimHistory(messages, budgetTokens) {
  const groups = groupMessages(messages);
  let total = groups.reduce((sum, group) => sum + groupTokens(group), 0);
  if (total <= budgetTokens) return [...messages];

  const firstUser = groups.findIndex((group) => group.some((message) => message.role === "user"));
  let lastUser = -1;
  groups.forEach((group, index) => {
    if (group.some((message) => message.role === "user")) lastUser = index;
  });

  const keep = groups.map(() => true);
  let removedGroups = 0;
  for (let index = 0; index < groups.length && total > budgetTokens; index++) {
    if (index === firstUser || index === lastUser) continue;
    keep[index] = false;
    total -= groupTokens(groups[index]);
    removedGroups++;
  }

  const result = [];
  let inserted = false;
  groups.forEach((group, index) => {
    if (!keep[index]) return;
    if (!inserted && removedGroups && index > firstUser) {
      result.push({
        role: "user",
        content: `[${removedGroups} older step(s) were removed to fit the context window.]`,
      });
      inserted = true;
    }
    result.push(...group);
  });
  if (removedGroups && !inserted) {
    result.splice(result[0]?.role === "user" ? 1 : 0, 0, {
      role: "user",
      content: `[${removedGroups} older step(s) were removed to fit the context window.]`,
    });
  }
  return result;
}
