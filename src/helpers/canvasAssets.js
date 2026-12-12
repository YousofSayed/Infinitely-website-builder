import { cleanUrl } from "@/helpers/bridge";

/**
 * Attribute used to mark assets injected into the editor canvas document.
 * The marker makes an asset recognizable even when an inline asset was turned
 * into a Blob URL by GrapesJS.
 */
export const CANVAS_ASSET_KEY_ATTRIBUTE = "data-inf-asset-key";

/**
 * Normalize an asset URL for deduplication. Cache-busting query strings are
 * intentionally ignored: the same file with a different `ver=` is the same
 * asset in the canvas.
 */
export function normalizeAssetUrl(url = "") {
  return cleanUrl(String(url || "").trim());
}

/**
 * Small deterministic hash for inline asset contents.
 */
export function hashAssetText(text = "") {
  const value = String(text ?? "");
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return `h${(hash >>> 0).toString(36)}`;
}

export function inlineStyleKey(text = "") {
  return `styles|inline|${hashAssetText(text)}`;
}

export function inlineScriptKey(text = "") {
  return `scripts|inline|${hashAssetText(text)}`;
}

/**
 * Collect every stable key for a canvas asset. The marker covers assets
 * injected by this app, while URL/id/content keys also recognize assets that
 * were added without a marker.
 */
export function collectAssetKeys(type, node) {
  const keys = [];
  const marker = node?.getAttribute?.(CANVAS_ASSET_KEY_ATTRIBUTE);

  if (marker) keys.push(marker);

  const id = node?.getAttribute?.("id");

  if (id) keys.push(`${type}|id|${id}`);

  const url =
    type === "styles"
      ? node?.getAttribute?.("href")
      : node?.getAttribute?.("src");

  if (url) {
    keys.push(getCanvasAssetKey(type, node));
  } else {
    const text = node?.textContent || "";
    keys.push(
      type === "styles" ? inlineStyleKey(text) : inlineScriptKey(text),
    );
  }

  return keys.filter(Boolean);
}

/**
 * Read asset keys that are already present in a canvas document.
 */
export function existingCanvasStyleKeys(doc) {
  const keys = new Set();

  doc?.querySelectorAll?.("link,style").forEach((node) => {
    if (
      node.tagName === "LINK" &&
      String(node.getAttribute("rel") || "").toLowerCase() !== "stylesheet"
    ) {
      return;
    }

    for (const key of collectAssetKeys("styles", node)) {
      keys.add(key);
    }
  });

  return keys;
}

export function existingCanvasScriptKeys(doc) {
  const keys = new Set();

  doc?.querySelectorAll?.("script").forEach((node) => {
    for (const key of collectAssetKeys("scripts", node)) {
      keys.add(key);
    }
  });

  return keys;
}

/**
 * Build the same key used by the WordPress canvas loader so assets rendered by
 * a shortcode can be skipped when the canvas already loaded them.
 */
export function getCanvasAssetKey(type, asset) {
  if (!asset) return "";

  const isStyle = type === "styles";
  const url =
    typeof asset === "string" ? asset : asset.href || asset.src || "";
  const normalizedUrl = normalizeAssetUrl(url);
  const rel = typeof asset === "object" ? asset.rel || "" : "";
  const media = typeof asset === "object" ? asset.media || "" : "";
  const assetType = typeof asset === "object" ? asset.type || "" : "";

  return [type, normalizedUrl, isStyle ? rel : "", media, assetType].join("|");
}

/**
 * GrapesJS skips scripts that will never fire load/error.
 */
export function isExecutableScriptType(type = "") {
  const normalized = String(type || "").trim().toLowerCase();

  return [
    "",
    "text/javascript",
    "application/javascript",
    "text/ecmascript",
    "application/ecmascript",
    "module",
  ].includes(normalized);
}
