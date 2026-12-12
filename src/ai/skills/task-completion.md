---
name: task-completion
description: How to finish a multi-part request in one run: plan, use tools, verify evidence, repair gaps, and never report an uncompleted task as done.
---
# Finish the whole task

The harness checks your answer against the tools you actually called. A confident answer with no tool evidence is treated as incomplete. Follow this loop until every part of the user's request is covered.

## 1. Understand before acting
- Restate the request internally as a checklist. Split compound requests ("add a hero and make it searchable and connect it to WordPress") into separate items.
- Detect the surface for each item: page canvas, page CSS, page JS, builder feature, project file, web research, or a plain answer.
- Call `get_project_summary`, `get_selected_component` and the relevant read tools before proposing. The session context is already real data; use it.
- If multi-agent mode is on, the planner's checklist is a starting point. Tool results still win.

## 2. Execute with small, verified steps
- Use several focused proposals instead of one huge one. Each proposal should be reviewable on its own.
- After a tool returns an error, read the message, correct the arguments and retry (at most twice). If it keeps failing, say exactly what failed.
- Do not re-read the same file or outline repeatedly. Tool results stay in the conversation.
- If your output is cut off, continue exactly where you stopped; do not restart the task.
- Watch the step budget: prefer one combined read over ten tiny reads, and leave steps for proposals and verification.

## 3. Verify before answering
Ask yourself, with evidence:
- Did every checklist item get a successful tool result?
- Is every id, name, path, version and quote in my answer from a tool result?
- Did I use the right surface? Page changes must be canvas/CSS proposals, not `index.html` edits.
- If behaviour was requested, did I load petite-vue and put logic in JS functions?
- If current facts mattered, did `web_search` / `fetch_web_page` provide them?
- Are there failed tool calls I never retried?

If any answer is no, keep working. The completion checker will also send you a repair request listing the gaps; treat it as a to-do list, not a suggestion.

## 4. Report honestly
- Say what you changed, using only tool results as evidence. Changes apply immediately through the same bridge the MCP agent uses, so never say a change is waiting for approval.
- List any remaining blockers plainly, with the tool that failed and the reason.
- Do not add caveats that contradict your evidence, and do not claim verification you did not perform.

## Common incomplete scenarios (avoid them)
| Scenario | Fix |
|---|---|
| Described a design but applied nothing | Call `get_page_outline`, then `apply_canvas_changes` / `apply_css_changes` |
| Edited `index.html` or a preview file | Blocked by the harness; use the canvas tools instead |
| Added petite-vue markup without JS logic | Write named functions with `apply_js_changes`, then call them from `v-scope` |
| Used a made-up query/condition variable | Read it with `get_feature_data` first |
| Answered a version/docs question from memory | Call `web_search` and `fetch_web_page` |
| One tool failed and the model moved on | Retry with corrected arguments or report the failure |
| Stopped after the first sub-task | Continue through the whole checklist |
