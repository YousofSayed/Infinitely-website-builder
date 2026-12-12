import type { api } from "../desktop/preload.cjs";

declare global {
  interface Window {
    electron: typeof api;
  }
}

export type ElectronApi = typeof api;
export type McpApi = typeof api.mcp;

export {};