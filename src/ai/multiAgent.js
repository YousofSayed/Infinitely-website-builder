import { clip } from "@/ai/text";

// Optional multi-agent execution. Specialists are read-only: only the main builder
// agent can create proposals, so enabling this can never apply a change the user
// did not review. Planner runs before the build; reviewer runs after it and can
// trigger one focused repair step.

const SUB_SYSTEM =
  "You are a specialist assistant inside Infinitely Studio, a visual website builder. Be concise and factual. Only use information returned by tools. Never invent ids, files, settings or results. Never claim that a change was applied; changes are only proposed for the user to review.";

async function runSubAgent({
  client,
  provider,
  model,
  prompt,
  system = SUB_SYSTEM,
  tools = [],
  toolbox,
  maxTokens = 900,
  signal,
  onEvent = () => {},
  usageSink = null,
  maxSteps = 4,
  label = "agent",
}) {
  const allowed = new Set(tools.map((tool) => tool.name));
  const convo = [{ role: "user", content: prompt }];
  let text = "";

  for (let step = 1; step <= maxSteps; step++) {
    if (signal?.aborted) break;
    onEvent({ type: "agent_step", agent: label, step });
    let result;
    try {
      result = await client.chat(
        { provider, model, system, messages: convo, tools, maxTokens, temperature: 0.1 },
        (event) => {
          if (event.type === "text") onEvent({ type: "agent_text", agent: label, delta: event.delta });
        },
      );
    } catch (error) {
      if (signal?.aborted) break;
      return `(${label} unavailable: ${error?.message || error})`;
    }
    text += result.text || "";
    if (result.usage) usageSink?.(result.usage);
    const calls = (result.toolCalls || []).filter((call) => allowed.has(call.name) && call.args != null);
    convo.push({
      role: "assistant",
      content: result.text || "",
      toolCalls: calls.length ? calls : undefined,
    });
    if (!calls.length || result.stopReason === "length") break;

    for (const call of calls) {
      onEvent({ type: "tool_start", id: `${label}-${call.id}`, name: call.name, args: call.args });
      let outcome;
      try {
        outcome = await toolbox.execute(call.name, call.args);
      } catch (error) {
        outcome = { isError: true, content: error?.message || String(error) };
      }
      convo.push({
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        content: clip(outcome.content || "", 4000),
      });
      onEvent({
        type: "tool_end",
        id: `${label}-${call.id}`,
        name: call.name,
        ok: !outcome.isError,
        summary: String(outcome.content || "").split("\n")[0].slice(0, 160),
      });
    }
  }
  return text.trim();
}

const summaryOfSteps = (steps = []) =>
  steps
    .map((step) => `${step.ok ? "OK" : "FAILED"} ${step.name}: ${String(step.summary || "").slice(0, 120)}`)
    .join("\n");

const summaryOfProposals = (proposals = []) =>
  proposals
    .map((proposal) => `${proposal.kind}: ${proposal.title}${proposal.status === "failed" ? " [FAILED]" : ""}`)
    .join("\n");

export async function runPlanner({
  client,
  provider,
  model,
  task,
  toolbox,
  readOnlyTools = [],
  maxTokens,
  signal,
  onEvent,
  usageSink,
}) {
  const prompt = [
    "TASK GIVEN BY THE USER:",
    task,
    "",
    "You are the PLANNER. Do not write code and do not create proposals. Use the read tools to inspect the real page/project when needed (at most 4 steps), then return a short execution plan:",
    "1. SURFACE: which surface must be edited (editor canvas / CSS / page JS / builder feature / project file / answer only).",
    "2. CHECKLIST: ordered, testable steps that cover the whole request.",
    "3. TOOLS: the exact tools the builder should call.",
    "4. RISKS: anything that could make this incomplete, including missing current information.",
    "Respect the builder's current mode and project context: WordPress projects use WordPress tokens, queries, conditions and small Infinitely snippets; normal projects stay frontend-only for the existing canvas. Keep every change inside the current Infinitely project.",
    "Plan a one-request completion: include every requested item and the exact tool calls, and do not ask the user to approve the plan. Keep it under 500 words. Never suggest editing index.html, generated preview files or OPFS output files for a page change.",
  ].join("\n");
  return runSubAgent({
    client,
    provider,
    model,
    prompt,
    tools: readOnlyTools,
    toolbox,
    maxTokens,
    signal,
    onEvent,
    usageSink,
    maxSteps: 4,
    label: "planner",
  });
}

export async function runReviewer({
  client,
  provider,
  model,
  task,
  plan,
  answer,
  steps,
  proposals,
  toolbox,
  maxTokens,
  signal,
  onEvent,
  usageSink,
}) {
  const prompt = [
    "TASK GIVEN BY THE USER:",
    task,
    "",
    "PLAN:",
    clip(plan || "(none)", 2500),
    "",
    "BUILDER'S ANSWER:",
    clip(answer || "(empty)", 4000),
    "",
    "TOOL STEPS:",
    clip(summaryOfSteps(steps), 3000),
    "",
    "PROPOSALS:",
    clip(summaryOfProposals(proposals) || "(none)", 2000),
    "",
    "You are the REVIEWER. Decide whether the task is fully covered. Check: every requested part, correct surface (editor canvas for page edits, WordPress tokens for WordPress projects, frontend-only for normal projects), changes kept inside the Infinitely project, successful tool evidence, no unverified claims, petite-vue used for interactive behaviour, web evidence for current facts.",
    'If something is missing, reply with a line "MISSING: <specific gap>" for each gap (max 5 lines). If everything is covered, reply exactly "OK". Do not repeat the plan and do not write code.',
  ].join("\n");
  const raw = await runSubAgent({
    client,
    provider,
    model,
    prompt,
    tools: [],
    toolbox,
    maxTokens,
    signal,
    onEvent,
    usageSink,
    maxSteps: 1,
    label: "reviewer",
  });
  const gaps = raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[-*]?\s*MISSING:/i.test(line))
    .map((line) => line.replace(/^[-*]?\s*MISSING:\s*/i, ""))
    .slice(0, 5);
  return { ok: /^\s*OK\b/i.test(raw) && gaps.length === 0, gaps, raw };
}
