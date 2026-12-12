import { plans } from "@/constants/plans";
import { electronApi } from "@/utils/electronApi";

// -----------------------------------------------------------------------------
// The license key, the instance id, the Lemon Squeezy calls and the encrypted
// storage all live in the Electron main process (desktop/utils/license.cjs).
// This module only receives a sanitized summary and maps variantId -> plan.
//
// Web build: Free plan only. There is no bridge, so nothing can be activated.
// -----------------------------------------------------------------------------

const LEGACY_STORAGE_KEY = "infinitely:license";
const LEMON_API_URL = "https://api.lemonsqueezy.com/v1/licenses";

let verifiedPlan = null;
let verifiedLicense = null;
let displayLicense = null;

const getBridge = () => electronApi?.license ?? null;

const cleanIpcError = (error) => {
  const message = String(error?.message || error || "");
  const cleaned = message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
  return new Error(cleaned || "License request failed.");
};

const call = async (fn) => {
  try {
    return await fn();
  } catch (error) {
    throw cleanIpcError(error);
  }
};

const freePlan = () => plans.find((plan) => plan.slug === "free") || plans[0];

const planFromVariant = (variantId) => {
  if (variantId == null) {
    throw new Error("Lemon Squeezy did not return a variant ID.");
  }
  const plan = plans.find(
    (item) =>
      item.lemonSqueezyVariantId != null &&
      String(item.lemonSqueezyVariantId) === String(variantId),
  );
  if (!plan) {
    throw new Error("This license does not belong to a supported Infinitely Studio plan.");
  }
  return plan;
};

// Shape kept compatible with ActivateLicenseDialog, which reads licenseKey / instanceId.
// licenseKey here is only a masked hint, never the real key.
const toViewModel = (pub, plan) => ({
  ...pub,
  licenseKey: `••••••••${pub.keyHint ?? ""}`,
  instanceId: "managed-by-desktop",
  planSlug: plan?.slug ?? null,
});

const reset = () => {
  verifiedPlan = null;
  verifiedLicense = null;
  displayLicense = null;
};

// Older builds fell back to localStorage and kept the plaintext key there.
// Remove it, and free the seat on Lemon Squeezy so the customer is not locked out.
async function purgeLegacyLocalStorageLicense() {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return;
    localStorage.removeItem(LEGACY_STORAGE_KEY);

    const legacy = JSON.parse(raw);
    if (legacy?.licenseKey && legacy?.instanceId) {
      await fetch(`${LEMON_API_URL}/deactivate`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          license_key: String(legacy.licenseKey),
          instance_id: String(legacy.instanceId),
        }).toString(),
      }).catch(() => {});
    }
  } catch {}
}

function applyValidResult(result) {
  const plan = planFromVariant(result.license.variantId);
  const viewModel = toViewModel(result.license, plan);
  verifiedPlan = plan;
  verifiedLicense = viewModel;
  displayLicense = viewModel;
  return { plan, viewModel };
}

export async function initLicenseState() {
  const bridge = getBridge();
  if (!bridge) {
    reset();
    return;
  }

  await purgeLegacyLocalStorageLicense();

  try {
    const { license } = await call(() => bridge.status());
    if (!license) {
      reset();
      return;
    }
    // Display only. It grants nothing until the server validates it below.
    displayLicense = toViewModel(license, null);
  } catch {
    reset();
    return;
  }

  try {
    const result = await call(() => bridge.validate());
    if (result.valid) {
      applyValidResult(result);
    } else {
      reset();
    }
  } catch (error) {
    console.warn("License validation failed (offline or error). Paid features disabled.", error);
    verifiedPlan = null;
    verifiedLicense = null;
  }
}

export async function activateLicense(licenseKey) {
  const bridge = getBridge();
  if (!bridge) {
    throw new Error("Licenses can only be activated in the Infinitely Studio desktop app.");
  }

  const key = String(licenseKey || "").trim();
  if (!key) throw new Error("Please enter your license key.");

  const { license } = await call(() => bridge.activate(key));

  let plan;
  try {
    plan = planFromVariant(license.variantId);
  } catch (error) {
    try {
      await bridge.deactivate();
    } catch {}
    reset();
    throw error;
  }

  const viewModel = toViewModel(license, plan);
  verifiedPlan = plan;
  verifiedLicense = viewModel;
  displayLicense = viewModel;

  return { success: true, license: viewModel, plan };
}

export function getLicense() {
  return verifiedLicense || displayLicense;
}

export function getCurrentPlan() {
  if (verifiedPlan) return verifiedPlan;
  return freePlan();
}

export async function validateLicense() {
  const bridge = getBridge();
  if (!bridge) {
    reset();
    return { valid: false, reason: "not_activated", plan: getCurrentPlan() };
  }

  let result;
  try {
    result = await call(() => bridge.validate());
  } catch (error) {
    verifiedPlan = null;
    verifiedLicense = null;
    throw error;
  }

  if (!result.valid) {
    reset();
    return { valid: false, reason: result.reason || "invalid_license", plan: getCurrentPlan() };
  }

  try {
    const { plan, viewModel } = applyValidResult(result);
    return { valid: true, license: viewModel, plan };
  } catch (error) {
    verifiedPlan = null;
    verifiedLicense = null;
    throw error;
  }
}

export async function deactivateLicense() {
  const bridge = getBridge();
  if (!bridge) {
    reset();
    return { success: true, alreadyDeactivated: true };
  }

  const result = await call(() => bridge.deactivate());
  reset();
  return result;
}

// Kept for compatibility. The stored license now lives in the main process, so
// "clear" means: drop it there too (best-effort server deactivation) and reset state.
export async function clearLocalLicense() {
  const bridge = getBridge();
  try {
    await bridge?.deactivate();
  } catch {}
  reset();
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {}
}
