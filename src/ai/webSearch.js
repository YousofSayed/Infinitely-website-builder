import { electronApi } from "@/utils/electronApi";

// Renderer side of the web research tools. No API key and no network request is
// handled here: the main process validates URLs and performs the fetch.

const web = () => electronApi?.ai?.web ?? null;

export const isWebSearchAvailable = () => web() !== null;

function unwrap(error) {
  const raw = String(error?.message || error);
  const match = raw.match(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?([\s\S]*)$/);
  return match ? match[1] : raw;
}

export async function webSearch(query, limit = 5, baseUrl = "") {
  const api = web();
  if (!api) {
    return {
      error: "Web search runs in the Infinitely Studio desktop app. It is not available in this browser preview.",
    };
  }
  try {
    return await api.search({ query, limit, baseUrl });
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export async function fetchWebPage(url) {
  const api = web();
  if (!api) return { error: "Web pages can only be read from the desktop app." };
  try {
    return await api.fetch({ url });
  } catch (error) {
    return { error: unwrap(error) };
  }
}

export function formatSearchResults(payload, maxChars = 9000) {
  if (!payload || payload.error) return payload?.error || "Search returned nothing.";
  const rows = Array.isArray(payload.results) ? payload.results : [];
  if (!rows.length) return `No results found for "${payload.query || ""}". Try different words.`;
  const text = rows
    .map((row, index) => {
      const snippet = row.snippet ? ` — ${row.snippet}` : "";
      return `${index + 1}. ${row.title}\n   ${row.url}${snippet}`;
    })
    .join("\n");
  const suffix = payload.notice ? `\n\n${payload.notice}` : "";
  const full = `Web results for "${payload.query}":\n${text}${suffix}`;
  return full.length > maxChars ? `${full.slice(0, maxChars)}\n[results truncated]` : full;
}
