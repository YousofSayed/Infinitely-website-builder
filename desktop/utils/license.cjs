const { app, safeStorage, net } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const os = require("node:os");
const { secureHandle } = require("./ipc-security.cjs");

const API_URL = "https://api.lemonsqueezy.com/v1/licenses";
const LICENSE_FILE = "license.enc";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_KEY_LENGTH = 200;

// The full record (including the license key) lives ONLY in this process.
// The renderer only ever receives toPublic(...), which has no key and no instance id.
let cached = null;
let loaded = false;

const licensePath = () => path.join(app.getPath("userData"), LICENSE_FILE);

// Shown in the Lemon Squeezy dashboard as the activation's name, e.g.
//   "Infinitely Studio - YOUSEF-PC (Windows) #a1b2c3d4"
// It is only a label so you can recognise devices. Nothing is enforced with it:
// validate() uses the stored instance id, and the real limit is the activation
// limit set on the Lemon Squeezy product/variant.
// The hash is stable across reinstalls (computer name + OS user + platform + arch).
function getDeviceLabel() {
  let host = "";
  let user = "";
  try {
    host = os.hostname() || "";
  } catch {}
  try {
    user = os.userInfo().username || "";
  } catch {}

  const fingerprint = crypto
    .createHash("sha256")
    .update([host, user, process.platform, process.arch].join("|"))
    .digest("hex")
    .slice(0, 8);

  const cleanHost = host.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 40) || "device";
  const platform = { win32: "Windows", darwin: "macOS", linux: "Linux" }[process.platform] ?? process.platform;

  return `${cleanHost} (${platform}) #${fingerprint}`;
}

function readStored() {
  if (loaded) return cached;
  loaded = true;
  try {
    if (!fs.existsSync(licensePath()) || !safeStorage.isEncryptionAvailable()) {
      cached = null;
      return cached;
    }
    const raw = safeStorage.decryptString(fs.readFileSync(licensePath()));
    const parsed = JSON.parse(raw);
    cached = parsed?.licenseKey && parsed?.instanceId ? parsed : null;
  } catch (error) {
    console.warn("[License] Could not read or decrypt license:", error);
    cached = null;
  }
  return cached;
}

function writeStored(record) {
  cached = record;
  loaded = true;

  if (!record) {
    try {
      fs.rmSync(licensePath(), { force: true });
    } catch {}
    return;
  }

  if (!safeStorage.isEncryptionAvailable()) {
    // Never fall back to plaintext on disk. The license then lasts for this session only.
    console.warn("[License] Secure storage unavailable; license kept in memory only.");
    return;
  }

  fs.writeFileSync(licensePath(), safeStorage.encryptString(JSON.stringify(record)));
}

async function postLicenseRequest(action, values) {
  const body = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value != null) body.set(key, String(value));
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const doFetch = typeof net?.fetch === "function" ? net.fetch.bind(net) : fetch;
    const response = await doFetch(`${API_URL}/${action}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {}

    if (!data || typeof data !== "object") {
      throw new Error(`Lemon Squeezy returned an unreadable response (HTTP ${response.status}).`);
    }
    return data;
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("The license server timed out.");
    throw new Error(error?.message || "Unable to connect to Lemon Squeezy.");
  } finally {
    clearTimeout(timer);
  }
}

function buildRecord(base, result) {
  const now = new Date().toISOString();
  return {
    ...base,
    variantId: String(result.meta.variant_id),
    productName: result.meta?.product_name ?? null,
    variantName: result.meta?.variant_name ?? null,
    customerEmail: result.meta?.customer_email ?? null,
    status: result.license_key?.status ?? "active",
    expiresAt: result.license_key?.expires_at ?? null,
    activationLimit: result.license_key?.activation_limit ?? null,
    activationUsage: result.license_key?.activation_usage ?? null,
    createdAt: result.license_key?.created_at ?? null,
    lastValidatedAt: now,
  };
}

function toPublic(record) {
  if (!record) return null;
  return {
    keyHint: String(record.licenseKey).slice(-4),
    variantId: record.variantId,
    productName: record.productName,
    variantName: record.variantName,
    customerEmail: record.customerEmail,
    status: record.status,
    expiresAt: record.expiresAt,
    activationLimit: record.activationLimit,
    activationUsage: record.activationUsage,
    createdAt: record.createdAt,
    activatedAt: record.activatedAt ?? null,
    lastValidatedAt: record.lastValidatedAt,
  };
}

async function activate(rawKey) {
  const key = typeof rawKey === "string" ? rawKey.trim() : "";
  if (!key) throw new Error("Please enter your license key.");
  if (key.length > MAX_KEY_LENGTH) throw new Error("That license key is not valid.");

  if (readStored()) {
    throw new Error("A license is already activated. Validate or deactivate it first.");
  }

  const result = await postLicenseRequest("activate", {
    license_key: key,
    instance_name: `Infinitely Studio - ${getDeviceLabel()}`,
  });

  if (!result.activated || !result.instance?.id) {
    throw new Error(result.error || "License activation failed.");
  }

  if (!result.meta?.variant_id) {
    try {
      await postLicenseRequest("deactivate", { license_key: key, instance_id: result.instance.id });
    } catch {}
    throw new Error("Lemon Squeezy did not return a variant ID.");
  }

  const record = buildRecord(
    {
      licenseKey: key,
      instanceId: result.instance.id,
      activatedAt: new Date().toISOString(),
    },
    result,
  );

  writeStored(record);
  return { activated: true, license: toPublic(record) };
}

async function validate() {
  const stored = readStored();
  if (!stored) return { valid: false, reason: "not_activated" };

  // Network failures throw on purpose: the renderer treats "could not verify" as Free.
  const result = await postLicenseRequest("validate", {
    license_key: stored.licenseKey,
    instance_id: stored.instanceId,
  });

  if (!result.valid) {
    writeStored(null);
    return { valid: false, reason: result.error || "invalid_license" };
  }

  if (!result.meta?.variant_id) {
    throw new Error("Lemon Squeezy did not return a variant ID.");
  }

  const record = buildRecord(stored, result);
  writeStored(record);
  return { valid: true, license: toPublic(record) };
}

async function deactivate() {
  const stored = readStored();
  if (!stored) return { success: true, alreadyDeactivated: true };

  try {
    await postLicenseRequest("deactivate", {
      license_key: stored.licenseKey,
      instance_id: stored.instanceId,
    });
  } catch (error) {
    console.warn("[License] Deactivation API failed, clearing locally anyway.", error);
  }

  writeStored(null);
  return { success: true };
}

function registerLicenseIpc() {
  secureHandle("license:status", () => ({ license: toPublic(readStored()) }));
  secureHandle("license:activate", (_event, key) => activate(key));
  secureHandle("license:validate", () => validate());
  secureHandle("license:deactivate", () => deactivate());
}

module.exports = { registerLicenseIpc };
