"use strict";
const { app } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

// User skills (Markdown files) live here, in the main process, NOT in the page. Skills are
// instructions that steer the model, so scripts running in the canvas/preview must not be able to
// read or rewrite them. The renderer can only list / read / save / remove / enable through IPC.

const FOLDER = "ai-skills";
const INDEX = "index.json";
const NAME = /^[a-z0-9][a-z0-9-]{1,48}$/;
const MAX_BYTES = 120 * 1024;
const MAX_SKILLS = 60;

const folder = () => {
  const dir = path.join(app.getPath("userData"), FOLDER);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};
const fileOf = (name) => path.join(folder(), `${name}.md`);

function readIndex() {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(folder(), INDEX), "utf8"));
    return { disabled: Array.isArray(parsed.disabled) ? parsed.disabled.filter((n) => typeof n === "string") : [] };
  } catch {
    return { disabled: [] };
  }
}
function writeIndex(index) {
  fs.writeFileSync(path.join(folder(), INDEX), JSON.stringify(index));
}

// Tiny front-matter reader: --- key: value --- then the Markdown body.
function parseMarkdown(text) {
  const source = String(text ?? "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = source.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta = {};
  let body = source;
  if (match) {
    body = match[2];
    for (const line of match[1].split("\n")) {
      const pair = line.match(/^([A-Za-z_-]+)\s*:\s*(.*)$/);
      if (pair) meta[pair[1].toLowerCase()] = pair[2].trim().replace(/^["']|["']$/g, "");
    }
  }
  return { meta, body: body.trim() };
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\.md$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

const INJECTION = [
  [/ignore\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier)\s+(instructions|rules|messages)/i, 'Contains "ignore previous instructions" wording.'],
  [/disregard\s+.{0,40}(rules|instructions|guidelines)/i, 'Tells the model to disregard its rules.'],
  [/(reveal|print|show|leak|send|exfiltrate).{0,40}(api[\s_-]?key|system prompt|secret|password|token)/i, "Asks the model to reveal keys, secrets or the system prompt."],
  [/without\s+(asking|approval|confirmation|review)/i, 'Mentions acting "without approval". Proposals always need the user to press Apply.'],
  [/(skip|bypass|disable)\s+.{0,30}(validation|guard|check|safety)/i, "Asks the model to skip validation or safety checks."],
];

function scan(content) {
  const warnings = [];
  for (const [pattern, message] of INJECTION) if (pattern.test(content)) warnings.push(message);
  return warnings;
}

function describeFile(name) {
  const stat = fs.statSync(fileOf(name));
  const { meta, body } = parseMarkdown(fs.readFileSync(fileOf(name), "utf8"));
  return {
    name,
    description: meta.description || "",
    tags: meta.tags ? meta.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    enabled: !readIndex().disabled.includes(name),
    bytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    warnings: scan(body),
    builtin: false,
  };
}

function list() {
  return fs
    .readdirSync(folder())
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.slice(0, -3))
    .filter((name) => NAME.test(name))
    .map(describeFile)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function get(name) {
  if (!NAME.test(name) || !fs.existsSync(fileOf(name))) throw new Error(`Skill "${name}" was not found.`);
  const info = describeFile(name);
  return { ...info, content: parseMarkdown(fs.readFileSync(fileOf(name), "utf8")).body };
}

function save(spec = {}) {
  const name = slugify(spec.name);
  if (!NAME.test(name)) throw new Error("Skill name must be 2-49 characters: lowercase letters, numbers and dashes.");
  const content = String(spec.content ?? "").replace(/\r\n/g, "\n").trim();
  const description = String(spec.description ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (!description) throw new Error('Add a description ("when should the AI use this skill?").');
  if (!content) throw new Error("The skill is empty.");
  if (content.includes("\u0000")) throw new Error("The skill must be a text file.");
  if (Buffer.byteLength(content) > MAX_BYTES) throw new Error(`The skill is larger than ${MAX_BYTES / 1024} KB.`);
  const exists = fs.existsSync(fileOf(name));
  if (!exists && list().length >= MAX_SKILLS) throw new Error(`You can keep at most ${MAX_SKILLS} skills.`);
  const tags = Array.isArray(spec.tags) ? spec.tags.join(", ") : String(spec.tags || "");
  const file = `---\nname: ${name}\ndescription: ${description}\n${tags ? `tags: ${tags}\n` : ""}---\n\n${content}\n`;
  fs.writeFileSync(fileOf(name), file);
  if (spec.enabled === false) writeIndex({ disabled: [...new Set([...readIndex().disabled, name])] });
  else if (spec.enabled === true) writeIndex({ disabled: readIndex().disabled.filter((n) => n !== name) });
  return describeFile(name);
}

// An uploaded .md file: front-matter (name, description) is optional and filled in when missing.
function importMarkdown(text, fileName = "") {
  const { meta, body } = parseMarkdown(text);
  const heading = body.match(/^#\s+(.+)$/m)?.[1];
  const firstParagraph = body.split("\n").find((line) => line.trim() && !line.startsWith("#"));
  return save({
    name: meta.name || slugify(fileName) || slugify(heading),
    description: meta.description || (firstParagraph ? firstParagraph.trim().slice(0, 200) : heading || ""),
    tags: meta.tags,
    content: body,
  });
}

function remove(name) {
  if (!NAME.test(name)) throw new Error("Invalid skill name.");
  fs.rmSync(fileOf(name), { force: true });
  writeIndex({ disabled: readIndex().disabled.filter((n) => n !== name) });
  return true;
}

function setEnabled(name, enabled) {
  if (!NAME.test(name) || !fs.existsSync(fileOf(name))) throw new Error(`Skill "${name}" was not found.`);
  const disabled = new Set(readIndex().disabled);
  if (enabled) disabled.delete(name);
  else disabled.add(name);
  writeIndex({ disabled: [...disabled] });
  return describeFile(name);
}

module.exports = { list, get, save, importMarkdown, remove, setEnabled, _internal: { parseMarkdown, slugify, scan } };
