// Loopback-only Streamable HTTP MCP transport for the desktop app.
// Kept out of the WordPress plugin; this is a builder-local runtime.
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server.js";

const ALLOWED_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const MAX_BODY_BYTES = 4 * 1024 * 1024;

function safeEqual(left, right) {
  const a = Buffer.from(String(left ?? ""));
  const b = Buffer.from(String(right ?? ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
}

function applyPublicCors(req, res) {
  const origin = String(req.headers.origin ?? "").trim();
  if (!origin) return false;
  try {
    if (new URL(origin).protocol !== "https:") return false;
  } catch {
    return false;
  }

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Accept, Mcp-Session-Id",
  );
  res.setHeader("Access-Control-Max-Age", "600");
  return true;
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  setSecurityHeaders(res);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function hostnameOf(value) {
  const raw = String(value ?? "");
  return raw.startsWith("[") ? raw.slice(0, raw.indexOf("]") + 1) : raw.split(":")[0];
}

function hostIsAllowed(req) {
  return ALLOWED_HOSTS.has(hostnameOf(req.headers.host).toLowerCase());
}

function originIsAllowed(req, publicMode) {
  const origin = String(req.headers.origin ?? "").trim();
  if (!origin) return true; // Native MCP clients normally omit Origin.
  try {
    const parsed = new URL(origin);
    const hostname = parsed.hostname.toLowerCase();
    // Cloud-side connectors call through the public HTTPS tunnel and may send
    // their own HTTPS Origin. The random bearer token is still required on every
    // request.
    if (publicMode) return parsed.protocol === "https:";
    return ["http:", "https:"].includes(parsed.protocol) && ALLOWED_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

function requestToken(req, url) {
  const auth = String(req.headers.authorization ?? "");
  const bearer = /^Bearer\s+(.+)$/i.exec(auth)?.[1]?.trim();
  return bearer || url.searchParams.get("token") || "";
}

/**
 * Start a stateless, token-protected MCP endpoint bound only to loopback.
 * Returns { url, token, port, close }.
 */
export async function startHttpMcpServer({
  host = "127.0.0.1",
  port = 0,
  token = randomBytes(24).toString("hex"),
  path = "/mcp",
  publicMode = false,
  tls = null,
} = {}) {
  if (!token || typeof token !== "string") throw new Error("A connection token is required.");
  if (tls && (!tls.key || !tls.cert)) {
    throw new Error("TLS requires both a private key and a certificate.");
  }

  const endpointPath = path.startsWith("/") ? path : `/${path}`;
  const scheme = tls ? "https:" : "http:";
  let active = true;

  const requestListener = async (req, res) => {
    try {
      const corsReady = publicMode ? applyPublicCors(req, res) : false;
      if (publicMode && req.method === "OPTIONS") {
        if (!hostIsAllowed(req) || !corsReady) {
          return json(res, 403, { error: "Host or origin not allowed." });
        }
        setSecurityHeaders(res);
        res.writeHead(204);
        res.end();
        return;
      }

      if (!hostIsAllowed(req) || !originIsAllowed(req, publicMode)) {
        return json(res, 403, { error: "Host or origin not allowed." });
      }

      const url = new URL(req.url ?? "/", `http://${host}:${port}`);
      if (url.pathname !== endpointPath) {
        return json(res, 404, { error: "Not found." });
      }

      if (!safeEqual(requestToken(req, url), token)) {
        res.setHeader("WWW-Authenticate", 'Bearer realm="Infinitely Local MCP"');
        return json(res, 401, { error: "Invalid MCP connection token." });
      }

      if (req.method === "GET" || req.method === "DELETE") {
        return json(res, 405, {
          jsonrpc: "2.0",
          error: {
            code: -32000,
            message: "This local MCP endpoint is stateless; use POST for JSON-RPC calls.",
          },
          id: null,
        });
      }

      if (req.method !== "POST") {
        return json(res, 405, { error: "Method not allowed." });
      }

      const contentType = String(req.headers["content-type"] ?? "").toLowerCase();
      if (!contentType.startsWith("application/json")) {
        return json(res, 415, { error: "Content-Type must be application/json." });
      }

      const declaredLength = Number(req.headers["content-length"]);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return json(res, 413, { error: "MCP request body is too large." });
      }

      setSecurityHeaders(res);
      const server = await createServer();
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });

      res.once("close", () => {
        Promise.allSettled([transport.close(), server.close()]).catch(() => {});
      });

      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      if (!res.headersSent) {
        json(res, 500, {
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Local MCP request failed.",
            data: String(error?.message ?? "unknown error"),
          },
          id: null,
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };

  const httpServer = tls
    ? createHttpsServer(
        { key: tls.key, cert: tls.cert, minVersion: "TLSv1.2" },
        requestListener,
      )
    : createHttpServer(requestListener);

  await new Promise((resolve, reject) => {
    const onError = (error) => reject(error);
    httpServer.once("error", onError);
    httpServer.listen(port, host, () => {
      httpServer.off("error", onError);
      resolve();
    });
  });

  const actualPort = httpServer.address()?.port ?? port;
  // The listener stays bound to 127.0.0.1. Advertising localhost avoids clients
  // that reject IP-literal MCP URLs or match the certificate CN instead of its
  // IP SAN; both names are in the certificate SAN list.
  const displayHost = tls && host === "127.0.0.1" ? "localhost" : host;

  return {
    url: `${scheme}//${displayHost}:${actualPort}${endpointPath}?token=${encodeURIComponent(token)}`,
    token,
    port: actualPort,
    host,
    close: async () => {
      if (!active) return;
      active = false;
      httpServer.closeAllConnections?.();
      await new Promise((resolve) => httpServer.close(() => resolve()));
    },
  };
}

export function newMcpToken() {
  return randomBytes(24).toString("hex");
}

export { ensureLocalTlsCredentials } from "./local-tls.js";
