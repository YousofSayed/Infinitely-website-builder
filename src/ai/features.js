import { findById, label } from "@/ai/canvas";
import { validateJsonText } from "@/ai/validators";

// Each feature exports:
//   validate(args, ctx)  -> { errors: string[], warnings: string[], data }   (data is what gets stored in the proposal)
//   describe(data)       -> string[]  (human readable lines for the proposal card)
//   apply(data, env)     -> Promise<record>   (record is what undo needs)
//   undo(record, env)    -> Promise<void>
//
// ctx = { projectData, editor, catalogs: { actions, eventNames }, isWordpress, reservedAttributes }
// env = functions that talk to the builder (see src/ai/env.js). Nothing here imports the builder directly.

const clone = (value) => JSON.parse(JSON.stringify(value ?? null));
const isPlain = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const str = (value, max = 200) => String(value ?? "").slice(0, max);

// ---------------------------------------------------------------------------
// Themes
// ---------------------------------------------------------------------------

const VAR_NAME = /^--[A-Za-z0-9_-]{1,80}$/;
const SAFE_VALUE = (value) => typeof value === "string" && value.length <= 300 && !/[{};<>]|javascript:|expression\s*\(/i.test(value);

const makeId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;

// Every lifecycle id is interpolated into builder-owned selectors, so only ids
// that came from builder records or these restricted generators are accepted.
const SAFE_ID = /^[A-Za-z0-9_.:-]{1,200}$/;
const INTERACTION_OPERATIONS = new Set(["create", "update", "delete", "clone", "copy", "instance", "unlink_instance"]);
const MOTION_OPERATIONS = new Set(["create", "update", "delete", "clone", "instance", "unlink_instance"]);

function operationOf(args, allowed) {
  const value = String(args.operation ?? "create").trim().toLowerCase();
  return allowed.has(value) ? value : null;
}

function requireId(args, key, errors, label = key) {
  const value = String(args[key] ?? "").trim();
  if (!value) errors.push(`${label} is required.`);
  else if (!SAFE_ID.test(value)) errors.push(`${label} contains unsupported characters; use an id from inf_builder_feature_get.`);
  return value;
}

function parseArrayArg(value, label, errors) {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  errors.push(`${label} must be an array or a JSON array string.`);
  return [];
}

function componentsByRecordId(editor, constants, mainId, kind) {
  const mainAttr = kind === "motion" ? constants.mainMotionId : constants.mainInteractionId;
  const ownAttr = kind === "motion" ? constants.motionId : constants.interactionId;
  const selector = `[${ownAttr}="${mainId}"], [${mainAttr}="${mainId}"]`;
  const found = editor?.getWrapper?.()?.find?.(selector);
  return Array.isArray(found) ? found : [];
}

function buildCatalogActions(raw, ctx, errors, warnings) {
  const { actions } = ctx.catalogs;
  const list = parseArrayArg(raw, "actions", errors);
  if (!list.length && !errors.length) errors.push("actions must be a non-empty array.");
  const built = [];
  list.forEach((item, index) => {
    const entry = actions.find((action) => action.label.toLowerCase() === String(item?.label || "").toLowerCase());
    if (!entry) {
      errors.push(`Action ${index + 1}: "${item?.label}" is not in the catalog. Call the interaction catalog and use an exact label.`);
      return;
    }
    const action = clone(entry);
    const given = isPlain(item.params) ? item.params : {};
    for (const key of Object.keys(given)) {
      if (!(key in action.params)) errors.push(`Action "${entry.label}": unknown parameter "${key}". Valid: ${Object.keys(action.params).join(", ") || "(none)"}.`);
    }
    for (const [key, spec] of Object.entries(action.params)) {
      const value = given[key];
      if (isPlain(spec)) {
        if (value != null) {
          if (Array.isArray(spec.keywords) && spec.keywords.length && spec.type === "select" && !spec.keywords.includes(String(value))) {
            errors.push(`Action "${entry.label}": ${key} must be one of ${spec.keywords.slice(0, 15).join(", ")}.`);
          }
          action.params[key] = { ...spec, value: String(value) };
        }
      } else if (value != null) action.params[key] = String(value);
      else warnings.push(`Action "${entry.label}": parameter "${key}" was left empty.`);
    }
    if (entry.access) warnings.push(`Action "${entry.label}" uses values from your project (${Object.keys(entry.access).join(", ")}); check it in the Interactions panel.`);
    built.push(action);
  });
  return built;
}

function emptyCategory(name) {
  return { id: makeId("theme_category"), name, vars: {} };
}
function emptyMode(isDefault = false) {
  return { id: makeId("mode"), is_default: isDefault, categories: [] };
}
function emptyTheme(name, description = "") {
  return { id: makeId("theme"), name, description, is_default: false, modes: {}, root_categories: [] };
}

function normalizeThemes(themes = {}) {
  const t = clone(themes) || {};
  t.config = Array.isArray(t.config) ? t.config : [];
  t.root = t.root || emptyTheme("Root");
  t.root.modes = t.root.modes || {};
  t.root.root_categories = t.root.root_categories || [];
  t.config.forEach((theme) => {
    theme.modes = theme.modes || {};
    theme.root_categories = theme.root_categories || [];
  });
  t.default_theme = t.default_theme || "";
  t.default_mode = t.default_mode || "";
  t.path = t.path || "";
  t.wp_media_config = t.wp_media_config || {};
  return t;
}

function themeByScope(themes, scope) {
  if (String(scope).toLowerCase() === "root") return themes.root;
  return themes.config.find((theme) => theme.name === scope || theme.id === scope) || null;
}

function categoriesOf(theme, mode, create) {
  if (!mode) return theme.root_categories;
  if (!theme.modes[mode]) {
    if (!create) return null;
    theme.modes[mode] = emptyMode(Object.keys(theme.modes).length === 0);
  }
  return theme.modes[mode].categories;
}

export function applyThemeOps(themesIn, ops) {
  const themes = normalizeThemes(themesIn);
  const addedNames = [];
  for (const op of ops) {
    if (op.op === "add_theme") {
      const name = String(op.name || "").trim();
      // Never create a second theme for the same name: an earlier apply may
      // already have created it (or the same proposal was applied twice).
      const existing = themes.config.find(
        (theme) => String(theme.name || "").trim().toLowerCase() === name.toLowerCase(),
      );
      if (existing) {
        addedNames.push(existing.name);
        continue;
      }
      const theme = emptyTheme(name, op.description || "");
      (op.modes || []).forEach((mode, index) => (theme.modes[mode] = emptyMode(index === 0)));
      themes.config.push(theme);
      addedNames.push(theme.name);
    } else if (op.op === "set_variables") {
      const theme = themeByScope(themes, op.scope);
      const categories = categoriesOf(theme, op.mode, true);
      let category = categories.find((item) => item.name === op.category);
      if (!category) {
        category = emptyCategory(op.category);
        categories.push(category);
      }
      Object.entries(op.variables).forEach(([name, value]) => (category.vars[name] = String(value)));
    } else if (op.op === "remove_variables") {
      const theme = themeByScope(themes, op.scope);
      const category = categoriesOf(theme, op.mode, false)?.find((item) => item.name === op.category);
      (op.names || []).forEach((name) => category && delete category.vars[name]);
    } else if (op.op === "set_defaults") {
      if (op.default_theme != null) themes.default_theme = op.default_theme;
      if (op.default_mode != null) themes.default_mode = op.default_mode;
      // Mirror ThemesBuilder's "set as default": the default theme is the one
      // whose variables are emitted as :root in css/infinitely-themes.css.
      // Without is_default the variables would only exist under
      // [data-theme="<slug>"] and never reach :root.
      for (const theme of themes.config) {
        const isDefaultTheme = theme.name === themes.default_theme;
        theme.is_default = isDefaultTheme;
        if (!isDefaultTheme) continue;
        const modeNames = Object.keys(theme.modes || {});
        if (!modeNames.length) continue;
        const defaultMode = modeNames.includes(themes.default_mode)
          ? themes.default_mode
          : modeNames[0];
        for (const modeName of modeNames) {
          theme.modes[modeName].is_default = modeName === defaultMode;
        }
        themes.default_mode = defaultMode;
      }
    }
  }
  // A theme created in the same apply that only received variables on "root"
  // used to stay an empty shell while Root held the colors (Root + empty theme
  // in the Themes panel). The intended default theme must carry the tokens, so
  // mirror Root into it when it has no variables of its own.
  const defaultThemeName = ops.find((op) => op.op === "set_defaults")?.default_theme;
  const countVars = (theme) =>
    (theme.root_categories || []).reduce((total, category) => total + Object.keys(category.vars || {}).length, 0) +
    Object.values(theme.modes || {}).reduce(
      (total, mode) =>
        total +
        (mode.categories || []).reduce(
          (inner, category) => inner + Object.keys(category.vars || {}).length,
          0,
        ),
      0,
    );
  for (const name of addedNames) {
    if (defaultThemeName && name !== defaultThemeName) continue;
    const theme = themes.config.find((item) => item.name === name);
    if (!theme || countVars(theme) > 0) continue;
    if (themes.root?.root_categories?.length) {
      theme.root_categories = clone(themes.root.root_categories);
    }
  }
  return themes;
}

export const themeFeature = {
  summarize(projectData) {
    const themes = normalizeThemes(projectData?.themes);
    const brief = (theme) => ({
      name: theme.name,
      modes: Object.keys(theme.modes),
      root_categories: theme.root_categories.map((c) => ({ name: c.name, variables: Object.keys(c.vars).length })),
      mode_categories: Object.fromEntries(Object.entries(theme.modes).map(([mode, value]) => [mode, value.categories.map((c) => c.name)])),
    });
    return { default_theme: themes.default_theme, default_mode: themes.default_mode, root: brief(themes.root), themes: themes.config.map(brief) };
  },
  detail(projectData, name) {
    const themes = normalizeThemes(projectData?.themes);
    const theme = themeByScope(themes, name);
    return theme ? clone(theme) : null;
  },
  validate(args, ctx) {
    const errors = [];
    const warnings = [];
    const ops = Array.isArray(args.operations) ? args.operations : [];
    if (!ops.length) return { errors: ["operations must be a non-empty array."], warnings, data: null };
    if (ops.length > 40) errors.push("Too many operations (max 40).");
    const themes = normalizeThemes(ctx.projectData?.themes);
    const added = new Set();
    const exists = (scope) => String(scope).toLowerCase() === "root" || themes.config.some((t) => t.name === scope || t.id === scope) || added.has(scope);
    ops.forEach((op, i) => {
      const fail = (message) => errors.push(`Operation ${i + 1} (${op?.op}): ${message}`);
      if (op.op === "add_theme") {
        if (!op.name || typeof op.name !== "string") return fail('"name" is required.');
        if (exists(op.name)) return fail(`theme "${op.name}" already exists.`);
        added.add(op.name);
      } else if (op.op === "set_variables" || op.op === "remove_variables") {
        if (!exists(op.scope)) return fail(`scope "${op.scope}" does not exist. Use "root" or an existing/added theme name (see get_feature_data themes).`);
        if (!op.category || typeof op.category !== "string") return fail('"category" is required (e.g. "Colors").');
        const theme = themeByScope(themes, op.scope);
        if (op.mode && theme && !theme.modes[op.mode] && op.op === "remove_variables") return fail(`mode "${op.mode}" does not exist in theme "${op.scope}".`);
        if (op.op === "set_variables") {
          if (!isPlain(op.variables) || !Object.keys(op.variables).length) return fail('"variables" must be an object like {"--color-primary":"#0ea5e9"}.');
          for (const [name, value] of Object.entries(op.variables)) {
            if (!VAR_NAME.test(name)) fail(`variable name "${name}" must look like --my-variable.`);
            else if (!SAFE_VALUE(value)) fail(`value for ${name} is not a safe CSS value.`);
          }
          if (theme && op.mode && !theme.modes[op.mode]) warnings.push(`Operation ${i + 1}: creates new mode "${op.mode}".`);
          if (theme && !(categoriesOf(theme, op.mode, false) || []).some((c) => c.name === op.category)) warnings.push(`Operation ${i + 1}: creates new category "${op.category}".`);
        } else if (!Array.isArray(op.names) || !op.names.length) fail('"names" must list the variables to remove.');
      } else if (op.op === "set_defaults") {
        if (op.default_theme == null && op.default_mode == null) fail("provide default_theme and/or default_mode.");
        if (op.default_theme && !themes.config.some((t) => t.name === op.default_theme) && !added.has(op.default_theme)) fail(`default_theme "${op.default_theme}" does not exist.`);
      } else fail("unknown op. Use add_theme, set_variables, remove_variables or set_defaults.");
    });
    // A theme without variables is an empty shell: its CSS would define no
    // :root variables, so pages could not reference var(--...). Force every
    // created theme to carry its own variables and to become the default
    // (is_default) so the variables are emitted as :root in
    // css/infinitely-themes.css. Variables written to "root" do NOT count:
    // that leaves the new theme empty while Root holds the colors.
    for (const op of ops) {
      if (op.op !== "add_theme") continue;
      const variablesOp = ops.find(
        (candidate) =>
          candidate.op === "set_variables" &&
          String(candidate.scope || "").trim() === String(op.name || "").trim(),
      );
      if (!variablesOp) {
        errors.push(
          `Theme "${op.name}" was created without variables. Add a set_variables operation in the same apply with scope:"${op.name}" (not "root"), category:"Colors", variables:{"--color-primary":"#...", ...} so the theme itself carries real :root CSS variables.`,
        );
      } else {
        const names = Object.keys(variablesOp.variables || {});
        if (!names.some((name) => name.startsWith("--"))) {
          errors.push(`Theme "${op.name}" variables must use --names (e.g. --color-primary).`);
        }
      }
      const defaultsOp = ops.find((candidate) => candidate.op === "set_defaults");
      if (!defaultsOp) {
        errors.push(
          `Theme "${op.name}" is not set as the default. Add a set_defaults operation (default_theme:"${op.name}") so its variables are emitted as :root.`,
        );
      } else if (defaultsOp.default_theme !== op.name) {
        warnings.push(`Operation set_defaults points at "${defaultsOp.default_theme}", not the newly created theme "${op.name}".`);
      }
    }
    return { errors, warnings, data: errors.length ? null : { ops: clone(ops) } };
  },
  describe(data) {
    return data.ops.map((op) => {
      if (op.op === "add_theme") return `Add theme "${op.name}"${op.modes?.length ? ` with modes ${op.modes.join(", ")}` : ""}`;
      if (op.op === "set_variables") return `${op.scope}${op.mode ? ` / ${op.mode}` : ""} / ${op.category}: set ${Object.entries(op.variables).map(([k, v]) => `${k}: ${v}`).join(", ")}`;
      if (op.op === "remove_variables") return `${op.scope}${op.mode ? ` / ${op.mode}` : ""} / ${op.category}: remove ${op.names.join(", ")}`;
      return `Set defaults: theme=${op.default_theme ?? "(same)"} mode=${op.default_mode ?? "(same)"}`;
    });
  },
  async apply(data, env) {
    const projectData = await env.getProjectData();
    const previous = clone(projectData.themes);
    const next = applyThemeOps(projectData.themes, data.ops);
    await saveThemes(env, projectData, next);
    return { previousThemes: previous };
  },
  async undo(record, env) {
    const projectData = await env.getProjectData();
    await saveThemes(env, projectData, normalizeThemes(record.previousThemes));
  },
};

/**
 * Persist themes exactly like ThemesBuilder's save.
 *
 * Normal projects: write project data (Dexie `themes`, with the generated CSS
 * path) and the generated `css/infinitely-themes.css` into OPFS.
 * WordPress projects: upload the generated CSS to the media library, store its
 * `wp_media_config` in project data, and merge the whole project payload into
 * the `inf_config` option (the live site renders from inf_config).
 *
 * Failures are never swallowed: `doInNormalAsync` reports errors without
 * rethrowing, so the normal branch verifies its completion flag and throws
 * here - an agent apply must never report "applied" with nothing persisted.
 *
 * @param {object} env The AI builder bridge (see src/ai/env.js).
 * @param {object} projectData Fresh project data; `themes` is replaced in place.
 * @param {object} nextThemes The normalized themes object to persist.
 * @returns {Promise<void>} Resolves when both stores are updated.
 * @throws {Error} When there is no active project id, or any persistence step
 *   fails (Dexie write, OPFS write, media upload, or inf_config update).
 */
async function saveThemes(env, projectData, nextThemes) {
  const projectId = env.projectId;
  if (!projectId) throw new Error("No active project id: cannot save the theme.");
  projectData.themes = nextThemes;
  const css = env.buildThemesCss(nextThemes);
  const fileName = "infinitely-themes.css";
  const file = new File([css], fileName, { type: "text/css" });
  let savedLocally = false;
  await env.doInNormalAsync(async () => {
    const path = `css/${fileName}`;
    await env.db.projects.update(projectId, { themes: { ...nextThemes, path } });
    await env.callWorkerCommand(env.infinitelyWorker, "writeFilesToOPFS", { files: [{ content: file, path: env.defineRoot(path) }] });
    savedLocally = true;
  });
  if (!env.isWordpress() && !savedLocally) {
    throw new Error("Saving the theme in project data failed (nothing was persisted). Check the console and retry.");
  }
  await env.doInWordpressAsync(async () => {
    const uploaded = await env.wp_upload_multiple_files({ projectId, files: [file] });
    const response = Object.values(uploaded?.files || {})?.[0];
    if (!(uploaded?.success && isPlain(response))) throw new Error("Failed to upload the themes CSS to WordPress.");
    await env.db.projects.update(projectId, { themes: { ...nextThemes, wp_media_config: response } });
    const res = await env.wp_update_option({ projectId, optionName: "inf_config", value: projectData, merge: true });
    if (!res?.success) throw new Error("Failed to update the WordPress themes config.");
  });
}

// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------

const FONT_KEY = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,119}$/;
const SAFE_FONT_URL = /^https:\/\//i;
const CREDENTIAL_URL_PARAM = /[?&](?:key|token|auth|access[-_]?token|api[-_]?key|nonce|signature)=/i;

function safeFontUrl(url, errors, label) {
  const value = String(url ?? "").trim();
  if (!SAFE_FONT_URL.test(value)) errors.push(`${label}: font URL must use https.`);
  if (CREDENTIAL_URL_PARAM.test(value)) errors.push(`${label}: font URL must not contain credentials or signed query parameters.`);
  return value;
}

function googleFontItem(catalog, family) {
  const items = Array.isArray(catalog?.items) ? catalog.items : [];
  const wanted = String(family ?? "").trim().toLowerCase();
  return items.find((item) => String(item?.family ?? "").trim().toLowerCase() === wanted) || null;
}

function googleVariantName(value) {
  const raw = String(value ?? "").trim();
  if (raw === "regular") return "400";
  if (raw === "italic") return "400italic";
  return raw;
}

function fontDescriptor(font, key) {
  return {
    key,
    name: String(font?.name ?? key),
    family: String(font?.family ?? font?.name ?? key),
    isCDN: Boolean(font?.isCDN),
    weight: font?.weight == null ? null : String(font.weight),
    style: font?.style == null ? null : String(font.style),
    source: font?.isCDN
      ? (font?.url || font?.source_url || font?.fileUrl ? "url" : "missing-url")
      : (font?.path ? "path" : "missing-path"),
  };
}

export const fontFeature = {
  list(projectData) {
    return Object.entries(projectData?.fonts || {})
      .filter(([, font]) => Boolean(font))
      .map(([key, font]) => fontDescriptor(font, key));
  },
  detail(projectData, name) {
    const key = String(name ?? "");
    const font = projectData?.fonts?.[key] || Object.values(projectData?.fonts || {}).find((item) => item?.name === key);
    if (!font) return null;
    const actualKey = projectData?.fonts?.[key] ? key : String(font.name ?? key);
    return fontDescriptor(font, actualKey);
  },
  validate(args, ctx) {
    const errors = [];
    const warnings = [];
    const operations = Array.isArray(args.operations) ? args.operations : [];
    if (!operations.length) return { errors: ["operations must be a non-empty array."], warnings, data: null };
    if (operations.length > 40) errors.push("Too many operations (max 40).");
    const next = { ...((ctx.projectData?.fonts || {})) };
    const normalized = [];

    operations.forEach((op, index) => {
      const label = `Operation ${index + 1}`;
      if (op?.op === "add_google_font") {
        const family = str(op.family, 120).trim();
        if (!family) return errors.push(`${label}: "family" is required.`);
        const item = googleFontItem(ctx.catalogs?.googleFonts, family);
        if (!item) {
          return errors.push(
            `${label}: Google font "${family}" is not in the builder font catalog. Use inf_builder_feature_get(feature:"font", query:"part of family") to find exact families/variants, or add an exact CDN URL with add_font_url.`,
          );
        }
        const variants = Array.isArray(op.variants) && op.variants.length ? op.variants : ["400"];
        if (variants.length > 12) errors.push(`${label}: choose at most 12 variants.`);
        if (op.isCDN === false) {
          return errors.push(`${label}: MCP font installs use catalog CDN URLs. Use the in-app Upload Fonts installer for local font files.`);
        }
        const descriptors = [];
        variants.slice(0, 12).forEach((variant) => {
          const variantName = googleVariantName(variant);
          const url = item.files?.[variantName];
          if (!url) return errors.push(`${label}: variant "${variant}" is not available for "${item.family}". Available: ${Object.keys(item.files || {}).slice(0, 20).join(", ")}.`);
          const keyName = `${String(item.family).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${variantName}`.replace(/^-+|-+$/g, "");
          if (!FONT_KEY.test(keyName)) return errors.push(`${label}: generated font key "${keyName}" is invalid.`);
          if (next[keyName]) return errors.push(`${label}: font "${keyName}" is already installed. Remove it before reinstalling.`);
          next[keyName] = true;
          descriptors.push({
            name: keyName,
            family: item.family,
            url,
            isCDN: true,
            weight: variantName.replace(/italic$/, "") || "400",
            style: /italic$/i.test(variantName) ? "italic" : "normal",
          });
        });
        normalized.push({ op: "add_fonts", fonts: descriptors });
      } else if (op?.op === "add_font_url") {
        const name = str(op.name, 120).trim();
        if (!FONT_KEY.test(name)) errors.push(`${label}: "name" must start with a letter or number and use only letters, numbers, spaces, dots, dashes, and underscores.`);
        const family = str(op.family || op.name, 120).trim();
        if (!family) errors.push(`${label}: "family" is required.`);
        const url = safeFontUrl(op.url, errors, label);
        if (next[name]) errors.push(`${label}: font "${name}" is already installed. Remove it before reinstalling.`);
        next[name] = true;
        normalized.push({
          op: "add_fonts",
          fonts: [{
            name,
            family,
            url,
            isCDN: true,
            weight: op.weight == null ? null : str(op.weight, 40),
            style: op.style == null ? null : str(op.style, 40),
          }],
        });
      } else if (op?.op === "remove_fonts") {
        const names = Array.isArray(op.names) ? op.names.map((item) => str(item, 120)) : [];
        if (!names.length) errors.push(`${label}: "names" must list at least one installed font key.`);
        for (const name of names) {
          if (!next[name]) errors.push(`${label}: font "${name}" is not installed.`);
          else delete next[name];
        }
        normalized.push({ op: "remove_fonts", names });
      } else {
        errors.push(`${label}: unknown op. Use add_google_font, add_font_url, or remove_fonts.`);
      }
    });
    if (!ctx.catalogs?.googleFonts?.items?.length && operations.some((op) => op?.op === "add_google_font")) {
      warnings.push("The builder Google Fonts catalog is unavailable; add_font_url with an exact https URL may work instead.");
    }
    return { errors, warnings, data: errors.length ? null : { ops: normalized } };
  },
  describe(data) {
    return data.ops.flatMap((op) => {
      if (op.op === "add_fonts") {
        return op.fonts.map((font) => `Install font ${font.family}${font.weight ? ` ${font.weight}` : ""}${font.style ? ` ${font.style}` : ""} as ${font.name}`);
      }
      return [`Remove fonts: ${op.names.join(", ")}`];
    });
  },
  async apply(data, env) {
    const projectData = await env.getProjectData();
    const previous = clone(projectData.fonts || {});
    const fonts = { ...((projectData.fonts || {})) };
    for (const op of data.ops) {
      if (op.op === "add_fonts") {
        for (const font of op.fonts) fonts[font.name] = { ...font };
      } else if (op.op === "remove_fonts") {
        for (const name of op.names) delete fonts[name];
      }
    }
    await saveFonts(env, projectData, fonts);
    return { previousFonts: previous };
  },
  async undo(record, env) {
    const projectData = await env.getProjectData();
    await saveFonts(env, projectData, normalizeFontMap(record.previousFonts));
  },
};

function normalizeFontMap(fonts) {
  return fonts && typeof fonts === "object" && !Array.isArray(fonts) ? fonts : {};
}

async function saveFonts(env, projectData, nextFonts) {
  const projectId = env.projectId;
  if (!projectId) throw new Error("No active project is available for font changes.");
  const patch = { fonts: normalizeFontMap(nextFonts) };
  await env.db.projects.update(projectId, patch);
  const nextProjectData = { ...projectData, ...patch };

  // css/fonts.css is a generated artifact. The builder helper is the only
  // writer; MCP agents must never author this file by hand.
  await env.doInNormalAsync(async () => {
    const css = env.buildFontsCss(nextProjectData, "");
    await env.opfs.writeFiles([
      { path: env.defineRoot("css/fonts.css"), content: css },
    ]);
  });

  await env.doInWordpressAsync(async () => {
    const { projectSetting } = env.getProjectSettings();
    const result = await env.wp_update_main_global_files({
      data: {
        id: projectId,
        projectSetting,
        projectData: nextProjectData,
        update_project_config: true,
      },
    });
    if (!result?.success) throw new Error("Failed to publish generated font CSS and WordPress config.");
  });
}

// ---------------------------------------------------------------------------
// WordPress queries
// ---------------------------------------------------------------------------

export const NUMERIC_ARGS = ["posts_per_page", "posts_per_archive_page", "paged", "page", "offset", "author", "cat", "tag_id", "p", "page_id", "post_parent", "year", "monthnum", "day", "hour", "minute", "second", "comment_count"];
export const BOOLEAN_ARGS = ["nopaging", "ignore_sticky_posts", "no_found_rows", "cache_results", "exact", "sentence", "suppress_filters"];
const KEY = /^[a-z_][a-z0-9_]{0,60}$/;

export const queryFeature = {
  list(projectData) {
    return Object.values(projectData?.queries || {}).map((q) => ({ id: q.inf_query_id, name: q.inf_query_name, args: Object.keys(q).filter((k) => !k.startsWith("inf_")) }));
  },
  detail(projectData, idOrName) {
    return Object.values(projectData?.queries || {}).find((q) => q.inf_query_id === idOrName || q.inf_query_name === idOrName) || null;
  },
  validate(args, ctx) {
    const errors = [];
    const warnings = [];
    if (!ctx.isWordpress) return { errors: ["WordPress queries only exist in WordPress projects."], warnings, data: null };
    const name = str(args.name, 80).trim();
    if (!name) errors.push('"name" is required.');
    const parsed = validateJsonText(args.args_json, "args_json");
    if (parsed.error) return { errors: [...errors, parsed.error], warnings, data: null };
    if (!isPlain(parsed.value) || !Object.keys(parsed.value).length) errors.push("args_json must be a non-empty JSON object of WP_Query arguments.");
    else {
      for (const [key, value] of Object.entries(parsed.value)) {
        if (!KEY.test(key)) errors.push(`"${key}" is not a valid WP_Query argument name.`);
        if (key.startsWith("inf_")) errors.push(`"${key}" is reserved.`);
        if (NUMERIC_ARGS.includes(key) && typeof value !== "number") errors.push(`${key} must be a number.`);
        if (BOOLEAN_ARGS.includes(key) && typeof value !== "boolean") errors.push(`${key} must be true or false.`);
        if (key === "order" && !["ASC", "DESC"].includes(value)) errors.push('order must be "ASC" or "DESC".');
      }
      if (parsed.value.posts_per_page === -1) warnings.push("posts_per_page -1 loads every post (can be slow).");
    }
    let id = args.query_id ? String(args.query_id) : "";
    const existing = id ? ctx.projectData?.queries?.[id] : null;
    if (id && !existing) errors.push(`query_id "${id}" does not exist. Omit it to create a new query.`);
    if (!id) id = makeId("q");
    return { errors, warnings, data: errors.length ? null : { id, name, args: parsed.value, isUpdate: Boolean(existing) } };
  },
  describe: (data) => [`${data.isUpdate ? "Update" : "Create"} query "${data.name}"`, JSON.stringify(data.args)],
  async apply(data, env) {
    const projectData = await env.getProjectData();
    const previous = clone(projectData.queries?.[data.id] ?? null);
    const queries = { ...(projectData.queries || {}), [data.id]: { ...data.args, inf_query_name: data.name, inf_query_id: data.id } };
    await persistWpConfig(env, projectData, { queries });
    return { id: data.id, previous };
  },
  async undo(record, env) {
    const projectData = await env.getProjectData();
    const queries = { ...(projectData.queries || {}) };
    if (record.previous) queries[record.id] = record.previous;
    else delete queries[record.id];
    await persistWpConfig(env, projectData, { queries }, true);
  },
};

async function persistWpConfig(env, projectData, patch) {
  const projectId = env.projectId;
  await env.db.projects.update(projectId, patch);
  const res = await env.wp_update_option({ projectId, optionName: "inf_config", value: { ...projectData, ...patch }, merge: true });
  if (!res?.success) throw new Error("Failed to save to WordPress (inf_config).");
}

// ---------------------------------------------------------------------------
// WordPress conditions
// ---------------------------------------------------------------------------

export const CONDITION_OPERATORS = ["equals", "not_equals", "includes", "not_includes", "greater", "less", "greater_equals", "less_equals", "contains", "not_contains", "starts_with", "ends_with", "is_empty", "is_not_empty"];

export const conditionFeature = {
  list(projectData) {
    return Object.values(projectData?.conditions || {}).map((c) => ({ id: c.inf_condition_id, name: c.inf_condition_name, rules: (c.conditions || []).length }));
  },
  detail(projectData, idOrName) {
    return Object.values(projectData?.conditions || {}).find((c) => c.inf_condition_id === idOrName || c.inf_condition_name === idOrName) || null;
  },
  validate(args, ctx) {
    const errors = [];
    const warnings = [];
    if (!ctx.isWordpress) return { errors: ["Conditions only exist in WordPress projects."], warnings, data: null };
    const name = str(args.name, 80).trim();
    if (!name) errors.push('"name" is required.');
    const items = Array.isArray(args.conditions) ? args.conditions : [];
    if (!items.length) errors.push("conditions must be a non-empty array.");
    items.forEach((item, i) => {
      const expectRule = i % 2 === 0;
      if (expectRule) {
        if (!isPlain(item) || typeof item.var !== "string" || !item.var.trim()) errors.push(`Item ${i + 1} must be a rule {var, operator, value}.`);
        else if (!CONDITION_OPERATORS.includes(item.operator)) errors.push(`Item ${i + 1}: operator "${item.operator}" is invalid. Use one of: ${CONDITION_OPERATORS.join(", ")}.`);
      } else if (!["and", "or"].includes(item)) errors.push(`Item ${i + 1} must be the string "and" or "or" between rules.`);
    });
    if (items.length && items.length % 2 === 0) errors.push('The list must end with a rule (rules are separated by "and"/"or").');
    let id = args.condition_id ? String(args.condition_id) : "";
    const existing = id ? ctx.projectData?.conditions?.[id] : null;
    if (id && !existing) errors.push(`condition_id "${id}" does not exist. Omit it to create a new condition.`);
    if (!id) id = makeId("c");
    const normalized = items.map((item) => (isPlain(item) ? { var: str(item.var, 200), operator: item.operator, value: str(item.value ?? "", 300) } : item));
    return { errors, warnings, data: errors.length ? null : { id, name, conditions: normalized, isUpdate: Boolean(existing) } };
  },
  describe: (data) => [`${data.isUpdate ? "Update" : "Create"} condition "${data.name}"`, ...data.conditions.map((c) => (typeof c === "string" ? c.toUpperCase() : `${c.var} ${c.operator} ${c.value}`))],
  async apply(data, env) {
    const projectData = await env.getProjectData();
    const previous = clone(projectData.conditions?.[data.id] ?? null);
    const conditions = { ...(projectData.conditions || {}), [data.id]: { inf_condition_id: data.id, inf_condition_name: data.name, conditions: data.conditions } };
    await persistWpConfig(env, projectData, { conditions });
    return { id: data.id, previous };
  },
  async undo(record, env) {
    const projectData = await env.getProjectData();
    const conditions = { ...(projectData.conditions || {}) };
    if (record.previous) conditions[record.id] = record.previous;
    else delete conditions[record.id];
    await persistWpConfig(env, projectData, { conditions });
  },
};

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

const VIEW_EVENTS = ["enterview", "leaveview", "view"];
const MOUNT_EVENTS = ["mount", "unmount"];

export function catalogSummary(actions) {
  return actions.map((action) => ({
    label: action.label,
    params: Object.fromEntries(
      Object.entries(action.params || {}).map(([key, value]) => [key, isPlain(value) ? { type: value.type || "text", options: Array.isArray(value.keywords) && value.keywords.length ? value.keywords.slice(0, 20) : undefined } : "text"]),
    ),
    hint: action.placeholder || undefined,
    needs_lookup: action.access ? Object.keys(action.access) : undefined,
  }));
}

export const interactionFeature = {
  list(projectData) {
    return Object.entries(projectData?.interactions || {}).map(([mainId, list]) => ({
      main_id: mainId,
      interactions: (list || []).map((item) => ({ id: item.id || null, name: item.name || null, event: item.event, actions: (item.actions || []).map((action) => action.label) })),
      events: (list || []).map((item) => item.event),
    }));
  },
  detail(projectData, id) {
    const record = projectData?.interactions?.[id];
    return record ? { main_id: id, interactions: record } : null;
  },
  validate(args, ctx) {
    const errors = [];
    const warnings = [];
    const operation = operationOf(args, INTERACTION_OPERATIONS);
    if (!operation) errors.push(`operation must be one of ${[...INTERACTION_OPERATIONS].join(", ")}.`);
    const { eventNames } = ctx.catalogs;
    const event = operation === "update" || operation === "create" || operation === "delete" ? String(args.event || "").trim() : "";
    const needsWriteActions = operation === "create" || operation === "update";
    const needsTarget = ["create", "clone", "copy", "instance", "unlink_instance"].includes(operation);
    const target = needsTarget ? findById(ctx.editor, args.target_id) : null;

    if (needsTarget) {
      if (!target) errors.push(`target_id "${args.target_id ?? ""}" was not found. Use an id from get_page_outline.`);
      else if (ctx.editor.getWrapper() === target) errors.push("Interactions cannot be attached to the page wrapper.");
      const attrs = target?.getAttributes?.() || {};
      if (target && attrs[ctx.constants.interactionInstanceId]) errors.push("That component is a linked instance. Use the main component or unlink_instance first.");
      if ((operation === "clone" || operation === "copy") && (attrs[ctx.constants.interactionId] || attrs[ctx.constants.mainInteractionId])) {
        errors.push("The target component already has interactions. Choose another component.");
      }
      if (operation === "instance" && (attrs[ctx.constants.interactionId] || attrs[ctx.constants.mainInteractionId] || attrs[ctx.constants.interactionInstanceId])) {
        errors.push("The target component already has an interaction or instance. Choose another component.");
      }
      if (operation === "unlink_instance" && !attrs[ctx.constants.interactionInstanceId]) {
        errors.push("The target component has no interaction instance to unlink.");
      }
    }

    let mainId = "";
    let sourceId = "";
    if (operation === "create") {
      mainId = String(target?.getAttributes?.()?.[ctx.constants.interactionId] || target?.getAttributes?.()?.[ctx.constants.mainInteractionId] || makeId("ii"));
    } else if (operation === "unlink_instance") {
      mainId = requireId(args, "main_id", errors);
      sourceId = requireId(args, "instance_id", errors, "instance_id");
    } else if (operation === "clone" || operation === "copy") {
      sourceId = requireId(args, "source_id", errors);
      mainId = makeId("ii");
    } else {
      mainId = requireId(args, "main_id", errors);
    }

    const record = mainId ? ctx.projectData?.interactions?.[mainId] : null;
    if ((operation === "update" || operation === "delete") && !record) errors.push(`main_id "${mainId}" was not found. Call inf_builder_feature_get(feature:'interaction') first.`);
    if (operation === "clone" || operation === "copy") {
      if (!ctx.projectData?.interactions?.[sourceId]) errors.push(`source_id "${sourceId}" was not found. Call inf_builder_feature_get(feature:'interaction') first.`);
    }

    if (needsWriteActions) {
      if (!eventNames.includes(event)) errors.push(`event "${event}" is not supported. Valid events: ${eventNames.slice(0, 60).join(", ")}${eventNames.length > 60 ? ", ..." : ""}.`);
      const existingEvents = operation === "update" ? (record || []).filter((item) => String(item.id) !== String(args.interaction_id ?? "")).map((item) => String(item.event).toLowerCase()) : (record || []).map((item) => String(item.event).toLowerCase());
      if (existingEvents.includes(event.toLowerCase())) errors.push(`That main interaction already has an "${event}" event. Update that event instead of creating a duplicate.`);
    }
    if (operation === "delete" && event && !(record || []).some((item) => String(item.event).toLowerCase() === event.toLowerCase())) {
      errors.push(`event "${event}" was not found on main_id "${mainId}".`);
    }

    const actions = needsWriteActions ? buildCatalogActions(args.actions, ctx, errors, warnings) : [];
    let interaction = null;
    if (needsWriteActions && !errors.length) {
      const existing = operation === "update" ? (record || []).find((item) => String(item.id) === String(args.interaction_id ?? "")) : null;
      if (operation === "update" && !args.interaction_id) errors.push("interaction_id is required to update an existing event.");
      else if (operation === "update" && !existing) errors.push(`interaction_id "${args.interaction_id}" was not found on main_id "${mainId}".`);
      else interaction = { id: existing?.id || makeId("int"), name: existing?.name || makeId("int"), event, actions };
    }

    const data = errors.length ? null : {
      operation,
      target_id: needsTarget ? String(target.getId?.() || args.target_id) : null,
      main_id: mainId,
      source_id: sourceId || null,
      event: event || null,
      interaction,
      interaction_id: args.interaction_id ? String(args.interaction_id) : null,
    };
    return { errors, warnings, data };
  },
  describe(data) {
    if (data.operation === "delete") return [`Delete ${data.event ? `the "${data.event}" event from` : "all events on"} interaction ${data.main_id}.`];
    if (data.operation === "clone" || data.operation === "copy") return [`Clone interaction ${data.source_id} onto the target component as ${data.main_id}.`];
    if (data.operation === "instance") return [`Create interaction instance on the target component from ${data.main_id}.`];
    if (data.operation === "unlink_instance") return [`Unlink interaction instance ${data.source_id} from ${data.main_id}.`];
    if (data.operation === "update") return [`Update the "${data.event}" event on interaction ${data.main_id}:`, ...data.interaction.actions.map((action, index) => `${index + 1}. ${action.label}`)];
    return [`On ${data.event}:`, ...data.interaction.actions.map((action, index) => `${index + 1}. ${action.label}(${Object.entries(action.params).map(([key, value]) => `${key}=${isPlain(value) ? value.value ?? "" : value}`).join(", ")})`)];
  },
  async apply(data, env) {
    const { editor, constants } = env;
    const projectData = await env.getProjectData();
    const previousList = clone(projectData.interactions?.[data.main_id] || []);

    if (data.operation === "create") {
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const attrs = cmp.getAttributes();
      const previousAttrs = Object.fromEntries(Object.entries(attrs).filter(([name]) => name.startsWith("v-on:") || name === "v-view" || name === "v-mount"));
      const next = [...previousList.filter((item) => String(item.event).toLowerCase() !== data.event.toLowerCase()), data.interaction];
      if (!attrs[constants.interactionId]) cmp.addAttributes({ [constants.interactionId]: data.main_id });
      if (VIEW_EVENTS.includes(data.event)) cmp.addAttributes({ "v-view": "true" }, { avoidStore: true });
      if (MOUNT_EVENTS.includes(data.event)) cmp.addAttributes({ "v-mount": "true" }, { avoidStore: true });
      cmp.addAttributes(env.buildInteractionsAttributes(next, data.main_id, false));
      await persistInteractions(env, projectData, data.main_id, next);
      return { operation: data.operation, target_id: data.target_id, mainId: data.main_id, event: data.event, previousList, previousAttrs };
    }

    if (data.operation === "update") {
      if (!previousList.some((item) => String(item.id) === String(data.interaction_id))) throw new Error("That interaction no longer exists.");
      const old = previousList.find((item) => String(item.id) === String(data.interaction_id));
      const next = previousList.map((item) => (String(item.id) === String(data.interaction_id) ? data.interaction : item));
      for (const cmp of componentsByRecordId(editor, constants, data.main_id, "interaction")) {
        const attrs = cmp.getAttributes?.() || {};
        const isInstance = Boolean(attrs[constants.interactionInstanceId]);
        if (old && String(old.event).toLowerCase() !== String(data.event).toLowerCase()) cmp.removeAttributes?.([`v-on:${old.event}`]);
        cmp.addAttributes(env.buildInteractionsAttributes(next, isInstance ? attrs[constants.interactionInstanceId] : data.main_id, isInstance));
      }
      await persistInteractions(env, projectData, data.main_id, next);
      return { operation: data.operation, mainId: data.main_id, event: data.event, previousList };
    }

    if (data.operation === "delete") {
      const removed = data.event ? previousList.filter((item) => String(item.event).toLowerCase() !== data.event.toLowerCase()) : previousList;
      const next = data.event ? previousList.filter((item) => String(item.event).toLowerCase() !== data.event.toLowerCase()) : [];
      const removedKeys = new Set(Object.keys(env.buildInteractionsAttributes(removed, data.main_id, false)));
      if (!next.some((item) => VIEW_EVENTS.includes(item.event))) removedKeys.add("v-view");
      if (!next.some((item) => MOUNT_EVENTS.includes(item.event))) removedKeys.add("v-mount");
      if (!next.length) {
        removedKeys.add(constants.interactionId);
        removedKeys.add(constants.mainInteractionId);
        removedKeys.add(constants.interactionInstanceId);
      }
      const keys = [...removedKeys];
      for (const cmp of componentsByRecordId(editor, constants, data.main_id, "interaction")) cmp.removeAttributes?.(keys);
      await env.removeAttributesInAllPages({
        selectors: {
          [`[${constants.interactionId}="${data.main_id}"], [${constants.mainInteractionId}="${data.main_id}"]`]: Object.fromEntries(keys.map((key) => [key, null])),
        },
      });
      await persistInteractions(env, projectData, data.main_id, next);
      return { operation: data.operation, mainId: data.main_id, event: data.event || null, deleted: true, previousCount: previousList.length };
    }

    if (data.operation === "clone" || data.operation === "copy") {
      const source = projectData.interactions?.[data.source_id];
      if (!source) throw new Error("The source interaction no longer exists.");
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const next = clone(source).map((item) => ({ ...item, instances: {} }));
      cmp.addAttributes({ [constants.interactionId]: data.main_id });
      cmp.addAttributes(env.buildInteractionsAttributes(next, data.main_id, false));
      await persistInteractions(env, projectData, data.main_id, next);
      return { operation: data.operation, sourceId: data.source_id, targetId: data.target_id, mainId: data.main_id, events: next.map((item) => item.event) };
    }

    if (data.operation === "instance") {
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const next = clone(previousList);
      cmp.addAttributes({
        [constants.interactionInstanceId]: data.source_id,
        [constants.mainInteractionId]: data.main_id,
      });
      cmp.addAttributes(env.buildInteractionsAttributes(next, data.source_id, true));
      await persistInteractions(env, projectData, data.main_id, next);
      return { operation: data.operation, mainId: data.main_id, instanceId: data.source_id, targetId: data.target_id };
    }

    if (data.operation === "unlink_instance") {
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const next = clone(previousList).map((item) => {
        const instances = { ...(item.instances || {}) };
        delete instances[data.source_id];
        return { ...item, instances };
      });
      const removedKeys = [...new Set([...Object.keys(env.buildInteractionsAttributes(previousList, data.source_id, true)), constants.mainInteractionId, constants.interactionInstanceId])];
      cmp.removeAttributes?.(removedKeys);
      await env.removeAttributesInAllPages({
        selectors: { [`[${constants.interactionInstanceId}="${data.source_id}"]`]: Object.fromEntries(removedKeys.map((key) => [key, null])) },
      });
      await persistInteractions(env, projectData, data.main_id, next);
      return { operation: data.operation, mainId: data.main_id, instanceId: data.source_id, targetId: data.target_id };
    }

    throw new Error(`Unsupported interaction operation: ${String(data.operation)}`);
  },
  async undo(record, env) {
    const { editor, constants } = env;
    const projectData = await env.getProjectData();
    if (record.operation === "create") {
      const cmp = findById(editor, record.target_id);
      if (cmp) {
        const current = cmp.getAttributes();
        const toRemove = Object.keys(current).filter((name) => (name.startsWith("v-on:") || name === "v-view" || name === "v-mount") && !(name in record.previousAttrs));
        if (toRemove.length) cmp.removeAttributes(toRemove);
        if (Object.keys(record.previousAttrs).length) cmp.addAttributes(record.previousAttrs);
        if (!record.previousAttrs[constants.interactionId]) cmp.removeAttributes([constants.interactionId]);
      }
    }
    await persistInteractions(env, projectData, record.mainId, record.previousList || []);
  },
};

function cleanInteractionRecord(interaction) {
  const next = clone(interaction);
  delete next.attr_for_wp;
  for (const instance of Object.values(next.instances || {})) delete instance.attr_for_wp;
  return next;
}

async function persistInteractions(env, projectData, mainId, list) {
  const interactions = { ...(projectData.interactions || {}) };
  const storedList = list.map(cleanInteractionRecord);
  if (storedList.length) interactions[mainId] = storedList;
  else delete interactions[mainId];
  await env.doInNormalAsync(async () => {
    env.infinitelyWorker.postMessage({ command: "updateDB", props: { data: { interactions } } });
    await new Promise((resolve) => setTimeout(resolve, 60));
    await Promise.race([
      new Promise((resolve) => {
        try {
          env.setInteractionsAttributes(mainId, async () => resolve());
        } catch {
          resolve();
        }
      }),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  });
  await env.doInWordpressAsync(async () => {
    const wpList = storedList.map((interaction) => {
      const next = clone(interaction);
      next.instances = { ...(next.instances || {}) };
      for (const [id, instance] of Object.entries(next.instances)) {
        if (!id) continue;
        instance.id = id;
        instance.attr_for_wp = env.buildInteractionsAttributes([next], id, true);
      }
      next.attr_for_wp = env.buildInteractionsAttributes([next], mainId, false);
      return next;
    });
    const wpInteractions = { ...(projectData.interactions || {}) };
    if (wpList.length) wpInteractions[mainId] = wpList;
    else delete wpInteractions[mainId];
    env.infinitelyWorker.postMessage({ command: "updateDB", props: { data: { interactions: wpInteractions } } });
  });
}

// ---------------------------------------------------------------------------
// Motions (beta)
// ---------------------------------------------------------------------------

function buildMotionAnimations(raw, errors, warnings) {
  const animations = parseArrayArg(raw, "animations", errors);
  if (!animations.length && !errors.length) errors.push("animations must be a non-empty array.");
  if (animations.length > 12) errors.push("At most 12 animations per motion.");
  return animations.map((animation, index) => {
    const where = `Animation ${index + 1}`;
    const selector = String(animation.selector || "self");
    if (selector !== "self" && !/^[\w\s.#>+~:*\[\]="'-]+$/.test(selector)) errors.push(`${where}: selector contains unsupported characters.`);
    const from = animation.from_json ? validateJsonText(animation.from_json, `${where} from_json`) : { value: {} };
    const to = animation.to_json ? validateJsonText(animation.to_json, `${where} to_json`) : { value: null };
    const options = animation.options_json ? validateJsonText(animation.options_json, `${where} options_json`) : { value: {} };
    for (const result of [from, to, options]) if (result.error) errors.push(result.error);
    if (!to.value || !isPlain(to.value) || !Object.keys(to.value).length) errors.push(`${where}: to_json must be a non-empty object.`);
    if (isPlain(from.value)) checkGsap(from.value, `${where} from_json`, errors, { allowTiming: false });
    if (isPlain(to.value)) checkGsap(to.value, `${where} to_json`, errors, { allowTiming: false });
    if (isPlain(options.value)) checkGsap(options.value, `${where} options_json`, errors, { allowTiming: true });
    if (isPlain(options.value) && options.value.duration != null && !(Number(options.value.duration) > 0 && Number(options.value.duration) <= 20)) errors.push(`${where}: duration must be between 0 and 20 seconds.`);
    return {
      selector,
      name: makeId("varName"),
      from: from.value || {},
      to: to.value || {},
      fromOptions: {},
      toOptions: options.value || {},
      useSameFromOptions: false,
      useSameToOptions: false,
      useSameFromScrollTrigger: false,
      useSameToScrollTrigger: false,
      positionParameter: animation.position ?? "",
    };
  });
}

const GSAP_VARS = new Set([
  "opacity", "autoAlpha", "x", "y", "z", "xPercent", "yPercent", "scale", "scaleX", "scaleY", "rotation", "rotationX", "rotationY", "rotationZ", "skewX", "skewY",
  "width", "height", "top", "left", "right", "bottom", "color", "backgroundColor", "borderRadius", "borderColor", "boxShadow", "filter", "clipPath", "transformOrigin",
  "duration", "delay", "ease", "stagger", "repeat", "repeatDelay", "yoyo", "scrollTrigger", "textContent",
]);
const EASES = /^(none|power[1-4]\.(in|out|inOut)|back\.(in|out|inOut)(\([\d.]+\))?|elastic\.(in|out|inOut)(\([\d., ]+\))?|bounce\.(in|out|inOut)|circ\.(in|out|inOut)|expo\.(in|out|inOut)|sine\.(in|out|inOut)|linear)$/;
const SCROLL_KEYS = new Set(["trigger", "start", "end", "scrub", "toggleActions", "once", "pin", "markers", "toggleClass"]);

function checkGsap(obj, where, errors, { allowTiming }) {
  for (const [key, value] of Object.entries(obj)) {
    if (!GSAP_VARS.has(key)) errors.push(`${where}: "${key}" is not a supported animation property. Supported: ${[...GSAP_VARS].join(", ")}.`);
    else if (!allowTiming && ["duration", "delay", "ease", "stagger", "repeat", "repeatDelay", "yoyo", "scrollTrigger"].includes(key)) errors.push(`${where}: "${key}" belongs in options_json, not from/to.`);
    else if (key === "ease" && !EASES.test(String(value))) errors.push(`${where}: ease "${value}" is not a known GSAP ease (e.g. power2.out, back.out(1.7)).`);
    else if (key === "scrollTrigger") {
      if (!isPlain(value)) errors.push(`${where}: scrollTrigger must be an object.`);
      else for (const k of Object.keys(value)) if (!SCROLL_KEYS.has(k)) errors.push(`${where}: scrollTrigger.${k} is not supported (${[...SCROLL_KEYS].join(", ")}).`);
    } else if (typeof value === "string" && /on[A-Z]|=>|function\s*\(|javascript:/.test(value)) errors.push(`${where}: values must be plain data, not code.`);
    else if (typeof value === "object" && key !== "scrollTrigger" && key !== "stagger") errors.push(`${where}: "${key}" must be a string, number or boolean.`);
  }
}

export const motionFeature = {
  list(projectData) {
    return Object.entries(projectData?.motions || {}).map(([id, motion]) => ({
      id,
      name: motion.name,
      pages: motion.pages,
      animations: (motion.animations || []).length,
      timeline: Boolean(motion.isTimeLine),
      instances: Object.keys(motion.instances || {}),
    }));
  },
  detail(projectData, id) {
    return projectData?.motions?.[id] || Object.values(projectData?.motions || {}).find((motion) => motion.name === id) || null;
  },
  validate(args, ctx) {
    const errors = [];
    const warnings = ["Motions created by the AI are marked beta: open the Motion panel to review them."];
    const operation = operationOf(args, MOTION_OPERATIONS);
    if (!operation) errors.push(`operation must be one of ${[...MOTION_OPERATIONS].join(", ")}.`);
    const needsTarget = ["create", "clone", "instance", "unlink_instance"].includes(operation);
    const target = needsTarget ? findById(ctx.editor, args.target_id) : null;

    if (needsTarget) {
      if (!target) errors.push(`target_id "${args.target_id ?? ""}" was not found. Use an id from get_page_outline.`);
      else if (ctx.editor.getWrapper() === target) errors.push("Motions cannot be attached to the page wrapper.");
      const attrs = target?.getAttributes?.() || {};
      if (target && (attrs[ctx.constants.motionId] || attrs[ctx.constants.mainMotionId])) errors.push("That component already has a motion. Choose another component, or ask the user to edit the existing one.");
      if ((operation === "clone" || operation === "instance") && attrs[ctx.constants.motionInstanceId]) errors.push("That component is a linked instance. Use the main component.");
      if (operation === "unlink_instance" && !attrs[ctx.constants.motionInstanceId]) errors.push("The target component has no motion instance to unlink.");
    }

    let id = "";
    let sourceId = "";
    if (operation === "instance") {
      id = requireId(args, "main_id", errors);
      sourceId = makeId("mi");
    } else if (operation === "unlink_instance") {
      id = requireId(args, "main_id", errors);
      sourceId = requireId(args, "instance_id", errors, "instance_id");
    } else if (operation === "clone") {
      sourceId = requireId(args, "source_id", errors);
    } else if (operation !== "create") {
      id = requireId(args, "id", errors);
    }

    const record = id ? ctx.projectData?.motions?.[id] : null;
    if (operation !== "create" && operation !== "clone" && !record) errors.push(`id "${id}" was not found. Call inf_builder_feature_get(feature:'motion') first.`);
    if (operation === "clone" && !ctx.projectData?.motions?.[sourceId]) errors.push(`source_id "${sourceId}" was not found. Call inf_builder_feature_get(feature:'motion') first.`);

    let animations = [];
    if (operation === "create" || (operation === "update" && args.animations != null)) {
      animations = buildMotionAnimations(args.animations, errors, warnings);
      if (operation === "update") animations = animations.map((animation, index) => ({ ...animation, name: record?.animations?.[index]?.name || animation.name }));
    }
    const name = str(args.name, 60).trim() || (operation === "update" ? record?.name || "AI motion" : "AI motion");
    const data = errors.length ? null : {
      operation,
      target_id: needsTarget ? String(target.getId?.() || args.target_id) : null,
      id: id || null,
      source_id: sourceId || null,
      name,
      animations,
    };
    return { errors, warnings, data };
  },
  describe(data) {
    if (data.operation === "delete") return [`Delete motion ${data.id}.`];
    if (data.operation === "clone") return [`Clone motion ${data.source_id} onto the target component.`];
    if (data.operation === "instance") return [`Create motion instance ${data.source_id} from ${data.id}.`];
    if (data.operation === "unlink_instance") return [`Unlink motion instance ${data.source_id} from ${data.id}.`];
    if (data.operation === "update") return [`Update motion "${data.name}"${data.animations.length ? ` with ${data.animations.length} animation(s)` : " without changing its animations"}.`];
    return [`Motion "${data.name}" on the selected component`, ...data.animations.map((animation, index) => `${index + 1}. ${animation.selector}: from ${JSON.stringify(animation.from)} to ${JSON.stringify(animation.to)} ${JSON.stringify(animation.toOptions)}`)];
  },
  async apply(data, env) {
    const { editor, constants } = env;
    const projectData = await env.getProjectData();
    const pageId = env.getCurrentPageId();
    const previousMotions = clone(projectData.motions || {});

    if (data.operation === "create") {
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const id = env.makeMotionId();
      const motion = emptyMotion(id, data.name, data.animations, pageId);
      cmp.addAttributes({ [constants.motionId]: id });
      await persistMotions(env, projectData, { ...previousMotions, [id]: motion });
      return { operation: data.operation, target_id: data.target_id, motionId: id, previousMotions };
    }

    if (data.operation === "update") {
      const existing = previousMotions[data.id];
      if (!existing) throw new Error("That motion no longer exists.");
      const next = {
        ...clone(existing),
        id: data.id,
        name: data.name,
        animations: data.animations.length ? data.animations : clone(existing.animations || []),
        pages: [...new Set([...(existing.pages || []), pageId].filter(Boolean))],
        instances: clone(existing.instances || {}),
      };
      if (data.target_id) {
        const cmp = findById(editor, data.target_id);
        cmp?.addAttributes?.({ [constants.motionId]: data.id });
      }
      await persistMotions(env, projectData, { ...previousMotions, [data.id]: next });
      return { operation: data.operation, motionId: data.id, previousMotions };
    }

    if (data.operation === "delete") {
      if (!previousMotions[data.id]) throw new Error("That motion no longer exists.");
      for (const cmp of componentsByRecordId(editor, constants, data.id, "motion")) cmp.removeAttributes?.([constants.motionId, constants.mainMotionId, constants.motionInstanceId, "v-gsap"]);
      await env.callWorkerCommand(env.infinitelyWorker, "deleteAllMotionsById", { projectId: env.projectId, mId: data.id });
      const motions = { ...previousMotions };
      delete motions[data.id];
      await persistMotions(env, projectData, motions);
      return { operation: data.operation, motionId: data.id, deleted: true, previousMotions };
    }

    if (data.operation === "clone") {
      const source = previousMotions[data.source_id];
      if (!source) throw new Error("The source motion no longer exists.");
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const id = env.makeMotionId();
      const next = clone(source);
      next.id = id;
      next.name = `${source.name || "Motion"} copy`;
      next.animations = (source.animations || []).map((animation) => ({ ...clone(animation), name: makeId("varName") }));
      next.instances = {};
      next.isInstance = false;
      delete next.script_for_wp;
      next.pages = [...new Set([...(source.pages || []), pageId].filter(Boolean))];
      cmp.addAttributes({ [constants.motionId]: id });
      await persistMotions(env, projectData, { ...previousMotions, [id]: next });
      return { operation: data.operation, sourceId: data.source_id, targetId: data.target_id, motionId: id, pages: next.pages };
    }

    if (data.operation === "instance") {
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const source = previousMotions[data.id];
      if (!source) throw new Error("That motion no longer exists.");
      const next = clone(source);
      next.instances = { ...(next.instances || {}), [data.source_id]: { id: data.source_id, page: pageId } };
      cmp.addAttributes({ [constants.motionInstanceId]: data.source_id, [constants.mainMotionId]: data.id });
      await persistMotions(env, projectData, { ...previousMotions, [data.id]: next });
      return { operation: data.operation, motionId: data.id, instanceId: data.source_id, targetId: data.target_id };
    }

    if (data.operation === "unlink_instance") {
      const cmp = findById(editor, data.target_id);
      if (!cmp) throw new Error("The target component no longer exists.");
      const source = previousMotions[data.id];
      if (!source) throw new Error("That motion no longer exists.");
      const next = clone(source);
      next.instances = { ...(next.instances || {}) };
      delete next.instances[data.source_id];
      const removedKeys = [constants.motionId, constants.mainMotionId, constants.motionInstanceId, "v-gsap"];
      cmp.removeAttributes?.(removedKeys);
      await env.removeAttributesInAllPages({
        selectors: { [`[${constants.motionInstanceId}="${data.source_id}"]`]: Object.fromEntries(removedKeys.map((key) => [key, null])) },
      });
      await persistMotions(env, projectData, { ...previousMotions, [data.id]: next });
      return { operation: data.operation, motionId: data.id, instanceId: data.source_id, targetId: data.target_id };
    }

    throw new Error(`Unsupported motion operation: ${String(data.operation)}`);
  },
  async undo(record, env) {
    const { editor, constants } = env;
    const cmp = record.target_id ? findById(editor, record.target_id) : null;
    cmp?.removeAttributes?.([constants.motionId, constants.mainMotionId, constants.motionInstanceId, "v-gsap"]);
    await new Promise((resolve) => {
      env.workerCallbackMaker(env.infinitelyWorker, "updateDB", resolve);
      env.infinitelyWorker.postMessage({
        command: "updateDB",
        props: { projectId: env.projectId, data: { motions: record.previousMotions }, updatePreviewPages: env.getProjectSettings().projectSettings.enable_auto_save, pageName: env.getCurrentPageId(), projectSetting: env.getProjectSettings().projectSettings },
      });
      setTimeout(resolve, 1500);
    });
  },
};

function emptyMotion(id, name, animations, pageId) {
  return {
    id,
    isTimeLine: false,
    name,
    numberTimeOfUses: 1,
    pages: [pageId].filter(Boolean),
    instances: {},
    timeLineSingleOptions: {},
    timeLineMultiOptions: {},
    isTimelineHasScrollTrigger: false,
    timelineScrollTriggerOptions: { multiOptions: {}, singleOptions: {} },
    animations,
  };
}

function prepareMotionRecord(env, motion) {
  const next = clone(motion);
  next.instances = { ...(next.instances || {}) };
  if (!env.isWordpress()) return next;
  const main = clone(next);
  const instances = clone(next.instances);
  main.instances = {};
  main.script_for_wp = env.buildGsapMotionsScript({ [main.id]: main }, false, true);
  for (const [instanceId, instance] of Object.entries(instances)) {
    const instanceMotion = clone(main);
    instanceMotion.id = instanceId;
    instanceMotion.instances = {};
    instanceMotion.isInstance = true;
    delete instanceMotion.excludes;
    delete instanceMotion.script_for_wp;
    instance.script_for_wp = env.buildGsapMotionsScript({ [instanceId]: instanceMotion }, false, true);
  }
  next.instances = instances;
  next.script_for_wp = main.script_for_wp;
  return next;
}

async function persistMotions(env, projectData, motions) {
  const { projectSettings } = env.getProjectSettings();
  let stored = clone(motions);
  await env.doInWordpressAsync(async () => {
    stored = Object.fromEntries(Object.entries(motions).map(([id, motion]) => [id, prepareMotionRecord(env, motion)]));
  });
  await new Promise((resolve) => {
    env.workerCallbackMaker(env.infinitelyWorker, "updateDB", resolve);
    env.infinitelyWorker.postMessage({
      command: "updateDB",
      props: {
        projectId: env.projectId,
        data: { motions: stored },
        updatePreviewPages: projectSettings.enable_auto_save,
        pageName: env.getCurrentPageId(),
        projectSetting: projectSettings,
        ...(env.isWordpress() ? { isWordpress: true } : {}),
      },
    });
    setTimeout(resolve, 1500);
  });
}

export const FEATURES = {
  theme: themeFeature,
  font: fontFeature,
  wp_query: queryFeature,
  wp_condition: conditionFeature,
  interaction: interactionFeature,
  motion: motionFeature,
};

export { label };
