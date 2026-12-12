"use strict";

// Provider clients that run in the Electron main process, so API keys never reach the renderer.
//
// Internal message format (renderer <-> main):
//   { role: "user",      content: string | Part[] }           Part = {type:"text",text} | {type:"image",mediaType,data} | {type:"file",mediaType,data,name}
//   { role: "assistant", content: string, toolCalls?: [{id,name,args}], providerData?: object }
//   { role: "tool",      toolCallId, name, content: string }
//
// streamChat() resolves to:
//   { text, toolCalls: [{id,name,args,argsError?}], stopReason: "end"|"length"|"tool_use"|"refusal", usage, providerData }

let electron = null;
try {
  const loaded = require("electron");
  if (loaded && typeof loaded === "object") electron = loaded;
} catch {}

const defaultFetch = (...args) =>
  electron?.net?.fetch ? electron.net.fetch(...args) : fetch(...args);

const { CUSTOM_BASE_PROVIDERS, OPTIONAL_KEY_PROVIDERS } = require("./providerOptions.cjs");
const opencodeCli = require("./opencodeCli.cjs");

const OPENAI_COMPAT = {
  openai: { base: "https://api.openai.com/v1", maxParam: "max_completion_tokens", sendTemperature: false },
  groq: { base: "https://api.groq.com/openai/v1", maxParam: "max_tokens", sendTemperature: true },
  xai: { base: "https://api.x.ai/v1", maxParam: "max_tokens", sendTemperature: true },
  deepseek: { base: "https://api.deepseek.com/v1", maxParam: "max_tokens", sendTemperature: true },
  // NVIDIA NIM (build.nvidia.com) - OpenAI-compatible Chat Completions API.
  nvidia: { base: "https://integrate.api.nvidia.com/v1", maxParam: "max_tokens", sendTemperature: true },
  // Cerebras: chat at /v1, public catalog at /public/v1 (no key needed for the catalog).
  cerebras: {
    base: "https://api.cerebras.ai/v1",
    modelsBase: "https://api.cerebras.ai/public/v1",
    maxParam: "max_completion_tokens",
    sendTemperature: true,
  },
  // OpenCode Console/Zen gateway. Chat lives under /openai/v1, the model catalog under /v1.
  opencode: {
    base: "https://opencode.ai/inference/openai/v1",
    modelsBase: "https://opencode.ai/inference/v1",
    maxParam: "max_tokens",
    sendTemperature: true,
  },
  // OpenRouter is OpenAI-compatible. The two optional headers only identify the app in their dashboard.
  openrouter: {
    base: "https://openrouter.ai/api/v1",
    maxParam: "max_tokens",
    sendTemperature: true,
    headers: { "HTTP-Referer": "https://infinitely.pages.dev", "X-Title": "Infinitely Studio" },
  },
  ollama: { base: "http://localhost:11434/v1", maxParam: "max_tokens", sendTemperature: true, noKey: true },
};
const ANTHROPIC_BASE = "https://api.anthropic.com";
const GOOGLE_BASE = "https://generativelanguage.googleapis.com";

// Custom addresses are stored without a trailing slash. Gateways may serve /models from a
// different path than /chat/completions, so resolve both from the same configuration.
function resolveBase(provider, config, baseUrl) {
  const custom = CUSTOM_BASE_PROVIDERS.has(provider) && baseUrl ? String(baseUrl).replace(/\/+$/, "") : "";
  if (provider === "ollama") {
    const root = custom || "http://localhost:11434";
    return { chatBase: custom ? `${root}/v1` : config.base, modelsUrl: `${root}/api/tags` };
  }
  const chatBase = custom || config.base;
  const modelsBase = custom || config.modelsBase || config.base;
  return { chatBase, modelsUrl: `${modelsBase}/models` };
}

const IDLE_TIMEOUT_MS = 120000;
const MAX_RETRIES = 2;
const CONTEXT_OVERFLOW =
  /(?:maximum\s+(?:context\s+)?(?:length|tokens?)|context[_\s-]?length[_\s-]?exceeded|context\s+window\s+(?:is\s+)?full|prompt\s+is\s+too\s+long|input\s+token\s+count|token\s+count\s+exceeds|too\s+many\s+tokens|exceeds\s+the\s+maximum\s+number\s+of\s+tokens|reduce\s+the\s+length\s+of\s+the\s+messages|requested\s+token\s+count)/i;

// Providers report token counts under different names. Keep only the common
// shape and add a total so the UI can show one reliable number.
const usageWithTotal = (usage) => {
  if (!usage) return null;
  const input = Number(usage.input) || 0;
  const output = Number(usage.output) || 0;
  return { input, output, total: Number(usage.total) || input + output };
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true },
    );
  });

function abortError() {
  const error = new Error("Stopped");
  error.name = "AbortError";
  error.aborted = true;
  return error;
}

function genId(prefix = "call") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

async function httpError(res, provider) {
  let text = "";
  try {
    text = (await res.text()).slice(0, 4000);
  } catch {}
  let message = text;
  try {
    const json = JSON.parse(text);
    message = json?.error?.message || json?.error?.type || json?.error || json?.message || text;
    if (typeof message !== "string") message = JSON.stringify(message);
  } catch {}
  message = String(message || res.statusText || "Request failed").slice(0, 600);

  let prefix = `${provider} API error (${res.status})`;
  // The renderer compacts and retries these automatically. Return a short stable
  // phrase instead of the provider's long raw explanation.
  const contextOverflow = CONTEXT_OVERFLOW.test(message);
  let errorCode = "";
  if (contextOverflow) {
    prefix = `${provider}: the conversation is too long for this model`;
    message = "The context window is full. Retrying with a compacted conversation.";
    errorCode = "context-overflow";
  }
  // The raw NVIDIA body contains an internal function UUID and the user's account id. Never show
  // that - explain the account entitlement instead.
  const accountAccess = !contextOverflow && provider === "nvidia" && NVIDIA_ACCOUNT_ACCESS.test(message);
  if (accountAccess) {
    prefix = "NVIDIA: your account can't use this model yet";
    message = "This model is listed by NVIDIA but isn't enabled for your account. Pick another model from the list, or request 'Public API Endpoints' access at build.nvidia.com (help@build.nvidia.com).";
  } else if (res.status === 401 || res.status === 403) {
    prefix = `${provider} rejected the API key (${res.status}). Check it in AI Preferences`;
  } else if (res.status === 404) {
    prefix = `${provider}: model or endpoint not found (404)`;
    if (provider === "nvidia") prefix += " — pick a chat model from the list";
  } else if (res.status === 422) {
    prefix = `${provider}: the request was rejected (422)`;
    if (provider === "nvidia") prefix += " — this model may not support chat; pick a chat model from the list";
  } else if (res.status === 429) {
    prefix = `${provider}: rate limit or quota reached (429)`;
    if (provider === "opencode" && /free usage limit/i.test(message)) {
      prefix = "OpenCode: free models can't be used through the hosted API";
      message = "Free models work only inside the OpenCode client and share a daily cap. Choose the OpenCode CLI provider to use them here, or add credits at opencode.ai/console.";
    }
  }
  const error = new Error(`${prefix}: ${message}`);
  error.status = res.status;
  if (accountAccess) error.code = "account-access";
  if (errorCode) error.code = errorCode;
  return error;
}

function networkError(error, provider, url) {
  const text = String(error?.message || error);
  if (CUSTOM_BASE_PROVIDERS.has(provider) && /ECONNREFUSED|ERR_CONNECTION_REFUSED|fetch failed/i.test(text)) {
    const hint = provider === "ollama" ? "Is Ollama running?" : "Check the server address in AI Preferences.";
    return new Error(`Cannot reach ${provider} at ${new URL(url).origin}. ${hint}`);
  }
  return new Error(`Could not reach ${provider}: ${text}`);
}

async function fetchWithRetry(doFetch, url, init, { provider, signal }) {
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw abortError();
    let res;
    try {
      res = await doFetch(url, { ...init, signal });
    } catch (error) {
      if (signal?.aborted || error?.name === "AbortError") throw abortError();
      if (attempt < MAX_RETRIES) {
        await sleep(600 * (attempt + 1), signal);
        continue;
      }
      throw networkError(error, provider, url);
    }
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers?.get?.("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 10) * 1000 : 800 * (attempt + 1);
      try {
        await res.text();
      } catch {}
      await sleep(wait, signal);
      continue;
    }
    throw await httpError(res, provider);
  }
}

async function* readSSE(body, { signal, idleMs = IDLE_TIMEOUT_MS } = {}) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      if (signal?.aborted) throw abortError();
      let timer;
      const idle = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`The model stopped responding (no data for ${Math.round(idleMs / 1000)}s).`)),
          idleMs,
        );
      });
      let chunk;
      try {
        chunk = await Promise.race([reader.read(), idle]);
      } finally {
        clearTimeout(timer);
      }
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, "\n");
      let index;
      while ((index = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        const data = block
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        if (data) yield data;
      }
    }
    const tail = buffer
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (tail) yield tail;
  } finally {
    try {
      await reader.cancel();
    } catch {}
  }
}

function parseArgs(raw) {
  if (raw && typeof raw === "object") return { args: raw };
  const text = String(raw ?? "").trim();
  if (!text) return { args: {} };
  try {
    return { args: JSON.parse(text) };
  } catch (error) {
    return { args: null, argsError: `Invalid JSON arguments: ${error.message}` };
  }
}

const partsOf = (content) =>
  typeof content === "string" ? [{ type: "text", text: content }] : Array.isArray(content) ? content : [];

const textOf = (content) =>
  partsOf(content)
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n");

// ---------------------------------------------------------------------------
// OpenAI-compatible: openai, groq, xai, deepseek, openrouter, nvidia, cerebras, opencode, ollama
// ---------------------------------------------------------------------------

function toOpenAIMessages(system, messages) {
  const out = [];
  if (system) out.push({ role: "system", content: system });
  for (const message of messages) {
    if (message.role === "user") {
      const parts = partsOf(message.content).map((part) => {
        if (part.type === "image") {
          return { type: "image_url", image_url: { url: `data:${part.mediaType};base64,${part.data}` } };
        }
        if (part.type === "file") {
          return {
            type: "file",
            file: { filename: part.name || "file.pdf", file_data: `data:${part.mediaType};base64,${part.data}` },
          };
        }
        return { type: "text", text: part.text };
      });
      const onlyText = parts.every((part) => part.type === "text");
      out.push({ role: "user", content: onlyText ? parts.map((part) => part.text).join("\n") : parts });
    } else if (message.role === "assistant") {
      const entry = { role: "assistant", content: textOf(message.content) || null };
      if (message.toolCalls?.length) {
        entry.tool_calls = message.toolCalls.map((call) => ({
          id: call.id,
          type: "function",
          function: { name: call.name, arguments: JSON.stringify(call.args ?? {}) },
        }));
      }
      out.push(entry);
    } else if (message.role === "tool") {
      out.push({ role: "tool", tool_call_id: message.toolCallId, content: String(message.content ?? "") });
    }
  }
  return out;
}

async function streamOpenAICompat(args) {
  const { provider, model, system, messages, tools, maxTokens, temperature, apiKey, baseUrl, signal, onEvent, doFetch } = args;
  const config = OPENAI_COMPAT[provider];
  const { chatBase } = resolveBase(provider, config, baseUrl);

  const body = {
    model,
    messages: toOpenAIMessages(system, messages),
    stream: true,
  };
  if (maxTokens) body[config.maxParam] = maxTokens;
  if (temperature != null && config.sendTemperature) body.temperature = temperature;
  if (tools?.length) {
    body.tools = tools.map((tool) => ({
      type: "function",
      function: { name: tool.name, description: tool.description, parameters: tool.parameters },
    }));
  }

  const headers = { "Content-Type": "application/json", Accept: "text/event-stream" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  Object.assign(headers, config.headers || {});

  const res = await fetchWithRetry(doFetch, `${chatBase}/chat/completions`, { method: "POST", headers, body: JSON.stringify(body) }, { provider, signal });

  let text = "";
  const calls = [];
  let finish = null;
  let usage = null;

  for await (const data of readSSE(res.body, { signal })) {
    if (data.trim() === "[DONE]") break;
    let chunk;
    try {
      chunk = JSON.parse(data);
    } catch {
      continue;
    }
    if (chunk.error) throw new Error(`${provider}: ${chunk.error.message || JSON.stringify(chunk.error)}`);
    if (chunk.usage) usage = usageWithTotal({ input: chunk.usage.prompt_tokens, output: chunk.usage.completion_tokens, total: chunk.usage.total_tokens });
    const choice = chunk.choices?.[0];
    if (!choice) continue;
    const delta = choice.delta || choice.message || {};
    if (typeof delta.reasoning_content === "string" && delta.reasoning_content) {
      onEvent?.({ type: "reasoning", delta: delta.reasoning_content });
    }
    if (typeof delta.content === "string" && delta.content) {
      text += delta.content;
      onEvent?.({ type: "text", delta: delta.content });
    }
    for (const call of delta.tool_calls || []) {
      const index = call.index ?? calls.length;
      calls[index] ??= { id: "", name: "", args: "" };
      if (call.id) calls[index].id = call.id;
      if (call.function?.name) calls[index].name = call.function.name;
      const piece = call.function?.arguments;
      if (piece != null) calls[index].args += typeof piece === "string" ? piece : JSON.stringify(piece);
    }
    if (choice.finish_reason) finish = choice.finish_reason;
  }

  const toolCalls = calls.filter(Boolean).map((call) => ({ id: call.id || genId(), name: call.name, ...parseArgs(call.args) }));
  let stopReason = "end";
  if (finish === "length") stopReason = "length";
  else if (toolCalls.length) stopReason = "tool_use";
  else if (finish === "content_filter") stopReason = "refusal";
  return { text, toolCalls, stopReason, usage, providerData: { provider } };
}

// ---------------------------------------------------------------------------
// Anthropic
// ---------------------------------------------------------------------------

function toAnthropicMessages(messages) {
  const out = [];
  const push = (role, blocks) => {
    const last = out[out.length - 1];
    if (last && last.role === role) last.content.push(...blocks);
    else out.push({ role, content: [...blocks] });
  };
  for (const message of messages) {
    if (message.role === "user") {
      const blocks = partsOf(message.content).map((part) => {
        if (part.type === "image") return { type: "image", source: { type: "base64", media_type: part.mediaType, data: part.data } };
        if (part.type === "file" && part.mediaType === "application/pdf") {
          return { type: "document", source: { type: "base64", media_type: "application/pdf", data: part.data } };
        }
        if (part.type === "file") return { type: "text", text: `[Attached file ${part.name || ""} could not be sent to this provider]` };
        return { type: "text", text: part.text };
      });
      push("user", blocks.length ? blocks : [{ type: "text", text: "(empty)" }]);
    } else if (message.role === "assistant") {
      let blocks;
      if (message.providerData?.provider === "anthropic" && Array.isArray(message.providerData.content)) {
        blocks = message.providerData.content;
      } else {
        blocks = [];
        const text = textOf(message.content);
        if (text) blocks.push({ type: "text", text });
        for (const call of message.toolCalls || []) {
          blocks.push({ type: "tool_use", id: call.id, name: call.name, input: call.args ?? {} });
        }
      }
      if (blocks.length) push("assistant", blocks);
    } else if (message.role === "tool") {
      push("user", [{ type: "tool_result", tool_use_id: message.toolCallId, content: String(message.content ?? "") }]);
    }
  }
  return out;
}

async function streamAnthropic(args) {
  const { model, system, messages, tools, maxTokens, temperature, think, apiKey, signal, onEvent, doFetch } = args;
  const body = {
    model,
    max_tokens: maxTokens || 8192,
    stream: true,
    messages: toAnthropicMessages(messages),
  };
  if (system) body.system = system;
  if (tools?.length) {
    body.tools = tools.map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.parameters }));
  }
  if (think) {
    const budget = Math.max(1024, Math.min(8000, Math.floor((body.max_tokens || 8192) / 2)));
    if (body.max_tokens > budget) body.thinking = { type: "enabled", budget_tokens: budget };
  } else if (temperature != null) {
    body.temperature = temperature;
  }

  const res = await fetchWithRetry(
    doFetch,
    `${ANTHROPIC_BASE}/v1/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    },
    { provider: "anthropic", signal },
  );

  const blocks = [];
  let stop = null;
  let usage = { input: 0, output: 0 };
  let text = "";

  for await (const data of readSSE(res.body, { signal })) {
    let event;
    try {
      event = JSON.parse(data);
    } catch {
      continue;
    }
    if (event.type === "error") throw new Error(`anthropic: ${event.error?.message || "stream error"}`);
    if (event.type === "message_start") {
      usage.input = event.message?.usage?.input_tokens ?? 0;
    } else if (event.type === "content_block_start") {
      blocks[event.index] = { ...event.content_block, _json: "", text: event.content_block.text || "", thinking: event.content_block.thinking || "" };
    } else if (event.type === "content_block_delta") {
      const block = blocks[event.index];
      const delta = event.delta || {};
      if (!block) continue;
      if (delta.type === "text_delta") {
        block.text += delta.text;
        text += delta.text;
        onEvent?.({ type: "text", delta: delta.text });
      } else if (delta.type === "input_json_delta") {
        block._json += delta.partial_json || "";
      } else if (delta.type === "thinking_delta") {
        block.thinking += delta.thinking || "";
        onEvent?.({ type: "reasoning", delta: delta.thinking || "" });
      } else if (delta.type === "signature_delta") {
        block.signature = delta.signature;
      }
    } else if (event.type === "message_delta") {
      stop = event.delta?.stop_reason ?? stop;
      usage.output = event.usage?.output_tokens ?? usage.output;
    }
  }

  const content = [];
  const toolCalls = [];
  for (const block of blocks.filter(Boolean)) {
    if (block.type === "text") {
      content.push({ type: "text", text: block.text });
    } else if (block.type === "thinking") {
      content.push({ type: "thinking", thinking: block.thinking, signature: block.signature });
    } else if (block.type === "redacted_thinking") {
      content.push({ type: "redacted_thinking", data: block.data });
    } else if (block.type === "tool_use") {
      const parsed = parseArgs(block._json);
      toolCalls.push({ id: block.id, name: block.name, ...parsed });
      content.push({ type: "tool_use", id: block.id, name: block.name, input: parsed.args ?? {} });
    }
  }

  let stopReason = "end";
  if (stop === "max_tokens") stopReason = "length";
  else if (stop === "tool_use" || toolCalls.length) stopReason = "tool_use";
  else if (stop === "refusal") stopReason = "refusal";
  return { text, toolCalls, stopReason, usage: usageWithTotal(usage), providerData: { provider: "anthropic", content } };
}

// ---------------------------------------------------------------------------
// Google Gemini
// ---------------------------------------------------------------------------

const GEMINI_DROP = new Set(["additionalProperties", "$schema", "default", "examples", "title", "$id", "$ref", "definitions"]);

function toGeminiSchema(schema) {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out = {};
  for (const [key, value] of Object.entries(schema)) {
    if (GEMINI_DROP.has(key)) continue;
    out[key] = key === "properties" && value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).map(([name, prop]) => [name, toGeminiSchema(prop)]))
      : toGeminiSchema(value);
  }
  return out;
}

function toGeminiContents(messages) {
  const out = [];
  const push = (role, parts) => {
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else out.push({ role, parts: [...parts] });
  };
  for (const message of messages) {
    if (message.role === "user") {
      const parts = partsOf(message.content).map((part) => {
        if (part.type === "image" || part.type === "file") return { inlineData: { mimeType: part.mediaType, data: part.data } };
        return { text: part.text };
      });
      push("user", parts.length ? parts : [{ text: "(empty)" }]);
    } else if (message.role === "assistant") {
      let parts;
      if (message.providerData?.provider === "google" && Array.isArray(message.providerData.parts)) {
        parts = message.providerData.parts;
      } else {
        parts = [];
        const text = textOf(message.content);
        if (text) parts.push({ text });
        for (const call of message.toolCalls || []) parts.push({ functionCall: { name: call.name, args: call.args ?? {} } });
      }
      if (parts.length) push("model", parts);
    } else if (message.role === "tool") {
      push("user", [{ functionResponse: { name: message.name, response: { result: String(message.content ?? "") } } }]);
    }
  }
  return out;
}

async function streamGemini(args) {
  const { model, system, messages, tools, maxTokens, temperature, apiKey, signal, onEvent, doFetch } = args;
  const modelId = String(model).replace(/^models\//, "");
  const body = {
    contents: toGeminiContents(messages),
    generationConfig: {},
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (maxTokens) body.generationConfig.maxOutputTokens = maxTokens;
  if (temperature != null) body.generationConfig.temperature = temperature;
  if (tools?.length) {
    body.tools = [
      {
        functionDeclarations: tools.map((tool) => {
          const declaration = { name: tool.name, description: tool.description };
          const hasProps = tool.parameters?.properties && Object.keys(tool.parameters.properties).length > 0;
          if (hasProps) declaration.parameters = toGeminiSchema(tool.parameters);
          return declaration;
        }),
      },
    ];
  }

  const res = await fetchWithRetry(
    doFetch,
    `${GOOGLE_BASE}/v1beta/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    },
    { provider: "google", signal },
  );

  let text = "";
  const parts = [];
  const toolCalls = [];
  let finish = null;
  let usage = null;

  for await (const data of readSSE(res.body, { signal })) {
    let chunk;
    try {
      chunk = JSON.parse(data);
    } catch {
      continue;
    }
    if (chunk.error) throw new Error(`google: ${chunk.error.message || JSON.stringify(chunk.error)}`);
    if (chunk.usageMetadata) usage = usageWithTotal({ input: chunk.usageMetadata.promptTokenCount, output: chunk.usageMetadata.candidatesTokenCount, total: chunk.usageMetadata.totalTokenCount });
    const candidate = chunk.candidates?.[0];
    if (!candidate) {
      if (chunk.promptFeedback?.blockReason) finish = "SAFETY";
      continue;
    }
    for (const part of candidate.content?.parts || []) {
      parts.push(part);
      if (part.functionCall) {
        toolCalls.push({ id: genId(), name: part.functionCall.name, args: part.functionCall.args ?? {} });
      } else if (typeof part.text === "string" && part.text) {
        if (part.thought) onEvent?.({ type: "reasoning", delta: part.text });
        else {
          text += part.text;
          onEvent?.({ type: "text", delta: part.text });
        }
      }
    }
    if (candidate.finishReason) finish = candidate.finishReason;
  }

  let stopReason = "end";
  if (finish === "MAX_TOKENS") stopReason = "length";
  else if (toolCalls.length) stopReason = "tool_use";
  else if (finish === "SAFETY" || finish === "RECITATION" || finish === "PROHIBITED_CONTENT") stopReason = "refusal";
  return { text, toolCalls, stopReason, usage, providerData: { provider: "google", parts } };
}

// ---------------------------------------------------------------------------
// public API
// ---------------------------------------------------------------------------

async function streamChat(args) {
  const { provider } = args;
  const doFetch = args.doFetch || defaultFetch;
  if (!provider) throw new Error("Choose a provider first.");
  if (!args.model) throw new Error("Choose a model first.");
  if (!OPTIONAL_KEY_PROVIDERS.has(provider) && !args.apiKey) throw new Error(`No API key saved for ${provider}. Add one in AI Preferences.`);
  const full = { ...args, doFetch };
  try {
    if (provider === "opencode-cli") return await opencodeCli.streamCliChat(full);
    if (OPENAI_COMPAT[provider]) return await streamOpenAICompat(full);
    if (provider === "anthropic") return await streamAnthropic(full);
    if (provider === "google") return await streamGemini(full);
  } catch (error) {
    // An abort can surface as a DOMException from the response stream; normalise it.
    if (error?.aborted || error?.name === "AbortError" || args.signal?.aborted) throw abortError();
    throw error;
  }
  throw new Error(`Unsupported provider: ${provider}`);
}

const NON_CHAT = /(embed|tts|whisper|dall-e|moderation|transcribe|realtime|davinci|babbage|image-gen|omni-moderation|speech)/i;

// NVIDIA's /v1/models also lists code-completion, extraction, safety, detector and speech NIMs.
// They use different endpoints (e.g. /v1/completions) and return 404/422 on chat/completions,
// so hide them from the model picker instead of letting the user hit those errors.
const NVIDIA_NON_CHAT = /(starcoder|gliner|extract|nemoguard|safety|guard|detector|calibration|nvclip|riva|translate|asr|rerank|retriever)/i;

// /v1/models lists models the account has NOT been provisioned for. Calling those returns a 404
// whose body mentions a function id and the account id. Recognise it so we can explain it properly.
const NVIDIA_ACCOUNT_ACCESS = /not found for account|specified function in account|function id[^\n]*not found/i;

async function listModels({ provider, apiKey, baseUrl, signal, doFetch = defaultFetch }) {
  if (!OPTIONAL_KEY_PROVIDERS.has(provider) && !apiKey) throw new Error(`No API key saved for ${provider}.`);
  if (provider === "opencode-cli") return opencodeCli.listModels({ signal });

  let url;
  let init = { method: "GET", headers: {} };
  if (OPENAI_COMPAT[provider]) {
    const config = OPENAI_COMPAT[provider];
    url = resolveBase(provider, config, baseUrl).modelsUrl;
    if (apiKey) init.headers.Authorization = `Bearer ${apiKey}`;
    Object.assign(init.headers, config.headers || {});
  } else if (provider === "anthropic") {
    url = `${ANTHROPIC_BASE}/v1/models?limit=1000`;
    init.headers = { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
  } else if (provider === "google") {
    url = `${GOOGLE_BASE}/v1beta/models?pageSize=1000`;
    init.headers = { "x-goog-api-key": apiKey };
  } else {
    throw new Error(`Unsupported provider: ${provider}`);
  }

  const res = await fetchWithRetry(doFetch, url, init, { provider, signal });
  const json = await res.json();

  let models = [];
  if (provider === "ollama") {
    models = (json.models || []).map((item) => ({ model: item.name, name: item.name }));
  } else if (provider === "anthropic") {
    models = (json.data || []).map((item) => ({
      model: item.id,
      name: item.display_name || item.id,
      max_input_tokens: item.max_input_tokens,
      max_output_tokens: item.max_tokens,
      vision: true,
    }));
  } else if (provider === "google") {
    models = (json.models || [])
      .filter((item) => (item.supportedGenerationMethods || []).includes("generateContent"))
      .map((item) => ({
        model: String(item.name).replace(/^models\//, ""),
        name: item.displayName || item.name,
        max_input_tokens: item.inputTokenLimit,
        max_output_tokens: item.outputTokenLimit,
        vision: /gemini|gemma-?3/i.test(String(item.name)) ? true : undefined,
      }));
  } else if (provider === "openrouter") {
    // The agent needs tool calling, so only list models that advertise it (or do not say).
    models = (json.data || [])
      .filter((item) => !Array.isArray(item.supported_parameters) || item.supported_parameters.includes("tools"))
      .map((item) => {
        const prompt = Number(item.pricing?.prompt);
        const completion = Number(item.pricing?.completion);
        const free = Number.isFinite(prompt) && Number.isFinite(completion) && prompt === 0 && completion === 0;
        return {
          model: item.id,
          name: `${item.name || item.id}${free ? " (free)" : ""}`,
          max_input_tokens: item.context_length || undefined,
          max_output_tokens: item.top_provider?.max_completion_tokens || undefined,
          vision: Array.isArray(item.architecture?.input_modalities) ? item.architecture.input_modalities.includes("image") : undefined,
          free,
          router: item.id === "openrouter/free" || prompt === -1,
        };
      });
  } else if (provider === "cerebras") {
    models = (json.data || [])
      .filter((item) => !item.deprecated && (item.capabilities?.tools !== false))
      .map((item) => ({
        model: item.id,
        name: item.name || item.id,
        max_input_tokens: item.limits?.max_context_length || undefined,
        max_output_tokens: item.limits?.max_completion_tokens || undefined,
        vision: item.capabilities?.vision ? true : undefined,
        trial: true,
      }));
  } else if (provider === "opencode") {
    // Console's catalog includes models whose native API is not chat completions; the gateway
    // translates them, so keep every chat model and drop decision/embedding/image-only entries.
    models = (json.data || [])
      .filter((item) => !item.type || item.type === "chat")
      .map((item) => ({
        model: item.id,
        name: item.name || item.id,
        max_input_tokens: item.limit?.context || undefined,
        max_output_tokens: item.limit?.output || undefined,
        vision: Array.isArray(item.modalities?.input)
          ? item.modalities.input.some((modality) => /^image\//i.test(modality))
          : undefined,
        // Free-tier models can only be used from the OpenCode client and share a daily cap,
        // so they are not usable from this app. The catalog publishes the price per model.
        free: item.cost?.text?.input?.price === 0,
      }));
  } else if (provider === "nvidia") {
    models = (json.data || [])
      .filter((item) => !NVIDIA_NON_CHAT.test(String(item.id)))
      .map((item) => ({
        model: item.id,
        name: item.name || item.id,
        max_input_tokens: item.context_window || undefined,
        vision: /vlm/i.test(String(item.model_type || "")) || /vision|-vl|vlm/i.test(String(item.id)) ? true : undefined,
      }));
  } else {
    models = (json.data || []).map((item) => ({ model: item.id, name: item.id }));
  }

  return models
    .filter((item) => item.model && (provider === "openrouter" || !NON_CHAT.test(item.model)))
    .sort((a, b) => String(a.model).localeCompare(String(b.model)));
}

// ---------------------------------------------------------------------------
// Account-level model availability (NVIDIA)
//
// NVIDIA's /v1/models is the public catalog, not what the key can actually call. Some models
// return 404 "Function <uuid>: Not found for account <id>" until "Public API Endpoints" is
// enabled for that account. Probe each candidate once with a one-token request and hide the
// unusable ones from the picker, so the user never sends a real prompt into a dead endpoint.
// ---------------------------------------------------------------------------

const ACCESS_TTL_MS = 5 * 60 * 1000;
const accessCache = new Map();

function clearModelAccessCache() {
  accessCache.clear();
}

async function checkModelAccess({ provider, model, apiKey, baseUrl, signal, doFetch = defaultFetch, timeoutMs = 8000 }) {
  const config = OPENAI_COMPAT[provider];
  if (!config) return { ok: true };
  const { chatBase } = resolveBase(provider, config, baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener("abort", forwardAbort, { once: true });
  try {
    const res = await doFetch(`${chatBase}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "hi" }],
        max_tokens: 1,
        stream: false,
      }),
      signal: controller.signal,
    });
    if (res.ok) {
      try { await res.text(); } catch {}
      return { ok: true };
    }
    let detail = "";
    try { detail = (await res.text()).slice(0, 2000); } catch {}
    return {
      ok: false,
      status: res.status,
      code: provider === "nvidia" && NVIDIA_ACCOUNT_ACCESS.test(detail) ? "account-access" : "unavailable",
    };
  } catch (error) {
    return { ok: false, code: signal?.aborted ? "aborted" : "network" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

const NVIDIA_TRIAL_NOTICE =
  "NVIDIA free serverless access is for development under the API Trial Terms, not unlimited production use.";

const withNvidiaNotice = (result) => ({
  ...result,
  notice: result.notice ? `${result.notice} ${NVIDIA_TRIAL_NOTICE}` : NVIDIA_TRIAL_NOTICE,
});

function applyAccessFilter(models, result) {
  if (!result?.hasAccountDenial) return { models, notice: "" };
  const available = models.filter((item) => result.accessible.has(item.model));
  return {
    models: available,
    notice: available.length
      ? `Your NVIDIA account can use ${available.length} of ${models.length} listed models. Other models need 'Public API Endpoints' access on build.nvidia.com.`
      : "Your NVIDIA account can't use any listed model yet. Request 'Public API Endpoints' access at build.nvidia.com (help@build.nvidia.com), then reopen this chat.",
  };
}

async function listModelsWithAccess({ provider, apiKey, baseUrl, signal, doFetch = defaultFetch }) {
  const models = await listModels({ provider, apiKey, baseUrl, signal, doFetch });
  if (!models.length) return { models, notice: "" };

  if (provider === "opencode-cli") {
    const freeCount = models.filter((item) => item.free).length;
    const paidCount = models.length - freeCount;
    return {
      models,
      notice: paidCount
        ? `All ${models.length} models from the OpenCode CLI are listed. ${freeCount} are free; the other ${paidCount} need OpenCode credits - you get a clear message when one asks for payment. Setup commands are in AI Preferences.`
        : "Free OpenCode CLI models are limited-time and use OpenCode's own daily cap. Setup commands are in AI Preferences.",
    };
  }

  if (provider === "opencode") {
    // OpenCode's free models are only served to its own client and have a shared daily cap.
    // Calling them through the hosted gateway returns 429, so don't offer them here.
    const usable = models.filter((item) => !item.free);
    if (usable.length === models.length) return { models, notice: "" };
    return {
      models: usable,
      notice: usable.length
        ? `Hidden ${models.length - usable.length} free model(s): OpenCode free models only work inside its client. Choose the OpenCode CLI provider to use them, or add Console credits here.`
        : "OpenCode free models only work inside its client. Choose the OpenCode CLI provider to use free IDs such as big-pickle, or add credits at opencode.ai/console.",
    };
  }

  if (provider === "openrouter") {
    const freeCount = models.filter((item) => item.free).length;
    const hasErnie = models.some((item) => item.model === "baidu/ernie-5.5-flash-preview:free");
    if (!freeCount && !models.some((item) => item.router)) return { models, notice: "" };
    return {
      models,
      notice: `${freeCount} free model(s) marked (free)${hasErnie ? ", including baidu/ernie-5.5-flash-preview:free" : ""}. Free requests: 20 RPM and 50/day below 10 credits, or 1,000/day at 10+ credits (UTC reset). Extra keys do not raise the cap.`,
    };
  }

  if (provider === "cerebras") {
    return {
      models,
      notice: "Cerebras trial: a one-time $5 credit lasts 30 days after adding a verified payment method. Models are not permanently free; rate limits vary by model.",
    };
  }

  if (provider === "google") {
    return {
      models,
      notice: "Gemini free-tier access depends on the account and region. Models that are unavailable on your key will still be listed by Google.",
    };
  }

  if (provider === "groq") {
    return {
      models,
      notice: "Groq Free Plan limits are per model and per key. Check your Groq dashboard for current request and token quotas.",
    };
  }

  if (provider !== "nvidia") return { models, notice: "" };

  const cacheKey = `${baseUrl || ""}|${apiKey || ""}`;
  const cached = accessCache.get(cacheKey);
  if (cached && Date.now() - cached.at < ACCESS_TTL_MS) return withNvidiaNotice(applyAccessFilter(models, cached.result));

  const queue = [...models];
  const results = new Map();
  await Promise.all(
    Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length && !signal?.aborted) {
        const item = queue.shift();
        results.set(item.model, await checkModelAccess({ provider, model: item.model, apiKey, baseUrl, signal, doFetch }));
      }
    }),
  );

  // A network-wide failure must not empty the picker - keep the catalog and let the normal error
  // path explain it. Only hide models when we positively saw the account-access response.
  const hasAccountDenial = [...results.values()].some((result) => result.code === "account-access");
  if (!hasAccountDenial) return withNvidiaNotice({ models, notice: "" });
  const result = {
    accessible: new Set([...results].filter(([, value]) => value.ok).map(([model]) => model)),
    hasAccountDenial: true,
  };
  accessCache.set(cacheKey, { at: Date.now(), result });
  return withNvidiaNotice(applyAccessFilter(models, result));
}

module.exports = { streamChat, listModels, listModelsWithAccess, checkModelAccess, clearModelAccessCache, _internal: { toOpenAIMessages, toAnthropicMessages, toGeminiContents, toGeminiSchema, readSSE, parseArgs } };
