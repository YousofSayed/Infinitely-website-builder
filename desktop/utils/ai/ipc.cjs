"use strict";
const { secureHandle, secureOn } = require("../ipc-security.cjs");
const vault = require("./vault.cjs");
const { streamChat, listModels, listModelsWithAccess, clearModelAccessCache } = require("./providers.cjs");
const skills = require("./skills.cjs");
const webSearch = require("./webSearch.cjs");

const MAX_PAYLOAD_BYTES = 40 * 1024 * 1024; // attachments are base64
const MAX_MESSAGES = 400;
const MAX_TOOLS = 80;

// requestId -> { controller, sender }
const active = new Map();

function assertChatParams(params) {
  if (!params || typeof params !== "object") throw new Error("Invalid AI request");
  if (typeof params.requestId !== "string" || !params.requestId || params.requestId.length > 100) {
    throw new Error("Invalid request id");
  }
  if (!vault.PROVIDERS.includes(params.provider)) throw new Error("Unknown provider");
  if (typeof params.model !== "string" || !params.model || params.model.length > 200) throw new Error("Invalid model");
  if (!Array.isArray(params.messages) || params.messages.length === 0 || params.messages.length > MAX_MESSAGES) {
    throw new Error("Invalid messages");
  }
  if (params.tools != null && (!Array.isArray(params.tools) || params.tools.length > MAX_TOOLS)) {
    throw new Error("Invalid tools");
  }
  if (JSON.stringify(params).length > MAX_PAYLOAD_BYTES) throw new Error("The request is too large to send.");
}

function registerAiIpc() {
  secureHandle("ai:keys:status", () => vault.status());
  secureHandle("ai:keys:set", (_event, provider, payload) => {
    const result = vault.set(provider, payload);
    clearModelAccessCache(); // a new key may have different model access
    return result;
  });
  secureHandle("ai:keys:delete", (_event, provider) => vault.remove(provider));

  // Skills (Markdown files the user uploads or writes). Stored in the main process.
  secureHandle("ai:skills:list", () => skills.list());
  secureHandle("ai:skills:get", (_event, name) => skills.get(String(name)));
  secureHandle("ai:skills:save", (_event, spec) => skills.save(spec));
  secureHandle("ai:skills:import", (_event, text, fileName) => skills.importMarkdown(String(text ?? ""), String(fileName ?? "")));
  secureHandle("ai:skills:remove", (_event, name) => skills.remove(String(name)));
  secureHandle("ai:skills:enable", (_event, name, enabled) => skills.setEnabled(String(name), Boolean(enabled)));

  secureHandle("ai:models", async (_event, provider) => {
    const credentials = vault.getCredentials(provider);
    return listModels({ provider, apiKey: credentials.apiKey, baseUrl: credentials.baseUrl });
  });

  // Returns { models, notice }. For NVIDIA this hides models the key cannot actually call.
  secureHandle("ai:models:available", async (_event, provider) => {
    const credentials = vault.getCredentials(provider);
    return listModelsWithAccess({ provider, apiKey: credentials.apiKey, baseUrl: credentials.baseUrl });
  });

  // Web research for AI tools. The renderer only receives titles, URLs and text;
  // all network access and URL validation stay in the main process.
  secureHandle("ai:web:search", async (_event, params) => {
    const input = params && typeof params === "object" ? params : {};
    return webSearch.search({
      query: input.query,
      limit: input.limit,
      baseUrl: typeof input.baseUrl === "string" ? input.baseUrl.slice(0, 300) : "",
    });
  });

  secureHandle("ai:web:fetch", async (_event, params) => {
    const input = params && typeof params === "object" ? params : {};
    return webSearch.fetchWebPage({ url: input.url });
  });

  secureHandle("ai:chat", async (event, params) => {
    assertChatParams(params);
    if (active.has(params.requestId)) throw new Error("This request id is already running");

    const credentials = vault.getCredentials(params.provider);
    const controller = new AbortController();
    active.set(params.requestId, { controller, sender: event.sender });

    const onEvent = (payload) => {
      if (event.sender.isDestroyed()) {
        controller.abort();
        return;
      }
      event.sender.send("ai:event", { requestId: params.requestId, event: payload });
    };

    try {
      const result = await streamChat({
        provider: params.provider,
        model: params.model,
        system: typeof params.system === "string" ? params.system : "",
        messages: params.messages,
        tools: params.tools || [],
        maxTokens: Number.isFinite(params.maxTokens) ? params.maxTokens : undefined,
        temperature: typeof params.temperature === "number" ? params.temperature : undefined,
        think: Boolean(params.think),
        apiKey: credentials.apiKey,
        baseUrl: credentials.baseUrl,
        signal: controller.signal,
        onEvent,
      });
      return result;
    } catch (error) {
      if (error?.aborted || controller.signal.aborted) {
        return { text: "", toolCalls: [], stopReason: "aborted", usage: null, providerData: null };
      }
      // Never include the key in an error message.
      const message = String(error?.message || "AI request failed").split(credentials.apiKey || "\u0000").join("***");
      throw new Error(message);
    } finally {
      active.delete(params.requestId);
    }
  });

  secureOn("ai:abort", (event, requestId) => {
    const entry = active.get(requestId);
    if (entry && entry.sender === event.sender) entry.controller.abort();
  });
}

module.exports = { registerAiIpc };
