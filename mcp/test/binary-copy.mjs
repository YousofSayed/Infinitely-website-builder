// Regression test for the detached-ArrayBuffer OPFS write failure.
import assert from "node:assert/strict";
import fs from "node:fs";

import {
  copyBinaryView,
  toStoredBytes,
} from "../../src/helpers/binary-copy.js";

const opfsSource = fs.readFileSync(
  new URL("../../src/helpers/opfs.ts", import.meta.url),
  "utf8",
);
assert.match(
  opfsSource,
  /import \{ toStoredBytes \} from "\.\/binary-copy\.js";/,
  "OPFS writes must use the shared binary copier.",
);
const fileWrittenInterface =
  opfsSource.match(/interface FileWrittenEvent \{([^}]*)\}/)?.[1] ?? "";
assert.match(
  fileWrittenInterface,
  /bytes: number;/,
  "fileWritten events must carry metadata, not caller bytes.",
);
assert.doesNotMatch(
  fileWrittenInterface,
  /content:/,
  "fileWritten events must never clone caller content.",
);

const workerSource = fs.readFileSync(
  new URL("../../src/helpers/workerCommands.js", import.meta.url),
  "utf8",
);
assert.match(
  workerSource,
  /content: copyBinaryView\(file\.content\) \?\? file\.content/,
  "The shared worker write path must copy binary content before transfer.",
);

const rendererSource = fs.readFileSync(
  new URL("../../src/desktop/mcpRendererBridge.js", import.meta.url),
  "utf8",
);
for (const handler of [
  "writeProjectFile",
  "writeEditorSource",
  "editorPageCreate",
  "editorPageSourceSet",
]) {
  assert.match(
    rendererSource,
    new RegExp(`async function ${handler}\\b`),
    `Missing renderer write handler: ${handler}.`,
  );
}

const source = new Uint8Array([0, 1, 2, 3, 4]);
const view = source.subarray(1, 4);
const copiedView = copyBinaryView(view);
assert.notEqual(copiedView.buffer, view.buffer, "View buffer was not copied.");
assert.deepEqual([...copiedView], [1, 2, 3], "View slice was not preserved.");
source[1] = 99;
assert.deepEqual([...copiedView], [1, 2, 3], "Copied view still aliases source.");

const buffer = new Uint8Array([7, 8]).buffer;
const copiedBuffer = copyBinaryView(buffer);
assert.notEqual(copiedBuffer.buffer, buffer, "ArrayBuffer was not copied.");
new Uint8Array(buffer)[0] = 42;
assert.deepEqual([...copiedBuffer], [7, 8], "Copied buffer still aliases source.");

assert.deepEqual([...(await toStoredBytes("héllo"))], [...new TextEncoder().encode("héllo")]);
assert.deepEqual(
  [...(await toStoredBytes(new Blob([new Uint8Array([1, 2, 3])])))],
  [1, 2, 3],
);
assert.equal(copyBinaryView("plain text"), null, "Strings must stay strings.");
await assert.rejects(() => toStoredBytes({ nope: true }), /Unsupported content type/);

console.log(
  "OK: binary OPFS writes copy caller buffers before transfer; editor page writes use the guarded path.",
);
