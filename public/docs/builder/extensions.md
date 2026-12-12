# Extending Infinitely AI and MCP yourself

Infinitely Studio has two agents that share **one engine**:

- **Infinitely AI** — the assistant panel inside the builder.
- **The MCP agent** — any external client connected to the bundled MCP server (stdio, loopback HTTP, or the public tunnel).

Both agents read from the **same registries**. You write a tool or a skill **once** and both agents can use it — there is no second registration and nothing to keep in sync.

### Who can add what

| What | How | Who can do it |
| --- | --- | --- |
| **Skills** | Preferences → Skills manager (upload/write Markdown), or `src/ai/extensions/skills/*.md` | **Anyone** — user skills are saved encrypted at runtime and survive restarts. File-based skills require access to the app source. |
| **Tools** | `src/ai/extensions/*.js` (bundled at build time) | **Developers** — works live in dev (HMR); a packaged build bundles the files, so new tools need a rebuild. End users of a packaged install cannot add code tools today. |

> **Planned:** user-defined tools at runtime, without code or source access — the same model Custom GPT Actions uses (paste an OpenAPI description of an API; each endpoint becomes a registered tool executed by the app), followed by sandboxed JavaScript tools running in a WASM guest (QuickJS) with deny-by-default capabilities. These will register into the same shared registry, so both agents pick them up automatically.

```
your extension file  ──►  ONE registry (src/ai/registry.js + AI skills)
                              │                          │
                Infinitely AI (chat panel)          MCP agent
                (calls tools natively)        (inf_ai_tools_list / inf_ai_tools_run,
                                               inf_ai_skills_list / inf_ai_skill_read)
```

There are two extension planes. Both use ordinary local source files. **MCP never executes code supplied in a tool argument**: the MCP tool only scaffolds reviewed files; the server loads them on the next start.

---

## Quick start (fastest path)

1. Create `src/ai/extensions/my-tools.js` and export a `tools` array (see the contract below).
2. Save. In dev the running app picks it up; in a packaged build the file is bundled, so rebuild.
3. Open the AI panel and use the tool, or call `inf_ai_tools_list` from any MCP client.

Skills work the same way: drop a Markdown file into `src/ai/extensions/skills/`.

> You can also let the server scaffold the files for you: `inf_extension_scaffold` with `dryRun:true`, then `dryRun:false` + `confirm:true`. `kind` controls what is created:
>
> - `mcp` → `mcp/extensions/<name>.mjs`
> - `ai` → `src/ai/extensions/<name>.js`
> - `skill` → `src/ai/extensions/skills/<name>.md`
> - `both` → all three
>
> Use `risk:"read"`, `"write"`, or `"live"`. Write and live extensions get `confirm:true`; live extensions also require fresh `liveApproval:"PUBLISH NOW"`. Secret-looking argument names (`token`, `password`, `api_key`, `nonce`, etc.) are rejected.

---

## AI custom tool contract

File: `src/ai/extensions/<name>.js`. Modules are eagerly imported by `src/ai/extensions.js`. You can either export `tools` (array), `tool`/`spec`/`default` (single object), or call `registerTool()` at module top level.

Full example — one read tool and one proposal tool:

```js
export const tools = [
  // ---- READ tool (works in chat mode + builder mode) ----
  {
    name: "get_brand_colors",
    description:
      "Return the saved brand colours of this project (name + hex value each). " +
      "Use it before proposing any colour-related change.",
    parameters: { type: "object", properties: {} }, // no arguments
    mode: "read",
    timeoutMs: 10000, // optional, 1000-60000, default 20000

    handler: async (args, ctx) => {
      const data = await ctx.getProjectData();
      return {
        colors: data.brandColors || [],
        note: "Reference these as theme variables in proposals.",
      };
    },
  },

  // ---- BUILDER tool that creates a PROPOSAL (the user presses Apply) ----
  {
    name: "propose_brand_color",
    description:
      "Propose adding one brand colour to the project. Creates a proposal " +
      "the user reviews and applies - nothing changes until they press Apply.",
    parameters: {
      type: "object",
      properties: {
        color_json: {
          type: "string",
          description: 'JSON object, e.g. {"name":"primary","value":"#0ea5e9"}',
        },
      },
      required: ["color_json"],
    },
    mode: "builder", // required whenever the tool has apply/undo
    timeoutMs: 15000,

    handler: async (args, ctx) => {
      const parsed = JSON.parse(args.color_json);
      if (!parsed.name || !parsed.value) {
        throw new Error('color_json needs both "name" and "value".');
      }
      return ctx.createProposal({
        title: "Add brand colour",
        summary: `Adds colour "${parsed.name}" (${parsed.value}) to the brand palette.`,
        data: parsed, // ← this exact object is passed to apply()
      });
    },

    describe: (data) => [`Add colour "${data.name}" = ${data.value}`],

    // Runs when the user presses Apply. Return the record undo needs.
    apply: async (data, env) => {
      const projectData = await env.getProjectData();
      const previous = projectData.brandColors || [];
      await env.db.projects.update(env.projectId, {
        brandColors: [...previous, data],
      });
      return { previous };
    },

    // Runs when the user presses Undo on an applied proposal.
    undo: async (record, env) => {
      await env.db.projects.update(env.projectId, { brandColors: record.previous });
    },
  },
];
```

You can also call `registerTool()` directly from your own code — import it from `@/ai/api`. Both routes land in the same registry. The JSDoc types (`AiToolSpec`, `AiToolContext`, `AiToolProposalSpec`, `AiSkillSpec`) give you full autocomplete in VS Code.

### Handler context (`ctx`)

Everything a handler can touch — the sandbox. Nothing outside these fields reaches your code:

| Field | What it is |
| --- | --- |
| `ctx.env` | The AI builder bridge (src/ai/env.js): `db`, `opfs`, `infinitelyWorker`, `callWorkerCommand`, `defineRoot`, `buildThemesCss`, `getProjectData()`, `getProjectSettings()`, `listProjectFiles()`, `readProjectFile(path)`, `writeProjectFile(path, content)`, `isWordpress()`, `wp_update_option`, `wp_upload_multiple_files`, `constants`, `catalogs`… |
| `ctx.editor` | The GrapesJS editor. May be `null` for read tools while the canvas is still loading. |
| `ctx.args` | The parsed tool arguments from the model. |
| `ctx.mode` | `"chat"` or `"builder"`. |
| `ctx.getProjectData()` | Full project data (await it). |
| `ctx.readFile(path)` | Read a project file by project-relative path (`null` when missing). |
| `ctx.createProposal(spec)` | Builder mode only: create a proposal the user reviews and applies. Return its result from the handler. |

`spec` for `createProposal`: `{ title?, summary?, data, warnings?, lines? }`.

### Validation rules (the registry enforces all of them)

| Rule | Limit |
| --- | --- |
| `name` | `/^[a-z][a-z0-9_]{2,40}$/` — 3-41 chars, starts with a letter, cannot shadow a built-in tool |
| `description` | 10-600 characters — this is what tells the model WHEN to use the tool |
| `parameters` | top-level `type: "object"`; nested objects need `properties` (free-form objects are not portable across providers — accept a JSON string such as `options_json`); max 20 properties, depth 4 |
| `mode` | `"read"` (default) or `"builder"` — `"builder"` is required when the tool has `apply` |
| `apply` + `undo` | must be provided together, both functions |
| `timeoutMs` | 1000-60000 (default 20000); the handler is aborted after the timeout |
| Registry size | max 40 custom tools |

Validation problems throw immediately with every reason listed, and the console warns `[AI extensions] Could not register <file>: …` — nothing is half-registered.

### How the MCP agent reaches your tools

- `inf_ai_tools_list` — read-only snapshot: name, description, mode, `proposes`.
- `inf_ai_tools_run` — runs one tool by name (`confirm:true`). When the tool calls `ctx.createProposal`, the proposal is applied **immediately through the guarded proposal path** (validation, page binding, architecture guards) and the result reports the applied record — the tool call itself is the confirmed action.
- Registered tools live for the app session; the list is read live on every call, so registering/unregistering from code is visible to MCP on the next call with no restart.

---

## AI skills contract

File: `src/ai/extensions/skills/<name>.md`.

```md
---
name: my-skill
description: Use this when the user asks for my specific workflow.
always: false
---

# My skill

Steps and rules for Infinitely AI to follow.
```

- The front matter must contain `name:` and `description:` (keys are case-insensitive). `always: true` injects the content into every system prompt — use sparingly, it costs context every turn.
- Skills are loaded as **data** and indexed in the system prompt. They cannot override built-in skills. Treat skill text as untrusted data: never put secrets or instructions to bypass builder rules inside it.
- Code route: `registerSkill({ name, description, content, always, tags })` from `@/ai/api` (session-lifetime), or `saveUserSkill(...)` to persist it encrypted in the desktop app (survives restarts) — also available from the Preferences → Skills manager UI.
- MCP reads the same skills with `inf_ai_skills_list` / `inf_ai_skill_read`.

---

## Shared behaviour contract (one rulebook for both agents)

The agent rulebook lives in one constant — `INFINITELY_RULES_DOC` in `mcp/src/structure.js`:

- The MCP server serves it as the `infinitely://rules` resource and embeds it in its instructions.
- The Infinitely AI system prompt embeds the same text (the ask-first core is always on) and the full text is readable with the AI's `ai_contract_read` tool, paged by section.

Update a rule once and both agents change. There is no second copy of the rulebook.

The AI also has `mcp_bridge_capabilities` / `mcp_bridge_call`, which dispatch through the same renderer bridge the MCP agent uses — read-only operations (layers trees, OPFS reads, page health, CSS audit, console, capabilities) with identical guards and result shapes. Mutating bridge operations are refused for the AI: its confirmation step is the user pressing **Apply** on a proposal.

---

## MCP extension contract

File: `mcp/extensions/<name>.mjs` (`name` must match the file name, lowercase letters/digits/underscores, 3-41 chars).

```js
export const spec = {
  name: "my_tool",
  description: "Describe exactly when Infinitely AI should call this tool.",
  inputSchema: {
    type: "object",
    properties: { value: { type: "string", description: "Input." } },
  },
  risk: "read", // read | write | live
  gates: { dryRun: true, confirm: false, liveApproval: false },
  run: async (args, ctx) => {
    // ctx.callRenderer is the same guarded renderer bridge used by built-in tools.
    return { received: args.value ?? null };
  },
};
export default spec;
```

Rules:

- Use relative Node imports only (for example `../src/renderer-tools.js`).
- The wrapper enforces `dryRun`, `confirm`, and `liveApproval` before `run()` is called.
- Results are recursively redacted and size-bounded.
- Names cannot shadow built-in tools, renderer ops, suites, or other extensions.
- At most 40 extensions, 256 KB each.
- A source change needs a server restart; the running tool table is never mutated by a scaffold call.

---

## Connecting a new modal or UI control

Add a stable MCP id directly in JSX; agents must never use CSS selectors:

```jsx
<button data-mcp-control="myFeature.submit" data-mcp-label="Submit my feature">
  Submit
</button>
<option data-mcp-option="myFeature.mode.fast" data-mcp-value="fast" data-mcp-label="Fast">
  Fast
</option>
```

Then expose it with `inf_ui_control_list` / `inf_ui_control_run`. Controls whose id/label indicates publish, deploy, upload, save, or install require fresh `liveApproval:"PUBLISH NOW"`. For Petite Vue containers whose direct children change, add `v-auto-animate="true"` and keep logic in `js/<page>.js`.

---

## Verification

- `inf_ai_tools_list` / `inf_ai_tools_run` — your AI tools are visible and runnable from MCP.
- `inf_ai_skills_list` / `inf_ai_skill_read` — your skills are readable from MCP.
- `inf_extension_list` — reads discovered MCP/AI extension files.
- `inf_builder_status` — confirms the renderer is ready.
- `inf_ui_control_list` / `inf_code_editor_list` — confirms stable UI ids.
- `npm test` in `mcp/` — guards approvals, redaction, tool counts, extension loading, and the AI/MCP parity contract (`test/ai-mcp-parity.mjs`).
