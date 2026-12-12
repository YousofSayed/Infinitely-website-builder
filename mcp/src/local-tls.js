// Loopback-only TLS material for the optional local HTTPS MCP listener.
// The certificate is self-signed and never leaves this machine. It is kept in
// userData so its fingerprint stays stable across app restarts; local clients
// still need to trust it explicitly.

import { createPublicKey, X509Certificate } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import selfsigned from "selfsigned";

const KEY_FILE = "mcp-local.key.pem";
const CERT_FILE = "mcp-local.crt.pem";
const VALID_DAYS = 365;

function certificateFingerprint(x509) {
  return x509.fingerprint.replace(/:/g, "").toLowerCase();
}

function spkiOfKey(privateKeyPem) {
  return createPublicKey(privateKeyPem)
    .export({ type: "spki", format: "der" })
    .toString("base64");
}

function usableCredentials(keyPem, certPem) {
  if (!keyPem || !certPem) return null;

  try {
    const x509 = new X509Certificate(certPem);
    const now = new Date();
    if (now < new Date(x509.validFrom) || now > new Date(x509.validTo)) return null;
    // Older builds issued a CA:TRUE leaf; regenerate it as a proper server leaf.
    if (x509.ca) return null;

    const san = String(x509.subjectAltName ?? "").toLowerCase();
    if (!san.includes("dns:localhost") || !san.includes("127.0.0.1")) return null;

    const keySpki = spkiOfKey(keyPem);
    const certSpki = x509.publicKey.export({ type: "spki", format: "der" }).toString("base64");
    if (keySpki !== certSpki) return null;

    return {
      key: keyPem,
      cert: certPem,
      fingerprint: certificateFingerprint(x509),
    };
  } catch {
    return null;
  }
}

function generateCredentials() {
  const pems = selfsigned.generate(
    [
      { name: "commonName", value: "localhost" },
      { name: "organizationName", value: "Infinitely Studio Local MCP" },
    ],
    {
      algorithm: "sha256",
      days: VALID_DAYS,
      keySize: 2048,
      extensions: [
        { name: "basicConstraints", cA: false },
        {
          name: "keyUsage",
          digitalSignature: true,
          keyEncipherment: true,
        },
        { name: "extKeyUsage", serverAuth: true },
        {
          name: "subjectAltName",
          altNames: [
            { type: 2, value: "localhost" },
            { type: 7, ip: "127.0.0.1" },
            { type: 7, ip: "::1" },
          ],
        },
      ],
    },
  );

  return {
    key: pems.private,
    cert: pems.cert,
    fingerprint: certificateFingerprint(new X509Certificate(pems.cert)),
  };
}

export function ensureLocalTlsCredentials({ directory } = {}) {
  if (!directory || typeof directory !== "string") {
    throw new Error("A user-owned directory is required for the local HTTPS certificate.");
  }

  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });

  const keyPath = path.join(directory, KEY_FILE);
  const certPath = path.join(directory, CERT_FILE);

  let existing = null;
  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    existing = usableCredentials(
      fs.readFileSync(keyPath, "utf8"),
      fs.readFileSync(certPath, "utf8"),
    );
  }

  const credentials = existing || generateCredentials();
  if (!existing) {
    fs.writeFileSync(keyPath, credentials.key, { encoding: "utf8", mode: 0o600 });
    fs.writeFileSync(certPath, credentials.cert, { encoding: "utf8", mode: 0o644 });
  }

  return {
    ...credentials,
    keyPath,
    certPath,
    certificate: credentials.cert,
  };
}
