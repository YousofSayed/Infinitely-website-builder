"use strict";

// Shared provider capabilities. Kept in the main process so the vault and the HTTP clients
// agree on which providers exist and which ones need a key / accept a custom endpoint.

const PROVIDERS = [
  "openai",
  "google",
  "anthropic",
  "openrouter",
  "groq",
  "ollama",
  "xai",
  "deepseek",
  "nvidia",
  "opencode",
  // Runs the installed OpenCode CLI. Its free models are restricted to OpenCode,
  // so this bridge is the only supported way to use them from the builder.
  "opencode-cli",
  "cerebras",
];

// Providers whose address can be changed in AI Preferences (local servers or self-hosted gateways).
const CUSTOM_BASE_PROVIDERS = new Set(["ollama", "nvidia", "opencode"]);

// Providers that can work without an API key (a local Ollama/NIM/OpenCode-compatible server).
const OPTIONAL_KEY_PROVIDERS = new Set(["ollama", "opencode", "opencode-cli"]);

module.exports = { PROVIDERS, CUSTOM_BASE_PROVIDERS, OPTIONAL_KEY_PROVIDERS };
