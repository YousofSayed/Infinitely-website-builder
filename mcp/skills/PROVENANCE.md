# Bundled design skills — provenance and licenses

All skills under `mcp/skills/` are real upstream skill directories, downloaded
from their public repositories and pinned by git tree/commit SHA. Nothing was
rewritten or summarized. Installed: **2026-12-04**.

| Skill id (directory) | Upstream repository | Pinned SHA | Upstream path | License |
| --- | --- | --- | --- | --- |
| `ui-ux-pro-max` | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | `eceaaca451febd5d6928f7edde90809ad20d7831` (commit, `main`) | `.claude/skills/ui-ux-pro-max/` + root `LICENSE` | MIT |
| `frontend-design` | https://github.com/anthropics/skills | `6e83444ffacecd38b93d1be8381967de84a427f6` (tree, `main`) | `skills/frontend-design/` (incl. its own `LICENSE.txt`) | Per-skill `LICENSE.txt` (terms referenced in SKILL.md frontmatter) |
| `impeccable` | https://github.com/pbakaus/impeccable | `1ca3ca27274107e6e129228a6dc32b67dcc833d3` (tree, `main`) | `.agent/skills/impeccable/` | Apache-2.0 (repo root; upstream URL in skills-registry.js) |
| `animate` | https://github.com/emilkowalski/skills | `f2a50de0df80919bea4a498af1c7d2b38bce5ebf` (tree, `main`) | `skills/animate/` | MIT (repo root; bundled as `../emilkowalski-LICENSE`) |
| `animation-performance` | https://github.com/emilkowalski/skills | same as `animate` | `skills/animation-performance/` | MIT |
| `review-animations` | https://github.com/emilkowalski/skills | same as `animate` | `skills/review-animations/` | MIT |
| `web-interface-guidelines` | https://github.com/vercel-labs/web-interface-guidelines | `434b7f91364665f2f733b310ec54809bf8f37937` (tree, `main`) | repo root | MIT (bundled as `LICENSE`) |

## Intentional exclusions (documented, not silent)

- `impeccable/scripts/` is NOT bundled. It contains the upstream optional
  live-browser tooling (a ~567 KB browser automation bundle, a ~1.1 MB font
  index, screenshot helper) that this MCP server never executes. The Apache-2.0
  license text is at the upstream repository root.
- `anthropics/skills` has no repository-level license; each skill directory
  ships its own `LICENSE.txt`, which is bundled unmodified with
  `frontend-design`.
- `vercel-labs/web-interface-guidelines` distributes its agent instructions as
  `AGENTS.md`; it is bundled unmodified as `SKILL.md` with `command.md` and the
  MIT `LICENSE`.
- The task description referenced a `web-design-guidelines` skill inside
  `vercel-labs/agent-skills`; that repository does not contain it. The actual
  Vercel guidelines skill is `vercel-labs/web-interface-guidelines` (MIT), which
  is what was bundled.

## Update process

1. Pick the new upstream commit SHA.
2. Download `https://codeload.github.com/<owner>/<repo>/tar.gz/<sha>`.
3. Extract the upstream path listed above into `mcp/skills/<skill-id>/`,
   preserving `SKILL.md` frontmatter and supporting files.
4. Update the pinned SHA in `mcp/src/skills-registry.js` and in this file.
5. Run `node test/design-skills.mjs` from `mcp/`.

## Redistribution

MIT and Apache-2.0 permit redistribution with license/attribution retained;
every bundled directory keeps its upstream license file (or the registry
points at the exact upstream license URL for repo-root licenses like
impeccable). `frontend-design` relies on its per-skill `LICENSE.txt` because
the Anthropic skills repository has no repository-level license.
