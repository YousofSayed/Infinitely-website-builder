// Shared binary normalization for OPFS writes.
//
// opfs-tools transfers ArrayBuffers to its worker, which detaches the caller's
// buffer. Copying before the transfer keeps every caller (MCP tools, AI tools,
// uploaders, and workers) safe from "ArrayBuffer is detached" clone failures.

const unsupported = (content) =>
  new TypeError(
    `Unsupported content type for writeFile: ${Object.prototype.toString.call(
      content
    )}`
  );

export function copyBinaryView(content) {
  if (content instanceof ArrayBuffer) return new Uint8Array(content).slice();
  if (ArrayBuffer.isView(content)) {
    return new Uint8Array(
      content.buffer,
      content.byteOffset,
      content.byteLength
    ).slice();
  }
  return null;
}

export async function toStoredBytes(content) {
  if (typeof content === "string") return new TextEncoder().encode(content);
  if (typeof Blob !== "undefined" && content instanceof Blob) {
    return new Uint8Array(await content.arrayBuffer());
  }
  const copy = copyBinaryView(content);
  if (copy) return copy;
  throw unsupported(content);
}
