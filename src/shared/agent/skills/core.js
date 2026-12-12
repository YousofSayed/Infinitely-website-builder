// Skill registry (pure: no builder or Electron imports, so it can be tested on its own).
//
// A skill is a Markdown document the model can load with the use_skill tool. Three sources:
//   builtin - shipped with the app (src/ai/skills/*.md)
//   code    - registered by your own code with registerSkill()
//   user    - uploaded/written by the user, stored by the desktop app (never reachable from the page)

/** Valid skill name: 2-49 chars, lowercase letters/digits, may contain dashes (not first/last). */
export const NAME = /^[a-z0-9][a-z0-9-]{1,48}$/;
/** Maximum size of one skill's markdown content (120 KB). */
export const MAX_SKILL_CHARS = 120 * 1024;
/** The one skill whose content is injected into every system prompt. */
export const CORE_SKILL = "infinitely-workflow";

/**
 * Parse a skill markdown file into its front-matter metadata and body.
 *
 * Tolerant by design: BOM and CRLF are normalized, front-matter keys are
 * case-insensitive, single/double quotes around values are stripped, unknown
 * keys are ignored, and a file without front-matter parses with an empty
 * `meta` and the full text as `body`.
 *
 * @param {string} text The raw markdown of a skill file.
 * @returns {{meta: Record<string, string>, body: string}} `meta` holds the
 *   lower-cased front-matter fields (typically `name`, `description`,
 *   `always`), `body` the markdown below the front-matter (trimmed).
 *
 * @example
 * const { meta, body } = parseSkillMarkdown(fileText);
 * // meta => { name: "my-skill", description: "..." }, body => "# My Skill\n..."
 */
export function parseSkillMarkdown(text) {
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

/**
 * Create the skill registry used by BOTH agents (in-app AI via
 * `use_skill`, MCP via the `ai.skillsList` / `ai.skillsRead` renderer-bridge
 * ops → `inf_ai_skills_list` / `inf_ai_skill_read`).
 *
 * Three sources, in precedence order `builtin` > `code` > `user`:
 * - `builtin`: shipped app + bundled design skills (always enabled);
 * - `code`: registered at runtime with {@link registerSkill} (session-only);
 * - `user`: persisted through the desktop skills bridge (`remote`), disabled
 *   skills stay listed but refuse to load.
 *
 * Pure module: no builder, DOM or Electron imports, so it can run in tests.
 *
 * @param {object} [options]
 * @param {Array<{name: string, description: string, content: string, always?: boolean, tags?: string[]}>} [options.builtin]
 *   Skills shipped with the app. Their names are reserved against
 *   {@link registerSkill} and {@link saveUserSkill}.
 * @param {{list: () => Promise<any[]>, get: (name: string) => Promise<any>, save: Function, import: Function, remove: Function, setEnabled: Function}|null} [options.remote]
 *   The desktop skills bridge; `null` in plain-browser builds (persistence
 *   APIs throw with an explanatory error).
 * @returns {object} Registry API: `registerSkill`, `unregisterSkill`,
 *   `listSkills`, `getSkill`, `refresh`, `saveUserSkill`, `importSkillFile`,
 *   `removeUserSkill`, `setSkillEnabled`, `indexForPrompt`, `alwaysContent`,
 *   `onChange`.
 */
export function createSkillRegistry({ builtin = [], remote = null } = {}) {
  const builtinMap = new Map(builtin.map((skill) => [skill.name, { ...skill, source: "builtin" }]));
  const codeMap = new Map();
  let userCache = [];
  const listeners = new Set();
  const emit = () => listeners.forEach((listener) => { try { listener(); } catch {} });
  const taken = (name) => builtinMap.has(name) || codeMap.has(name);

  function registerSkill(spec = {}) {
    const name = String(spec.name || "");
    if (!NAME.test(name)) throw new Error("Skill name must be 2-49 characters: lowercase letters, numbers and dashes.");
    if (builtinMap.has(name)) throw new Error(`"${name}" is a built-in skill name.`);
    if (codeMap.has(name)) throw new Error(`"${name}" is already registered - every skill must be defined exactly once.`);
    const description = String(spec.description || "").replace(/\s+/g, " ").trim();
    if (!description || description.length > 300) throw new Error("A skill needs a description of 1-300 characters (when should the AI use it?).");
    if (typeof spec.content !== "string" && typeof spec.load !== "function") throw new Error("Provide content (string) or load() (async function returning a string).");
    if (typeof spec.content === "string" && spec.content.length > MAX_SKILL_CHARS) throw new Error("The skill is too large.");
    codeMap.set(name, { name, description, content: spec.content, load: spec.load, tags: spec.tags || [], always: Boolean(spec.always), source: "code", enabled: true });
    emit();
    return () => unregisterSkill(name);
  }

  function unregisterSkill(name) {
    const removed = codeMap.delete(name);
    if (removed) emit();
    return removed;
  }

  const meta = (skill) => ({ name: skill.name, description: skill.description, source: skill.source, enabled: skill.enabled !== false, always: Boolean(skill.always), tags: skill.tags || [], warnings: skill.warnings || [], bytes: skill.bytes });

  function listSkills({ includeDisabled = false } = {}) {
    const all = [
      ...[...builtinMap.values()].map((skill) => ({ ...skill, enabled: true })),
      ...[...codeMap.values()],
      ...userCache.filter((skill) => !taken(skill.name)).map((skill) => ({ ...skill, source: "user" })),
    ].map(meta);
    return includeDisabled ? all : all.filter((skill) => skill.enabled);
  }

  async function getSkill(name) {
    const key = String(name || "");
    const local = builtinMap.get(key) || codeMap.get(key);
    if (local) {
      const content = typeof local.content === "string" ? local.content : String(await local.load());
      return { ...meta(local), content };
    }
    const user = userCache.find((skill) => skill.name === key);
    if (user && user.enabled === false) throw new Error(`Skill "${key}" is disabled.`);
    if (user && remote) {
      const full = await remote.get(key);
      return { ...meta({ ...full, source: "user" }), content: full.content };
    }
    throw new Error(`Skill "${key}" does not exist. Call list_skills to see the available ones.`);
  }

  async function refresh() {
    if (!remote) return userCache;
    try {
      userCache = await remote.list();
    } catch {
      userCache = [];
    }
    emit();
    return userCache;
  }

  const need = () => {
    if (!remote) throw new Error("Uploading skills is available in the Infinitely Studio desktop app.");
    return remote;
  };

  async function saveUserSkill(spec) {
    if (spec?.name && taken(String(spec.name))) throw new Error(`"${spec.name}" is already used by a built-in or registered skill. Choose another name.`);
    const saved = await need().save(spec);
    await refresh();
    return saved;
  }

  async function importSkillFile(file) {
    if (!file || typeof file.text !== "function") throw new Error("Choose a Markdown (.md) file.");
    if (!/\.(md|markdown|txt)$/i.test(file.name || "")) throw new Error("A skill must be a .md, .markdown or .txt file.");
    if (file.size > MAX_SKILL_CHARS) throw new Error(`The file is larger than ${MAX_SKILL_CHARS / 1024} KB.`);
    const text = await file.text();
    const { meta: front } = parseSkillMarkdown(text);
    if (front.name && taken(front.name)) throw new Error(`"${front.name}" is already used by a built-in or registered skill. Rename it in the file's front-matter.`);
    const saved = await need().import(text, file.name);
    await refresh();
    return saved;
  }

  async function removeUserSkill(name) {
    await need().remove(name);
    await refresh();
    return true;
  }

  async function setSkillEnabled(name, enabled) {
    const updated = await need().setEnabled(name, Boolean(enabled));
    await refresh();
    return updated;
  }

  const indexForPrompt = ({ max = 40 } = {}) =>
    listSkills()
      .filter((skill) => !skill.always)
      .slice(0, max)
      .map((skill) => `- ${skill.name}: ${skill.description.slice(0, 180)}`)
      .join("\n");

  const alwaysContent = () =>
    [...builtinMap.values(), ...codeMap.values()]
      .filter((skill) => skill.always && typeof skill.content === "string")
      .map((skill) => skill.content)
      .join("\n\n");

  return {
    registerSkill,
    unregisterSkill,
    listSkills,
    getSkill,
    refresh,
    saveUserSkill,
    importSkillFile,
    removeUserSkill,
    setSkillEnabled,
    indexForPrompt,
    alwaysContent,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
