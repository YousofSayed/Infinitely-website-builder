
import fs from "node:fs";
import path from "node:path";
import JavaScriptObfuscator from "javascript-obfuscator";

const dist = path.resolve("dist");

if (!fs.existsSync(dist)) {
  throw new Error("dist/ not found. Run the Vite build first.");
}

function processDirectory(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      processDirectory(filePath);
      continue;
    }

    if (!entry.isFile() || !filePath.endsWith(".js")) continue;

    const source = fs.readFileSync(filePath, "utf8");

    const result = JavaScriptObfuscator.obfuscate(source, {
      compact: true,
      simplify: true,
      identifierNamesGenerator: "hexadecimal",
      renameGlobals: false,
      stringArray: true,
      stringArrayThreshold: 0.5,
      controlFlowFlattening: false,
      deadCodeInjection: false,
      selfDefending: false,
      sourceMap: false,
    });

    fs.writeFileSync(filePath, result.getObfuscatedCode(), "utf8");
    console.log(`Protected: ${path.relative(dist, filePath)}`);
  }
}

processDirectory(dist);
console.log("Renderer obfuscation completed.");
