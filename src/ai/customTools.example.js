// EXAMPLE (not imported anywhere). Copy to your own file and import it once at startup, for example
// from src/main.jsx:   import "@/ai/customTools";
//
// It shows the two function APIs: registerSkill() for Markdown guidance and registerTool() for functions
// the model can call, including one that creates a reviewable proposal.

import { registerSkill, registerTool } from "@/ai/api";

// 1) A skill written in code. The model sees its name + description and loads it with use_skill when relevant.
registerSkill({
  name: "brand-voice",
  description: "Tone of voice and wording rules for all copy on this site. Use when writing or editing text.",
  content: `# Brand voice
- Friendly, direct, no jargon.
- Sentences under 20 words.
- Buttons: verb first ("Get started", not "Start now!!!").`,
  // always: true,   // would put it in every prompt; leave off for big skills
});

// 2) A read-only tool (available in Chat and Builder mode).
registerTool({
  name: "get_brand_colors",
  description: "Return the brand colour palette of this site. Call it before choosing colours.",
  parameters: { type: "object", properties: {} }, // no parameters
  handler: async () => ({ primary: "#0ea5e9", secondary: "#111827", accent: "#f59e0b" }),
});

// 3) A tool with a parameter. Free-form objects are not portable across providers, so pass JSON as a string.
registerTool({
  name: "get_product_info",
  description: "Look up a product by its slug in the shop data.",
  parameters: { type: "object", properties: { slug: { type: "string", description: "Product slug" } }, required: ["slug"] },
  handler: async ({ slug }, ctx) => {
    const data = await ctx.getProjectData(); // ctx also has editor, env, readFile(path)
    return { slug, found: Boolean(data) };
  },
});

// 4) A tool that changes the project. ctx.createProposal applies it immediately
//    (same direct-apply contract as the built-in apply_* tools); undo() reverts it.
registerTool({
  name: "set_brand_color",
  mode: "builder", // only available in Builder mode
  label: "Brand colour",
  description: "Change the primary brand colour in the project data. Applies immediately.",
  parameters: { type: "object", properties: { color: { type: "string", description: "A hex colour such as #0ea5e9" } }, required: ["color"] },
  handler: async ({ color }, ctx) => {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return { isError: true, content: "color must be a 6-digit hex value like #0ea5e9" };
    return ctx.createProposal({ title: "Change brand colour", summary: `Set the primary colour to ${color}`, data: { color } });
  },
  describe: (data) => [`Set the primary brand colour to ${data.color}`],
  apply: async (data, env) => {
    const previous = localStorage.getItem("brand-primary"); // replace with your real storage
    localStorage.setItem("brand-primary", data.color);
    return { previous };
  },
  undo: async (record) => {
    if (record.previous == null) localStorage.removeItem("brand-primary");
    else localStorage.setItem("brand-primary", record.previous);
  },
});
