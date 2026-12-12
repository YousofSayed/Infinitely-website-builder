// Verifies the loopback HTTP/HTTPS MCP transports used by the desktop app.
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import fs from "node:fs";
import { get as httpsGet } from "node:https";
import os from "node:os";
import path from "node:path";
import {
  ensureLocalTlsCredentials,
  startHttpMcpServer,
} from "../src/http.js";

function httpsStatus(url) {
  return new Promise((resolve, reject) => {
    const request = httpsGet(url, { rejectUnauthorized: false }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    request.once("error", reject);
  });
}

function rpc(url, token, id, method, params = {}) {
  return fetch(`${url}${url.includes("?") ? "&" : "?"}token=${token}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
}

const runtime = await startHttpMcpServer({ token: "test-token-123" });

try {
  const base = runtime.url.split("?")[0];

  const denied = await fetch(base);
  assert.equal(denied.status, 401, "Missing token was not rejected.");
  assert.match(
    denied.headers.get("www-authenticate") ?? "",
    /^Bearer\b/,
    "401 did not advertise Bearer authentication.",
  );

  const badOrigin = await fetch(`${base}?token=${runtime.token}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "tools/list", params: {} }),
  });
  assert.equal(badOrigin.status, 403, "Foreign Origin was not rejected.");

  const badContentType = await fetch(`${base}?token=${runtime.token}`, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "{}",
  });
  assert.equal(badContentType.status, 415, "Non-JSON Content-Type was not rejected.");

  const initResponse = await rpc(base, runtime.token, 1, "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "http-test", version: "1.0.0" },
  });
  assert.equal(initResponse.status, 200, `initialize HTTP ${initResponse.status}`);
  const init = await initResponse.json();
  assert.equal(init.result?.serverInfo?.name, "infinitely-local-mcp");
  assert.match(init.result?.protocolVersion ?? "", /^2025-/);

  const toolsResponse = await rpc(base, runtime.token, 2, "tools/list", {});
  assert.equal(toolsResponse.status, 200, `tools/list HTTP ${toolsResponse.status}`);
  const tools = await toolsResponse.json();
  const names = (tools.result?.tools ?? []).map((tool) => tool.name);
  assert(names.includes("inf_open_project"), "HTTP transport did not expose inf_open_project.");

  const publicRuntime = await startHttpMcpServer({
    token: "public-token-123",
    publicMode: true,
  });
  try {
    const publicBase = publicRuntime.url.split("?")[0];
    const cloudConnector = await fetch(`${publicBase}?token=${publicRuntime.token}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Origin: "https://remote-client.example",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/list",
        params: {},
      }),
    });
    assert.equal(
      cloudConnector.status,
      200,
      "Public mode rejected a cloud connector with a valid token.",
    );

    const noToken = await fetch(publicBase, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://remote-client.example",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/list", params: {} }),
    });
    assert.equal(noToken.status, 401, "Public mode accepted an unauthenticated request.");

    const preflight = await fetch(publicBase, {
      method: "OPTIONS",
      headers: {
        Origin: "https://remote-client.example",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(preflight.status, 204, "Public mode rejected a browser preflight.");
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "https://remote-client.example",
      "Preflight did not allow the HTTPS client origin.",
    );
  } finally {
    await publicRuntime.close();
  }

  const tlsDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-mcp-tls-"));
  try {
    const credentials = ensureLocalTlsCredentials({ directory: tlsDirectory });
    const tlsRuntime = await startHttpMcpServer({
      token: "local-https-token-123",
      tls: { key: credentials.key, cert: credentials.cert },
    });
    const tlsBase = tlsRuntime.url.split("?")[0];

    assert.match(
      tlsRuntime.url,
      /^https:\/\/localhost:\d+\/mcp\?token=/,
      "Local HTTPS listener did not advertise the localhost HTTPS URL.",
    );
    assert.equal(
      new X509Certificate(credentials.cert).ca,
      false,
      "Local HTTPS certificate must be a leaf, not a CA.",
    );
    assert.equal(
      await httpsStatus(tlsBase),
      401,
      "Local HTTPS listener did not enforce the token gate.",
    );

    const reused = ensureLocalTlsCredentials({ directory: tlsDirectory });
    assert.equal(
      reused.fingerprint,
      credentials.fingerprint,
      "Local HTTPS certificate fingerprint changed across starts.",
    );
    await tlsRuntime.close();
  } finally {
    fs.rmSync(tlsDirectory, { recursive: true, force: true });
  }

  console.log(
    "OK: loopback HTTP/HTTPS MCP transport (token gate, local origins, public HTTPS origins, stable self-signed local HTTPS, initialize + tools/list).",
  );
} finally {
  await runtime.close();
}
