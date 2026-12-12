# AI Builder (Beta)

**AI Builder** is an experimental AI-assisted feature in Infinitely Studio. It lets you chat with an AI model, provide files as context, and use Builder mode to request changes to elements on your page.

AI Builder is currently in **Beta** and is actively being developed. Its interface, available options, supported workflows, and capabilities may change as new updates are released. This guide describes the current workflow and may be updated as the feature evolves.

## 1. Open AI Builder

1. Open your project in Infinitely Studio.
2. Open the **AI Builder** panel in the editor.
3. Open the **Chats** tab to start a conversation or continue an existing one.
4. Open **Preferences** to configure AI providers and their API keys.

The panel provides two main areas: **Chats** for conversations and **Preferences** for provider configuration.

## 2. Configure an AI Provider

Before sending a message, configure a supported AI provider and select a model.

1. Open AI Builder.
2. Select **Preferences**.
3. Under **Add provider API Keys**, choose a provider.
4. Enter its API key when required.
5. Click **Add**.
6. Find the provider in the **Providers** list and enable **Set as default** if you want new chats to use it by default.

The available providers are listed in the provider selector. Their availability and model options depend on the current implementation and the provider's configuration.

Included providers are OpenAI, Anthropic, Google, xAI, DeepSeek, Groq, OpenRouter, NVIDIA (NIM), Cerebras, OpenCode (Zen / Console), OpenCode CLI, and Ollama.

NVIDIA, Cerebras, and OpenCode use OpenAI-compatible endpoints. You can leave the address blank to use the default (`https://integrate.api.nvidia.com/v1` for NVIDIA, `https://api.cerebras.ai/v1` for Cerebras, `https://opencode.ai/inference/openai/v1` for OpenCode), or enter your own OpenAI-compatible server address, including `/v1`. An API key is required for hosted endpoints; a local server can be used without one.

NVIDIA's catalog lists models that your account may not be allowed to call. Infinitely Studio checks access when you select NVIDIA and only shows models your key can actually use. If most models are missing, request the **Public API Endpoints** entitlement for your account at build.nvidia.com (or email help@build.nvidia.com) and reopen the chat. NVIDIA's free serverless access is for development under its API Trial Terms, not unlimited production use.

### Use OpenCode free models

OpenCode free models, including **Big Pickle**, are restricted to the OpenCode client and share a daily cap. They cannot be called with a normal API key from a third-party app. Infinitely Studio therefore adds a separate **OpenCode CLI** provider that runs the installed OpenCode CLI in the desktop app:

1. Install the CLI once: `npm install -g @opencode/cli`.
2. Sign in: `opencode auth login` and choose OpenCode.
3. Optional: check available IDs with `opencode models`.
4. In a chat, choose **OpenCode CLI** as the provider and pick a model such as `opencode/big-pickle`.

The hosted **OpenCode** provider still uses Console credits and hides free models. Its free-tier 429 errors explain how to switch to the CLI bridge. Long conversations are sent as a temporary attached file rather than a command-line argument, so Big Pickle sessions do not hit Windows' “The command line is too long” limit.

### Free and trial model notes

- **OpenRouter** — Free variants are marked `(free)` in the picker, including `baidu/ernie-5.5-flash-preview:free` and the `openrouter/free` router. Free requests are capped at 20 RPM and 50/day below 10 credits, or 1,000/day at 10+ credits, resetting at UTC. Extra keys do not raise the cap. Direct Baidu Qianfan API calls are paid and are not presented as free.
- **Cerebras** — Public models are available through an OpenAI-compatible API. New accounts get a one-time `$5` trial credit for 30 days after adding a verified payment method; this is not a permanent free tier.
- **Google Gemini** — Free-tier availability depends on account and region; Google's catalog may list models your key cannot call.
- **Groq** — The Free Plan has per-model request and token limits; check the Groq dashboard for current quotas.
- **NVIDIA** — Free serverless access is trial-based and governed by the NVIDIA API Trial Terms.

Free and trial availability can change at any time. The picker shows a short notice when a provider publishes a relevant cap or restriction.

### Manage configured providers

Each configured provider has additional actions:

- **Replace key** — Change the stored API key.
- **Delete provider** — Remove the provider configuration.
- **Set as default** — Choose which provider new chats should use by default.

API keys are encrypted by the desktop app and are never displayed again. Keep them private and only configure credentials for providers you trust.

### Project context

The assistant always works inside the current Infinitely project:

- **WordPress project:** the assistant uses WordPress tokens, queries, conditions and small Infinitely context snippets. It does not generate a separate frontend app or raw page HTML files.
- **Normal project:** the assistant writes frontend code for the existing canvas only.
- **No device access:** there are no terminal, device-file, or code-search tools. The assistant cannot read or write files on your computer — every change stays inside the active Infinitely project.

Builder mode plans the whole task before using change tools and continues in one request. It only asks a question when a missing detail could destroy data, change the edit surface, or expose a secret.

Web search is available in Chat and Builder mode in the desktop app. If you ask for a terminal command or a file on your computer, the assistant explains that it works only inside the active project and has no device access. OpenCode CLI models cannot call the app's tools because that bridge sends text only.

## 3. Start a Chat

1. Open the **Chats** tab.
2. Click **New Chat**.
3. Open the chat's options and choose a provider.
4. Select a model supported for chat.
5. Enter your request in the message field.
6. Click the send button or press **Enter**.

Use **Shift + Enter** to insert a line break without sending the message.

For example, in Chat mode you can ask:

> Explain how I can make this section responsive on mobile devices.

Or:

> Suggest three improvements to the visual hierarchy of this landing page.

Chat mode is intended for conversations. Use Builder mode when you want the AI to work on page elements.

## 4. Choose a Mode

The chat header contains **Builder** and **Chat** buttons. Builder can inspect the project and prepare reviewable proposals; Chat can inspect and answer but cannot change anything.

### Chat mode

Use Chat mode to ask questions, discuss ideas, request explanations, and get suggestions without using the Builder-mode editing workflow.

Example:

> Review the structure of a product landing page and suggest a better order for its sections.

### Builder mode

Use Builder mode to request changes to the page through the AI assistant.

1. Select an element on the canvas that you want to modify.
2. Change the mode to **Builder**.
3. Describe the whole task in one message. The assistant plans internally, uses the proper tools, and prepares proposals for you to review.
4. Describe the changes you want.
5. Send the request and inspect the resulting page.

Example:

> Improve this card's layout. Keep its existing content, add more spacing between the title and description, and make the layout adapt to smaller screens.

Builder mode uses the selected element and available project context to help generate changes. The resulting changes depend on the request, the selected element, the configured model, and the current Beta implementation.

**Important:** Inspect AI-generated changes before relying on them. If a result is incomplete or incorrect, refine your request and try again, or make the remaining changes manually.

## 5. Write Better Requests

Clear instructions help the AI understand the intended result.

A useful request describes:

- **Target** — Which element or part of the page should change?
- **Goal** — What should the change accomplish?
- **Appearance** — What layout, spacing, colors, or typography do you want?
- **Constraints** — What existing content or behavior must remain unchanged?

For example, instead of writing:

> Make this better.

Write:

> Improve this hero section for a software product. Keep the existing heading and button text, place the text on the left and the illustration on the right on desktop, and stack them vertically on mobile. Preserve the existing brand colors.

For an existing element, mention the specific changes you want rather than asking the AI to redesign everything when only a small adjustment is needed.

## 6. Attach Files to a Message

AI Builder supports attaching files to provide additional context for a request.

1. Open a chat.
2. Use the file attachment control near the message field.
3. Select the files you want to attach.
4. Confirm your selection.
5. Enter your message and send it.

The selected files are prepared as attachments for the AI request. In WordPress mode, media attachments are retrieved through the project's WordPress media handling.

Example:

> Use the attached reference image to guide the visual direction of this section. Keep the existing content and adapt the design to the current page.

Attachment support may depend on the selected provider, model, file type, and current Beta implementation. Verify that the selected files are appropriate for your request.

Do not attach passwords, private credentials, or other sensitive information.

## 7. Configure a Chat

While viewing a chat, open the options near the message field to access its configuration.

### Provider

Choose the AI provider that should process the conversation.

### Model

Choose a model from the available models for the selected provider. Different models may produce different results or support different capabilities.

If the model list is empty or a request fails, verify the provider configuration and available models before trying again.

### Think

The **Think** control can be enabled before sending a message. Use it when you want to try the assistant's additional thinking option for a request.

Its effect depends on the selected provider and model.

### WordPress context

WordPress token context is automatic for WordPress projects; there is no per-chat switch. The assistant reads real WordPress queries, conditions and builder data through tools instead of guessing token names.

### UI quality and skills

For visual UI work, the AI should follow a strong design bar: clear visual direction, hierarchy, type scale, spacing rhythm, restrained palette, responsive layout, accessible states, and purposeful motion. It should avoid generic AI-template clichés.

Infinitely Studio includes built-in skills the AI can load, including `stunning-ui`, `human-crafted-design`, and `frontend-design`, plus builder/workflow skills. Skills are guidance the model follows; they do not override builder rules or user review.

### Safe incremental changes

AI Builder applies changes as validated proposals. It should prefer several small canvas/CSS/JS proposals over one giant rewrite. It must not clear the page or stylesheet and stream a shorter replacement; unfinished work should continue as incremental patches so a truncated response cannot erase existing content. Always review and apply proposals before treating changes as done.

### Where the assistant writes

Changes follow one routing rulebook, enforced by the builder itself:

- **Open page:** HTML and CSS are edited on the canvas through the editor API; page JavaScript goes to `js/<page>.js`.
- **Other pages:** `editor/pages/<page>.html` + `css/<page>.css`.
- **Shared code:** CSS libraries in `libs/css/<name>.css`, JS libraries in `libs/js/header|footer/<name>.js`, site-wide assets in `global/global.css` / `global/global.js`, media in `assets/`.
- **WordPress projects:** page code lives in WordPress + project data and is published through the plugin REST route with your explicit approval — never as local per-page files.
- **Styling:** Tailwind utility classes when Tailwind is enabled, custom utility classes (`.p-1 { padding: 0.25rem; }`) otherwise. Existing custom CSS is audited and migrated to utilities before it is rewritten.

## 8. Continue a Generated Response

When an assistant response provides a **Continue Generation** action, click it to ask the assistant to continue from where it stopped.

The continuation request instructs the assistant not to repeat previously generated content.

This can be useful when a response is incomplete. However, continuation does not guarantee that the result will be complete or correct, so review the final output.

## 9. Follow Long Requests and Token Usage

While a request is running, the chat shows a compact progress card with the current stage, elapsed time, completed steps, and the selected provider/model. You can keep reading the chat while it works, and **Stop** cancels the request.

When the request finishes, the assistant message shows a usage summary with input, output, and total tokens. Provider-reported counts are shown as exact; when a provider does not report usage, the summary is labelled as an estimate based on the reply length. Set the preferred maximum output length in **Preferences**; longer replies continue automatically.

## 10. Manage Chat History

AI Builder keeps a list of chats associated with the project. You can return to previous conversations and manage them from the **Chats** tab.

### Reopen a chat

Click a chat in the list to open it and view its conversation.

### Rename a chat

1. Open the chat's options.
2. Choose **Edit Chat**.
3. Edit the chat name.
4. Finish editing the name.

### Pin a chat

Use **Pin Chat** to keep an important conversation in the **Pinned** section. Use **Unpin Chat** to remove it from that section.

Pinned chats are displayed separately from unpinned chats.

### Delete a chat

1. Open the chat's options.
2. Choose **Delete Chat**.
3. Confirm that you no longer need the conversation.

Deleting a chat removes it from the project's chat list and deletes its associated conversation file. Do not delete a chat if you still need its history.

## 11. Review AI-Generated Changes

Builder mode can generate HTML, CSS, and JavaScript-related changes through the editor's existing component and styling workflows. Changes are proposed as validated, reviewable edits rather than blind rewrites.

After a Builder-mode request:

1. Inspect the updated element or section on the canvas.
2. Check content, structure, styling, responsive behavior, and accessibility.
3. Test any affected interactions or dynamic behavior.
4. Correct anything that does not match your request.
5. Save or verify the project state before continuing with substantial changes.

Expect incremental proposals for larger tasks. If the AI continues a long task, it should patch remaining work instead of replacing the whole page or stylesheet. AI-generated output should be treated as a starting point, not as a guarantee of production-ready code.

## 12. Troubleshooting

**The assistant cannot send a message.**

Check that a provider and a valid chat model are selected. Also verify that the provider's configuration and API key are correct.

**No models are available.**

Check the selected provider and its configuration. The available models depend on the provider and the current integration.

**The AI does not make the requested page change.**

Make sure you are using Builder mode and have selected the intended element. Rewrite the request to identify the target, desired result, and constraints more clearly.

**The generated result is incomplete.**

Use **Continue Generation** if the action is available, or send a follow-up request that identifies what remains unfinished.

**The result is incorrect or changes too much.**

Specify what must remain unchanged and request a smaller, more targeted modification. Review the resulting page and correct it manually when necessary.

**A feature or control described here looks different.**

AI Builder is a Beta feature. Its interface and behavior may change between updates, so use the controls available in your current version as the source of truth.

## 13. Extend AI Builder with Your Own Tools and Skills

You can teach AI Builder (and the MCP agent) new abilities in two ways:

- **Skills — anyone can add them** from **Preferences → Skills manager**: write or upload a Markdown guide, and it is saved (encrypted) for this app install and available to both agents. No code needed.
- **Tools — developer-level (for now)**: JavaScript modules in `src/ai/extensions/*.js`. A tool is a function the model can call: read project data, call an API, or prepare a proposal the user applies. These are bundled with the app, so adding one is done in the project source (live in dev; a packaged build needs a rebuild). Tools defined at runtime by end users — no code, no source access — are planned (OpenAPI-described API actions first, then sandboxed JavaScript), and they will use the same shared registry.

Tools and skills are registered **once** and are available to both agents: the AI Builder panel calls them natively, and any connected MCP client lists them with `inf_ai_tools_list` and runs them with `inf_ai_tools_run` (skills: `inf_ai_skills_list` / `inf_ai_skill_read`).

```js
// src/ai/extensions/brand-tools.js
export const tools = [
  {
    name: "get_brand_colors",
    description: "Return the saved brand colours of this project.",
    parameters: { type: "object", properties: {} },
    mode: "read",
    handler: async (args, ctx) => ({
      colors: (await ctx.getProjectData()).brandColors || [],
    }),
  },
];
```

A tool that changes the project uses `mode: "builder"` and returns `ctx.createProposal(...)` with `apply`/`undo` functions — so the user reviews and applies it, and can undo it. Tools that modify the project can never bypass this review step.

See **Extending AI and MCP** (`public/docs/builder/extensions.md`) for the full contract: the handler context, validation rules, limits, and the MCP-side behavior.

## Beta Notice

AI Builder is under active development. This documentation describes the current implementation and is not a promise that every capability will remain unchanged.

As Infinitely Studio receives updates, AI Builder may gain new features, improve existing workflows, change its interface, or revise how providers, models, attachments, and page editing are handled. This guide should evolve alongside those changes.

## Related Features

- **Pages** — Manage project pages and WordPress content.
- **Styling** — Customize element appearance.
- **Traits** — Configure element properties.
- **Code Editor** — Inspect and edit project code.
- **Motion Builder** — Configure motion effects.
- **Extending AI and MCP** — Add your own JS MCP tools, Infinitely AI tools, and AI skills.