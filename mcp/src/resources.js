// MCP resources: architecture, hooks, endpoints, snippet rules, and docs.
import { promises as fs } from "node:fs";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DOCS_ROOT } from "./config.js";
import { safeResolve } from "./paths.js";
import { STRUCTURE_DOCUMENT } from "./structure.js";
import { truncateText } from "./util.js";
import { listSkills, readSkill } from "./skills-registry.js";

const RESOURCE_DEFS = [
  {
    key: "builder",
    uri: "infinitely://structure/builder",
    title: "Infinitely builder structure",
    description: "Concise architecture map of the local builder checkout and MCP package.",
    mimeType: "text/markdown",
  },
  {
    key: "builder/suites",
    uri: "infinitely://builder/suites",
    title: "Infinitely builder feature suite table",
    description: "Every builder feature as a named, validated MCP suite with risk, inputs, steps, and builder persistence surface.",
    mimeType: "text/markdown",
  },
  {
    key: "builder/gaps",
    uri: "infinitely://builder/gaps",
    title: "Infinitely builder coverage gaps",
    description: "Audited surfaces with no safe typed MCP execution path, their current safe access, the dedicated tool needed, and exact gates.",
    mimeType: "text/markdown",
  },
  {
    key: "plugin",
    uri: "infinitely://structure/plugin",
    title: "Infinitely WordPress plugin structure",
    description: "Concise architecture map of the bundled plugin 1.3.1 (REST-only; no MCP endpoint).",
    mimeType: "text/markdown",
  },
  {
    key: "hooks",
    uri: "infinitely://hooks",
    title: "Infinitely WordPress hooks",
    description: "Verified Infinitely-specific filters/actions and their argument signatures.",
    mimeType: "text/markdown",
  },
  {
    key: "endpoints",
    uri: "infinitely://endpoints",
    title: "Infinitely REST endpoints",
    description: "Verified routes in namespace infinitely-api/v1 plus optional MCP compatibility routes.",
    mimeType: "text/markdown",
  },
  {
    key: "schemas/snippet",
    uri: "infinitely://schemas/snippet",
    title: "Infinitely snippet schema",
    description: "Fields, defaults, and executor variables for inf_snippets.",
    mimeType: "text/markdown",
  },
  {
    key: "snippets/rules",
    uri: "infinitely://snippets/rules",
    title: "Infinitely snippet rules",
    description: "Restricted PHP subset and validation rules for snippet code.",
    mimeType: "text/markdown",
  },
  {
    key: "workflow/context-first",
    uri: "infinitely://workflow/context-first",
    title: "Context-first implementation workflow",
    description: "Eight-step workflow: context pack, tokens/page/files, plugin markdown, task, plan, targeted search, implement, verify. Covers all transports, renderer/editor UI bridge, universal WP gateway, and PUBLISH NOW approval.",
    mimeType: "text/markdown",
  },
  {
    key: "rules",
    uri: "infinitely://rules",
    title: "Infinitely AI rules for MCP agents",
    description: "Full builder rule set: grounding, selection, petite-vue, no-drop, proposals, design, interactions, motion, Tailwind, security, and completion.",
    mimeType: "text/markdown",
  },
];

function textContents(uri, text, mimeType = "text/markdown") {
  return { contents: [{ uri, mimeType, text }] };
}

function decodeTemplateVariable(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !raw) {
    throw new Error("docs path must be a non-empty relative path under public/docs.");
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new Error("docs path contains invalid URI encoding.");
  }
}

export function registerResources(server) {
  for (const def of RESOURCE_DEFS) {
    server.registerResource(
      `infinitely-${def.key.replace(/[^a-z0-9]+/gi, "-")}`,
      def.uri,
      {
        title: def.title,
        description: def.description,
        mimeType: def.mimeType,
      },
      (uri) => textContents(uri.toString(), STRUCTURE_DOCUMENT[def.key], def.mimeType),
    );
  }

  const docsTemplate = new ResourceTemplate("infinitely://docs/{path}", {
    list: undefined,
  });

  server.registerResource(
    "infinitely-doc",
    docsTemplate,
    {
      title: "Infinitely builder documentation",
      description: "Read a markdown file from public/docs (relative path, contained to that directory).",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const relativePath = decodeTemplateVariable(variables.path);
      const absolute = await safeResolve(DOCS_ROOT, relativePath, "docs path");
      const stat = await fs.stat(absolute);
      if (!stat.isFile()) throw new Error("Document path is not a file.");
      const text = await fs.readFile(absolute, "utf8");
      return textContents(uri.toString(), truncateText(text), "text/markdown");
    },
  );

  // Compatibility surface for clients without Skills-Extension support: the
  // same bundled skill files, exposed as ordinary MCP resources.
  const skillsTemplate = new ResourceTemplate("infinitely://skills/{path}", {
    list: undefined,
  });

  server.registerResource(
    "infinitely-skill",
    skillsTemplate,
    {
      title: "Bundled design skills",
      description:
        "Read the bundled design skills. Path 'catalog' lists every skill with provenance and licenses; '<skill-id>' reads its SKILL.md; '<skill-id>/<file>' reads a supporting file.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const raw = decodeTemplateVariable(variables.path);
      if (raw === "catalog") {
        const skills = await listSkills();
        const lines = [
          "# Bundled design skills",
          "",
          "Load a skill's SKILL.md with inf_skill_read (or this resource as `<skill-id>`) before making design decisions for its phase.",
          "",
          ...skills.flatMap((skill) => [
            `## ${skill.title} (\`${skill.id}\`)`,
            `- Summary: ${skill.summary}`,
            `- Phases: ${skill.phases.join(", ")}`,
            `- Source: ${skill.source.repository} @ ${skill.source.commit} (installed ${skill.source.installedAt})`,
            `- License: ${skill.license.spdx} (${skill.license.url})`,
            `- Entry: ${skill.entry}; files: ${skill.fileCount}; bytes: ${skill.totalBytes}`,
            `- Notes: ${skill.notes}`,
            "",
          ]),
        ];
        return textContents(uri.toString(), lines.join("\n"), "text/markdown");
      }
      const separator = raw.indexOf("/");
      const skillId = separator === -1 ? raw : raw.slice(0, separator);
      const relativePath = separator === -1 ? "" : raw.slice(separator + 1);
      const skill = await readSkill(skillId, relativePath);
      return textContents(uri.toString(), skill.text, "text/markdown");
    },
  );

  return RESOURCE_DEFS.map((def) => def.uri).concat([
    "infinitely://docs/{path}",
    "infinitely://skills/{path}",
  ]);
}
