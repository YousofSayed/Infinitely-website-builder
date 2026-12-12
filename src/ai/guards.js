// Evidence-based guards against hallucination. The toolbox records what the model really saw
// (files listed/read, component ids, ...). verifyAnswer() then checks the model's final answer
// against that record and returns warnings the user sees under the reply.

export function createEvidence() {
  return { seenText: "", paths: new Set(), reads: new Map(), ids: new Set(), steps: 0 };
}

const SEEN_LIMIT = 400000;

export function trackToolResult(evidence, name, args, text, isError = false) {
  evidence.steps++;
  if (isError) return;
  const body = String(text ?? "");
  evidence.seenText = (evidence.seenText + "\n" + body.toLowerCase()).slice(-SEEN_LIMIT);

  if (name === "list_files") {
    try {
      for (const file of JSON.parse(body).files || []) evidence.paths.add(String(file.path));
    } catch {}
  } else if (name === "read_file") {
    const header = body.match(/^File: (.+?) \(lines (\d+)-(\d+) of (\d+)\)/);
    if (header) {
      const [, path, from, to, total] = header;
      evidence.paths.add(path);
      const entry = evidence.reads.get(path) || { ranges: [], total: Number(total), lines: new Set() };
      entry.ranges.push([Number(from), Number(to)]);
      for (const line of body.split("\n").slice(1)) {
        const match = line.match(/^(\d+): (.*)$/);
        if (match) entry.lines.add(match[2].trim());
      }
      evidence.reads.set(path, entry);
    }
  } else if (name === "search_files") {
    try {
      for (const hit of JSON.parse(body).results || []) evidence.paths.add(String(hit).split(":")[0]);
    } catch {}
  }
  for (const match of body.matchAll(/\[([A-Za-z0-9_-]{2,})\]/g)) evidence.ids.add(match[1]);
  for (const match of body.matchAll(/"(?:id|parent_id)":\s*"([^"]+)"/g)) evidence.ids.add(match[1]);
}

const FILE = /(^|[\s`"'(\[])((?:[\w.-]+\/)*[\w.-]+\.(?:css|js|jsx|mjs|html?|json|md|svg|txt|vue|ts|tsx))(?::(\d+))?/g;
const CLAIM = /\b(i\s+(?:have\s+)?(?:read|checked|reviewed|looked\s+(?:at|through)|searched|inspected|scanned)|after\s+(?:reading|checking|reviewing))\b|قرأت|راجعت|فحصت|تحققت/i;
const PROPOSING = /\b(fix|replace|change|should|use|instead|suggest|proposed|update|add|new)\b|استبدل|غير|بدل/i;

export function verifyAnswer(answer, evidence) {
  const text = String(answer ?? "");
  const warnings = [];
  if (!text.trim()) return warnings;

  // 1) Files that were never listed, read or searched.
  const checked = new Set();
  for (const match of text.matchAll(FILE)) {
    const path = match[2];
    const before = text.slice(Math.max(0, match.index - 8), match.index + (match[1] || "").length);
    if (before.includes("://") || /\.(com|net|org|io|dev|co|app)\//i.test(path) || /^(www\.|cdn\.)/i.test(path)) continue;
    if (checked.has(path)) continue;
    checked.add(path);
    const seen = evidence.paths.has(path) || evidence.seenText.includes(path.toLowerCase());
    if (!seen) {
      warnings.push(`The answer mentions "${path}", but that file never appeared in the project files that were listed, read or searched.`);
      continue;
    }
    const line = match[3] ? Number(match[3]) : null;
    if (line) {
      const read = evidence.reads.get(path);
      if (!read) warnings.push(`The answer cites ${path}:${line}, but ${path} was never read.`);
      else if (!read.ranges.some(([a, b]) => line >= a && line <= b)) warnings.push(`The answer cites ${path}:${line}, but only lines ${read.ranges.map(([a, b]) => `${a}-${b}`).join(", ")} were read.`);
    }
  }

  // 2) Quoted code that does not match the file it is attributed to.
  for (const block of text.matchAll(/```[\w-]*\n([\s\S]*?)```/g)) {
    const lines = block[1].split("\n").map((l) => l.trim()).filter((l) => l.length >= 6);
    if (lines.length < 3) continue;
    const window = text.slice(Math.max(0, block.index - 220), block.index);
    if (PROPOSING.test(window)) continue;
    const paths = [...window.matchAll(FILE)].map((m) => m[2]);
    const path = paths[paths.length - 1];
    const read = path && evidence.reads.get(path);
    if (!read || !/line|:\d+|السطر/i.test(window)) continue;
    const found = lines.filter((l) => read.lines.has(l)).length;
    if (found / lines.length < 0.6) warnings.push(`The code shown for ${path} does not match the lines that were read from it.`);
  }

  // 3) Component ids that no tool returned.
  if (evidence.ids.size) {
    const seen = new Set();
    for (const match of text.matchAll(/(?:^|[\s`(])#([a-z][a-z0-9_-]{2,})\b/gi)) {
      const id = match[1];
      if (seen.has(id)) continue;
      seen.add(id);
      if (!evidence.ids.has(id) && !evidence.seenText.includes(id.toLowerCase())) warnings.push(`The answer refers to "#${id}", but no tool returned a component or element with that id.`);
    }
  }

  // 4) "I checked ..." with no tool used at all.
  if (CLAIM.test(text) && evidence.steps === 0) warnings.push("The answer says the project was checked, but no tool was used in this reply.");

  return [...new Set(warnings)].slice(0, 5);
}
