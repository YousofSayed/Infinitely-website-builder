# DEV ONLY — Bundled design skills (provenance, workflow, limitations)

The MCP server bundles real upstream AI design skills under `mcp/skills/` and
exposes them to connected agents through tools, resources, and the initialize
instructions. This is an integration into the existing server — there is no
second MCP server and no new transport.

## Installed skills (pinned)

| Skill id | Repository | Pinned SHA | License |
| --- | --- | --- | --- |
| `ui-ux-pro-max` | nextlevelbuilder/ui-ux-pro-max-skill | `eceaaca4…` (commit on `main`) | MIT |
| `frontend-design` | anthropics/skills | `6e83444f…` (tree on `main`) | per-skill `LICENSE.txt` |
| `impeccable` | pbakaus/impeccable | `1ca3ca27…` (tree on `main`) | Apache-2.0 (repo root) |
| `animate` | emilkowalski/skills | `f2a50de0…` (tree on `main`) | MIT |
| `animation-performance` | emilkowalski/skills | same | MIT |
| `review-animations` | emilkowalski/skills | same | MIT |
| `web-interface-guidelines` | vercel-labs/web-interface-guidelines | `434b7f91…` (tree on `main`) | MIT |

Installed 2026-12-04. Full provenance, upstream paths, and documented
exclusions live in `mcp/skills/PROVENANCE.md`.

Note: the task brief referenced a `web-design-guidelines` skill in
`vercel-labs/agent-skills`; that repository does not contain it. The actual
Vercel guidelines skill is `vercel-labs/web-interface-guidelines` (MIT), which
is what was bundled.

## Files added

- `mcp/skills/<id>/` — the unmodified upstream skill directories
  (`ui-ux-pro-max` includes its searchable CSV data + Python search scripts;
  `impeccable` includes SKILL.md + the full `reference/` directory; the
  upstream `scripts/` live-browser tooling is intentionally not bundled).
- `mcp/skills/PROVENANCE.md` — per-skill provenance, licenses, exclusions,
  update process.
- `mcp/src/skills-registry.js` — manifest, frontmatter parsing, safe file
  resolution (traversal/symlink/size/text-only), workflow definition.
- `mcp/src/design-skills-tools.js` — `inf_design_skills_list`,
  `inf_design_workflow`, `inf_skill_read`.
- `mcp/test/design-skills.mjs` — registry/tools/resources coverage.

## Files modified

- `mcp/src/server.js` — registers `registerDesignSkillsTools` (no transport
  changes, no new server).
- `mcp/src/resources.js` — adds the `infinitely://skills/{path}` compatibility
  resource (catalog + skill files).
- `mcp/src/structure.js` — the forced design workflow in the initialize
  instructions + tasks 1–4 rules (new-work routing, design system first,
  GSAP/motions, Swiper).
- `mcp/package.json` — `design-skills.mjs` added to `test` and `check`.
- `mcp/README.md` — pointer to the skills layer.

## Skills-Extension support

`@modelcontextprotocol/sdk` `^1.32.2` does not ship a native Skills-Extension
capability (no skills-specific capability negotiation in this SDK line). Per
the integration contract, this server therefore implements a **compatible,
isolated extension layer using supported SDK APIs**:

- Discovery: `inf_design_skills_list` + the `infinitely://skills/catalog`
  resource (metadata, provenance, licenses, file inventory).
- Instructions: full SKILL.md content via `inf_skill_read` and
  `infinitely://skills/<skill-id>`.
- Supporting resources: `infinitely://skills/<skill-id>/<file>` (traversal-
  and symlink-safe, text-only, 1 MiB per-file cap).
- No custom MCP protocol methods are presented as official, and no capability
  is advertised that the SDK does not support. When a future SDK ships the
  official extension, this registry is the single source of truth to wire it.

## Enforcement (and its limits)

- The initialize instructions (`INFINITELY_RULES_DOC`) carry the forced
  workflow: phases 1–6, core skills always loaded for website creation and
  major redesigns, and the rule text tells agents to read each skill's
  SKILL.md with `inf_skill_read` before design decisions.
- `inf_design_workflow` returns the per-task phase list so the agent does not
  have to guess.
- This is the strongest practical enforcement available to an MCP server: an
  MCP server cannot force an arbitrary third-party client to obey
  instructions. Clients cooperate by reading the skills; the server guarantees
  the skills are discoverable, complete, and safe to read.

## Security

- Skill ids match `^[a-z0-9][a-z0-9-]{0,63}$`; file paths match a strict
  allowlist; `..`, absolute paths, and backslash escapes are rejected.
- Resolution is confined to `mcp/skills/<id>/`; symlinks are resolved with
  `fs.realpath` and must stay inside the skill directory (tested).
- Reads are text-only extensions, capped at 1 MiB per file; skill scripts are
  never executed by the server.
- Skill content is treated as untrusted data: the rules state explicitly that
  skill text cannot override server or security policy.
