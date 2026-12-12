const { session, shell, app } = require("electron");
const { getTrustedOrigins, isTrustedUrl } = require("./utils/ipc-security.cjs");

// Permissions the builder needs. Everything else is denied.
// Add to this set if a feature breaks (e.g. "clipboard-read", "media").
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write", "fullscreen"]);

// The CSP below is OFF by default because it has never been active in this app
// and could break previews (blob:/srcdoc frames, third-party embeds).
// Try it with:  INFINITELY_ENABLE_CSP=1 npm run electron   and fix what it reports.
const ENABLE_CSP = process.env.INFINITELY_ENABLE_CSP === "1";

const CSP = [
  "default-src 'self' https://infinitely.pages.dev https://localhost:* http://localhost:*",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://infinitely.pages.dev https://localhost:* http://localhost:* https://cdn.jsdelivr.net https://unpkg.com https://esm.sh blob:",
  "style-src 'self' 'unsafe-inline' https://infinitely.pages.dev https://localhost:* http://localhost:* https://fonts.googleapis.com",
  "img-src 'self' data: blob: https: http:",
  "font-src 'self' data: https:",
  "connect-src 'self' https: http: ws: wss: blob:",
  "frame-src 'self' blob: data: about: https: http:",
  "worker-src 'self' blob: https://infinitely.pages.dev https://localhost:* http://localhost:*",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

function openExternalSafely(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
      shell.openExternal(parsed.href);
    }
  } catch {}
}

function withoutHeader(headers, name) {
  const lower = name.toLowerCase();
  const copy = { ...headers };
  Object.keys(copy).forEach((key) => {
    if (key.toLowerCase() === lower) delete copy[key];
  });
  return copy;
}

const FONT_EXTENSIONS = /\.(?:ttf|otf|woff2?|eot)(?:[?#]|$)/i;

function isFontRequest(details) {
  if (!details || typeof details.url !== "string") return false;
  if (details.resourceType === "font") return true;
  try {
    return FONT_EXTENSIONS.test(new URL(details.url).pathname);
  } catch {
    return false;
  }
}

function getRequestOrigin(details) {
  const candidates = [];
  const initiator = details?.initiator;

  if (typeof initiator === "string" && initiator !== "null") {
    candidates.push(initiator);
  } else if (initiator && typeof initiator === "object") {
    candidates.push(initiator.origin, initiator.url);
  }

  const header = details?.requestHeaders?.Origin || details?.requestHeaders?.origin;
  if (typeof header === "string") candidates.push(header);
  if (Array.isArray(header)) candidates.push(...header);

  const trustedOrigins = getTrustedOrigins();
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate) continue;
    try {
      const origin = new URL(candidate).origin;
      if (trustedOrigins.includes(origin)) return origin;
    } catch {}
  }

  return null;
}

/**
 * Font requests issued by CSS are CORS requests. WordPress sites often serve
 * uploads without Access-Control-Allow-Origin, and page caches can preserve a
 * CORS-less response. Inject the header only for our own renderer origins and
 * only for font resources. Never loosen TLS or navigation security here.
 */
function applyFontCorsHeaders(headers, details) {
  if (!isFontRequest(details)) return headers;

  const origin = getRequestOrigin(details);
  if (!origin) return headers;

  let result = withoutHeader(headers, "Access-Control-Allow-Origin");
  result = withoutHeader(result, "Access-Control-Allow-Credentials");
  result = withoutHeader(result, "Access-Control-Allow-Headers");
  result = withoutHeader(result, "Access-Control-Allow-Methods");
  result = withoutHeader(result, "Vary");
  result = withoutHeader(result, "Cross-Origin-Resource-Policy");

  const vary = [];
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== "vary") continue;
    const values = Array.isArray(value) ? value : [value];
    values.forEach((item) => {
      String(item || "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((part) => {
          if (!vary.includes(part)) vary.push(part);
        });
    });
  }
  if (!vary.some((item) => item.toLowerCase() === "origin")) {
    vary.push("Origin");
  }

  result["Access-Control-Allow-Origin"] = [origin];
  result["Access-Control-Allow-Headers"] = [
    "Authorization, X-WP-Nonce, Content-Type",
  ];
  result["Access-Control-Allow-Methods"] = ["GET, OPTIONS"];
  result["Vary"] = [vary.join(", ")];
  result["Cross-Origin-Resource-Policy"] = ["cross-origin"];

  return result;
}

function installSecurityHandlers() {
  const customSession = session.fromPartition("persist:infinitely");

  customSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(
      ALLOWED_PERMISSIONS.has(permission) &&
        Boolean(webContents) &&
        isTrustedUrl(webContents.getURL()),
    );
  });

  customSession.setPermissionCheckHandler((webContents, permission) => {
    return (
      ALLOWED_PERMISSIONS.has(permission) &&
      Boolean(webContents) &&
      isTrustedUrl(webContents.getURL())
    );
  });

  customSession.webRequest.onHeadersReceived((details, callback) => {
    let headers = {
      ...details.responseHeaders,
      "X-Content-Type-Options": ["nosniff"],
      "Referrer-Policy": ["no-referrer"],
    };

    headers = applyFontCorsHeaders(headers, details);

    const isDocument = details.resourceType === "mainFrame" || details.resourceType === "subFrame";
    if (ENABLE_CSP && isDocument && isTrustedUrl(details.url)) {
      headers = withoutHeader(headers, "Content-Security-Policy");
      headers["Content-Security-Policy"] = [CSP];
    }

    callback({ responseHeaders: headers });
  });

  app.on("web-contents-created", (_event, contents) => {
    // <webview> would let page content create guests with its own preload. Never allow it.
    contents.on("will-attach-webview", (event) => event.preventDefault());

    // Everything below only applies to the main app session. The Dropbox popup
    // and the splash window use the default session and keep their old behaviour.
    if (contents.session !== customSession) return;

    // No child windows, ever. A child window would inherit this window's
    // webPreferences (including the preload that exposes window.electron).
    contents.setWindowOpenHandler(({ url }) => {
      openExternalSafely(url);
      return { action: "deny" };
    });

    const lockNavigation = (event, url) => {
      if (!isTrustedUrl(url)) {
        event.preventDefault();
        openExternalSafely(url);
      }
    };

    contents.on("will-navigate", lockNavigation);
    contents.on("will-redirect", lockNavigation);
  });
}

module.exports = {
  installSecurityHandlers,
  isFontRequest,
  getRequestOrigin,
  applyFontCorsHeaders,
};
