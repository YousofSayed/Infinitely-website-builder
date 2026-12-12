"use strict";

/*
 * Local WordPress sites are frequently served over plain HTTP (Laragon uses
 * http://site.test) while the editor runs on HTTPS. A renderer `fetch()` to
 * that origin is blocked as mixed content, so the WP REST calls never reach
 * WordPress and the GrapesJS canvas stays behind the loader.
 *
 * This bridge performs those requests in the main process instead. It is
 * deliberately limited to localhost/private development host names: public
 * sites keep using the renderer's normal fetch path, so there is no silent
 * HTTPS downgrade for production sites.
 */

const http = require("node:http");
const https = require("node:https");

const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 20000;

function isLocalWpHost(hostname = "") {
  const host = String(hostname || "").toLowerCase();

  return (
    /^(localhost|127\.0\.0\.1|::1)$/i.test(host) ||
    host.endsWith(".test") ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  );
}

function normalizeHeaders(input = {}) {
  const output = {};

  if (input instanceof Map) {
    for (const [key, value] of input) {
      output[String(key).toLowerCase()] = String(value);
    }
    return output;
  }

  for (const [key, value] of Object.entries(input || {})) {
    if (value === undefined || value === null) continue;
    output[String(key).toLowerCase()] = String(value);
  }

  return output;
}

function requestOnce(url, options, body) {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    const request = transport.request(url, options, (response) => {
      const location = response.headers.location;

      if (
        location &&
        [301, 302, 303, 307, 308].includes(response.statusCode) &&
        options.__redirectsLeft > 0
      ) {
        response.resume();
        const next = new URL(location, url);
        if (!isLocalWpHost(next.hostname)) {
          reject(new Error("WordPress redirect left the local development host"));
          return;
        }
        // GET/HEAD only for 303; preserve the method for the other redirects.
        const nextMethod = response.statusCode === 303 ? "GET" : options.method;
        resolve(
          requestOnce(
            next,
            {
              ...options,
              method: nextMethod,
              __redirectsLeft: options.__redirectsLeft - 1,
            },
            nextMethod === options.method ? body : undefined,
          ),
        );
        return;
      }

      const chunks = [];
      let total = 0;

      response.on("data", (chunk) => {
        total += chunk.length;
        if (total > MAX_RESPONSE_BYTES) {
          request.destroy(new Error("WordPress response is too large"));
          return;
        }
        chunks.push(chunk);
      });

      response.on("end", () => {
        resolve({
          status: Number(response.statusCode || 0),
          statusText: String(response.statusMessage || ""),
          headers: normalizeHeaders(response.headers),
          bodyBase64: Buffer.concat(chunks).toString("base64"),
        });
      });

      response.on("error", reject);
    });

    request.on("timeout", () => {
      request.destroy(new Error("WordPress request timed out"));
    });

    request.on("error", reject);

    if (body && body.length) request.write(body);
    request.end();
  });
}

function registerWpFetchIpc({ secureHandle }) {
  if (typeof secureHandle !== "function") {
    throw new Error("registerWpFetchIpc requires secureHandle");
  }

  secureHandle("wp:fetch", async (_event, payload = {}) => {
    let url;
    try {
      url = new URL(payload.url);
    } catch {
      throw new Error("Invalid WordPress request URL");
    }

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Unsupported WordPress request protocol");
    }

    if (!isLocalWpHost(url.hostname)) {
      throw new Error("WordPress proxy is limited to local development hosts");
    }

    if (url.username || url.password) {
      throw new Error("Credentials in WordPress URLs are not allowed");
    }

    const timeout = Number(payload.timeout);
    const options = {
      method: String(payload.method || "GET").toUpperCase(),
      headers: normalizeHeaders(payload.headers),
      timeout:
        Number.isFinite(timeout) && timeout > 0
          ? Math.min(timeout, 60000)
          : DEFAULT_TIMEOUT_MS,
      // Laragon's self-signed certificate is the reason site.test often works
      // over HTTP only. Never disable verification for public hosts: the host
      // check above already restricts this path to local development names.
      rejectUnauthorized: false,
      __redirectsLeft: 5,
    };

    const body = payload.bodyBase64
      ? Buffer.from(String(payload.bodyBase64), "base64")
      : undefined;

    if (body && body.length && !options.headers["content-length"]) {
      options.headers["content-length"] = String(body.length);
    }

    return requestOnce(url, options, body);
  });
}

module.exports = {
  isLocalWpHost,
  registerWpFetchIpc,
};
