import { buildUserMessage } from "@/ai/attachments";
import { isContextOverflow } from "@/ai/context";
import { electronApi } from "@/utils/electronApi";

// Renderer side of the AI bridge. API keys never come back from the desktop app; this module can
// only store/delete them and ask "is one saved?". All model calls are made by the desktop app.

const getAi = () => electronApi?.ai ?? null;

export const PROVIDERS = [
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Anthropic (Claude)" },
  { id: "openrouter", name: "OpenRouter" },
  { id: "google", name: "Google (Gemini)" },
  { id: "groq", name: "Groq" },
  { id: "xai", name: "xAI (Grok)" },
  { id: "deepseek", name: "DeepSeek" },
  { id: "nvidia", name: "NVIDIA (NIM)" },
  { id: "opencode", name: "OpenCode (Zen / Console)" },
  { id: "opencode-cli", name: "OpenCode CLI (local)" },
  { id: "cerebras", name: "Cerebras" },
  { id: "ollama", name: "Ollama (local)" },
];

// Short, factual setup notes surfaced in AI Preferences. Pricing claims here are limited to
// what the providers publish; free tiers can change and are always governed by the provider.
export const PROVIDER_SETUP_NOTES = {
  "opencode-cli":
    "Install once with npm install -g @opencode/cli, then run opencode auth login and choose OpenCode. Every model that opencode models reports is listed here, free or paid. If Windows cannot find the command, set OPENCODE_BIN to the full path of opencode.cmd. Free IDs such as big-pickle are limited-time; paid models need credits at opencode.ai/console and the app tells you when one asks for payment.",
  opencode:
    "Hosted OpenCode Console endpoint. Its free models are hidden here because they are reserved for the OpenCode client; choose OpenCode CLI to use those free IDs.",
  openrouter:
    "Free OpenRouter variants are marked (free) in the model picker, including baidu/ernie-5.5-flash-preview:free and openrouter/free. Free requests are capped at 20 RPM and 50/day below 10 credits, or 1,000/day at 10+ credits (UTC reset); extra keys do not raise the cap. Direct Baidu Qianfan is not a free API.",
  cerebras:
    "Cerebras uses OpenAI-compatible endpoints. New accounts get a one-time $5 trial credit for 30 days after adding a verified payment method; it is not a permanent free tier.",
  google:
    "Gemini free-tier availability and limits depend on the account and region. Check Google AI Studio if a model is rejected.",
  groq:
    "Groq has a Free Plan with per-model request and token limits. Check the Groq dashboard for current limits on your key.",
  nvidia:
    "NVIDIA offers free serverless access for development under its API Trial Terms, not unlimited production access. Models requiring Public API Endpoints access are hidden automatically.",
  ollama: "Local Ollama models have no provider fee; your hardware sets the practical limit.",
};

// Keep these in sync with desktop/utils/ai/providerOptions.cjs.
export const CUSTOM_BASE_PROVIDERS = new Set(["ollama", "nvidia", "opencode"]);
export const OPTIONAL_KEY_PROVIDERS = new Set(["ollama", "opencode", "opencode-cli"]);
export const DEFAULT_BASE_URLS = {
  ollama: "http://localhost:11434",
  nvidia: "https://integrate.api.nvidia.com/v1",
  opencode: "https://opencode.ai/inference/openai/v1",
};

// A provider is usable when it has a key or a server address (local servers have no key).
// The OpenCode CLI provider is a local bridge: it needs no stored credential because the
// CLI owns its own authentication.
export const isProviderConfigured = (id, value) =>
  id === "opencode-cli" || Boolean(value?.hasKey || value?.baseUrl);

export const isAiAvailable = () => getAi() !== null;

// Explains exactly why AI is unavailable, so a desktop user is never told "use the desktop app".
export function aiUnavailableMessage() {
  if (getAi()) return "";
  const inElectron = typeof navigator !== "undefined" && /Electron\//.test(navigator.userAgent);
  const hasBridge = typeof window !== "undefined" && Boolean(window.electron);
  if (!inElectron) return "AI runs in the Infinitely Studio desktop app, where your API keys are stored encrypted and never exposed to the page.";
  if (!hasBridge) return "The desktop app did not expose its bridge to this page. Either the page address is not in the trusted list (desktop/preload.cjs and desktop/utils/ipc-security.cjs) or preload.cjs failed to load. Check the terminal where Electron runs for a preload error.";
  if (!electronApi) return "The desktop bridge was already claimed by another file. Only src/utils/electronApi.js may call window.electron.claim().";
  return "This desktop app is running an old preload.cjs without AI support. Replace desktop/preload.cjs and desktop/main-process.cjs, add the desktop/utils/ai folder, then quit Electron completely and start it again.";
}

const need = () => {
  const ai = getAi();
  if (!ai) throw new Error(aiUnavailableMessage());
  return ai;
};

export const getKeyStatus = () => need().keys.status();
export const saveKey = (provider, payload) => need().keys.set(provider, payload);
export const removeKey = (provider) => need().keys.remove(provider);
export const listModels = (provider) => need().models.list(provider);
// NVIDIA's catalog contains models the account cannot call. This filtered version is what the UI uses.
export const listAvailableModels = (provider) => need().models.available(provider);

// Provider errors can be long and full of internal wording. Show one short,
// useful line; context errors are handled automatically by the agent before they
// reach the UI, so this is only the final fallback.
export function friendlyAiError(error) {
  const raw = String(error?.message || error || "AI request failed");
  if (isContextOverflow(raw))
    return "The model's context window filled up. Older context was compacted and the request was retried.";
  return raw.length > 260 ? `${raw.slice(0, 257)}…` : raw;
}

export function createClient(signal) {
  return {
    async chat(params, onEvent) {
      const api = need();
      const requestId = crypto.randomUUID();
      const abort = () => api.abort(requestId);
      signal?.addEventListener("abort", abort, { once: true });
      try {
        return await api.chat({ ...params, requestId }, onEvent);
      } catch (error) {
        // Electron wraps rejected IPC handlers with "Error invoking remote method ...". Show the
        // provider's actual message instead of that internal noise.
        const raw = String(error?.message || error);
        const match = raw.match(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?([\s\S]*)$/);
        throw new Error(match ? match[1] : raw);
      } finally {
        signal?.removeEventListener("abort", abort);
      }
    },
  };
}

// Older builds kept keys in localStorage as "<provider>-<projectId>". Move them into the encrypted
// vault once, then delete every copy so scripts running in the page can no longer read them.
export async function migrateLegacyKeys() {
  const ai = getAi();
  if (!ai) return { moved: 0, removed: 0 };
  const pattern = /^(openai|google|anthropic|openrouter|groq|ollama|xai|deepseek|nvidia|opencode|cerebras)-\d+$/;
  let status;
  try {
    status = (await ai.keys.status()).providers;
  } catch {
    return { moved: 0, removed: 0 };
  }
  let moved = 0;
  let removed = 0;
  for (const key of Object.keys(localStorage)) {
    const match = key.match(pattern);
    if (!match) continue;
    const provider = match[1];
    const value = localStorage.getItem(key);
    if (value && provider !== "ollama" && !status[provider]?.hasKey) {
      try {
        await ai.keys.set(provider, { apiKey: value });
        status[provider] = { hasKey: true };
        moved++;
      } catch {
        continue; // keep it if saving failed, so the user does not lose the key
      }
    }
    localStorage.removeItem(key);
    removed++;
  }
  return { moved, removed };
}
