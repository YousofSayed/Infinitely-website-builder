import { analyzeTask, checkCompletion, repairPrompt, taskCard } from "@/ai/completion";
import {
  compactState,
  conversationTokens,
  createMemory,
  isContextOverflow,
  prepareConversation,
  recordFact,
  recordProposal,
  recordTool,
  resolveBudget,
} from "@/ai/context";
import { runPlanner, runReviewer } from "@/ai/multiAgent";
import { clip, trimHistory } from "@/ai/text";

// The harness: reads the real session before the model answers, keeps a small
// model inside its context window, verifies the result against tool evidence,
// and sends a focused repair step when the task is not actually finished.

const CONTINUE_PROMPT =
  "Your last message was cut off by the output limit. Continue exactly where you stopped, without repeating anything and without deleting or replacing work that already succeeded. If you were in the middle of a tool call, send only the remaining small operations again; split big changes into several small apply_* calls. Never clear page HTML/CSS and rewrite it as one streamed write.";
const COMPACT_PROMPT =
  "The context window was full, so older tool output was compacted. Use the checkpoint and working memory, do not restart, and finish the remaining checklist items now with the correct tools.";
const AUTO_CONTINUE_PROMPT =
  "Continue the current task from the last tool result. Do not finish until every requested part is complete, and do not repeat finished work, remove it, or ask permission to proceed. Send only the remaining small operations; never replace the whole page or stylesheet in one streamed write.";
const CLAIMS = /\b(i(?:'ve| have)?\s+(?:just\s+)?(?:applied|updated|changed|added|removed|fixed|created|modified|replaced|edited)|has been (?:applied|updated|changed|fixed)|done[!.])/i;
const MAX_REPAIRS = 2;
const MAX_COMPACTIONS = 2;
const PLANNER_TOOLS = [
  "get_project_summary",
  "get_page_outline",
  "get_selected_component",
  "get_page_code",
  "get_project_settings",
  "get_feature_data",
  "get_builder_docs",
  "web_search",
  "fetch_web_page",
  "use_skill",
];

export async function runAgent({
  client,
  provider,
  model,
  modelInfo,
  settings,
  system,
  history = [],
  userContent,
  toolbox,
  maxTokens,
  think = false,
  signal,
  onEvent = () => {},
  maxSteps = 16,
  maxContinues = 4,
  contextBudget,
  preflight = true,
  multiAgent = false,
  task,
}) {
  const goal = String(task || (typeof userContent === "string" ? userContent : "") || "").slice(0, 8000);
  const analysis = analyzeTask(goal);
  let budget = resolveBudget({
    model: modelInfo || (typeof model === "object" ? model : null),
    maxTokens,
    settings,
  });
  if (Number(contextBudget) > 0) budget.budget = Math.min(budget.budget, Number(contextBudget));

  let convo = [...trimHistory(history, budget.historyBudget)];
  const memory = createMemory();
  const tools = toolbox.definitions();
  const mode = tools.some((tool) => tool.name.startsWith("apply_")) ? "builder" : "chat";
  const steps = [];
  const warnings = [];
  let text = "";
  let continues = 0;
  let compactions = 0;
  let autoContinues = 0;
  let repairs = 0;
  let stopReason = "end";
  let usage = { input: 0, output: 0, total: 0 };
  const addUsage = (value) => {
    if (!value) return;
    const input = usage.input + (Number(value.input) || 0);
    const output = usage.output + (Number(value.output) || 0);
    usage = { input, output, total: Number(value.total) || input + output };
  };
  let plan = "";
  const knownProposals = new Set();
  let tail = [];
  let pending = userContent;
  const stepCeiling = maxSteps + maxContinues * Math.min(8, maxSteps);

  let systemPrompt = `${system}\n\n${taskCard(analysis)}`;

  // Read the live session before the model answers. This is what stops a small
  // model from inventing ids or editing the wrong surface.
  if (preflight) {
    const names = new Set(tools.map((tool) => tool.name));
    const parts = [];
    for (const [name, title] of [
      ["get_selected_component", "Selected component"],
      ["get_project_settings", "Project settings"],
    ]) {
      if (!names.has(name)) continue;
      onEvent({ type: "tool_start", id: `pre-${name}`, name, args: {} });
      let outcome;
      try {
        outcome = await toolbox.execute(name, {});
      } catch (error) {
        outcome = { isError: true, content: error?.message || String(error) };
      }
      steps.push({ id: `pre-${name}`, name, ok: !outcome.isError, summary: "" });
      onEvent({ type: "tool_end", id: `pre-${name}`, name, ok: !outcome.isError, summary: "" });
      if (!outcome.isError) {
        parts.push(`${title}:\n${clip(outcome.content, 3500)}`);
        recordTool(memory, name, outcome, {});
      }
    }
    if (parts.length)
      systemPrompt += `\n\nSESSION CONTEXT (real data read before you answer)\n${parts.join("\n\n")}`;
  }

  // Optional specialists. The planner is read-only and runs before the build;
  // the reviewer is read-only and runs after it. Only the main agent can propose.
  if (multiAgent && !signal?.aborted) {
    const readOnlyTools = tools.filter(
      (tool) => !tool.name.startsWith("apply_") && PLANNER_TOOLS.includes(tool.name),
    );
    plan = await runPlanner({
      client,
      provider,
      model,
      task: goal,
      toolbox,
      readOnlyTools,
      maxTokens: Math.min(900, Math.max(400, Math.floor(maxTokens / 6) || 900)),
      signal,
      onEvent,
      usageSink: addUsage,
    });
    if (plan && !/^\(planner unavailable/i.test(plan)) {
      systemPrompt += `\n\nPLAN FROM THE PLANNER AGENT (follow it, but tool results win)\n${clip(plan, 5000)}`;
      recordFact(memory, `Planner surface: ${plan.split("\n")[0].slice(0, 200)}`);
      onEvent({ type: "agent_note", agent: "planner", note: clip(plan, 1500) });
    }
  }

  let step = 0;
  while (step < stepCeiling) {
    if (signal?.aborted) return finish("aborted");
    step++;
    if (
      step > maxSteps &&
      (step - maxSteps) % Math.min(8, maxSteps) === 1 &&
      autoContinues < maxContinues &&
      !pending
    ) {
      autoContinues++;
      pending = AUTO_CONTINUE_PROMPT;
      onEvent({ type: "continue", count: continues + autoContinues });
      recordFact(memory, "Auto-continued the task; do not finish until every part is complete.");
    }
    onEvent({ type: "step", step, budget: budget.budget });

    // OpenCode-style proactive compaction: leave room before the provider rejects
    // the request. The structured checkpoint keeps the unfinished work explicit.
    const estimate = conversationTokens(
      [
        ...convo,
        ...tail,
        ...(pending ? [{ role: "user", content: pending }] : []),
      ],
      systemPrompt,
    );
    if (estimate > budget.budget * 0.9 && compactions < MAX_COMPACTIONS) {
      compactions++;
      const compacted = compactState({
        history: convo,
        tail,
        system: systemPrompt,
        budget,
        memory,
        task: goal,
        text,
        steps,
        proposals: toolbox.proposals,
      });
      convo = compacted.history;
      tail = compacted.tail;
      budget = compacted.budget;
      pending = pending ? `${pending}\n\n${COMPACT_PROMPT}` : COMPACT_PROMPT;
      onEvent({
        type: "compact",
        count: compactions,
        before: compacted.before,
        after: compacted.after,
        dropped: compacted.dropped,
        proactive: true,
      });
    }

    const view = prepareConversation({
      system: systemPrompt,
      history: convo,
      tail,
      userContent: pending,
      budget,
      memory,
      task: goal,
    });
    pending = "";

    let result;
    const textBeforeCall = text.length;
    try {
      result = await client.chat(
        {
          provider,
          model,
          system: systemPrompt,
          messages: view.messages,
          tools,
          maxTokens,
          temperature: 0.2,
          think,
        },
        (event) => {
          if (event.type === "text") onEvent({ type: "text", delta: event.delta });
          else if (event.type === "reasoning") onEvent({ type: "reasoning", delta: event.delta });
        },
      );
    } catch (error) {
      if (signal?.aborted) return finish("aborted");
      if (!isContextOverflow(error?.message || error)) throw error;

      // Drop any partial text already shown, then compact and retry automatically.
      text = text.slice(0, textBeforeCall);
      onEvent({ type: "reset_text", length: textBeforeCall });
      if (compactions >= MAX_COMPACTIONS) {
        warnings.push(
          "The model's context window is still full after automatic compaction. The task is paused, not lost; press Continue to resume with a smaller request or choose a model with a larger window.",
        );
        return finish("context");
      }

      compactions++;
      const compacted = compactState({
        history: convo,
        tail,
        system: systemPrompt,
        budget,
        memory,
        task: goal,
        text,
        steps,
        proposals: toolbox.proposals,
      });
      convo = compacted.history;
      tail = compacted.tail;
      budget = compacted.budget;
      pending = COMPACT_PROMPT;
      onEvent({
        type: "compact",
        count: compactions,
        before: compacted.before,
        after: compacted.after,
        dropped: compacted.dropped,
      });
      continue;
    }
    if (result.usage) addUsage(result.usage);
    if (result.stopReason === "aborted" || signal?.aborted) {
      text += result.text || "";
      return finish("aborted");
    }

    text += result.text || "";

    if (result.stopReason === "length") {
      // Partial tool calls cannot be echoed back safely; keep the text only.
      tail.push({ role: "assistant", content: result.text || "" });
      if (continues >= maxContinues) {
        warnings.push("The answer is still too long after several continuations. Press Continue to resume in smaller parts.");
        return finish("length");
      }
      continues++;
      onEvent({ type: "continue", count: continues });
      pending = CONTINUE_PROMPT;
      text += "\n";
      continue;
    }

    if (result.stopReason === "refusal") return finish("refusal");

    const calls = result.toolCalls || [];
    tail.push({
      role: "assistant",
      content: result.text || "",
      toolCalls: calls.length ? calls : undefined,
      providerData: result.providerData,
    });

    if (!calls.length) {
      const check = checkCompletion({
        task: goal,
        analysis,
        text,
        steps,
        proposals: toolbox.proposals,
        mode,
        stopReason: "end",
        loadedSkills: [...(toolbox.loadedSkills || [])],
      });
      warnings.push(...check.warnings);

      // The reviewer is a second model call that verifies builder work. When
      // the turn produced no proposals there is nothing to review - skipping
      // it ends simple/answers-only turns right after the text finishes
      // instead of hanging on "Reviewing…" for minutes on slow/free models.
      if (
        multiAgent &&
        toolbox.proposals.length > 0 &&
        repairs < MAX_REPAIRS &&
        !signal?.aborted
      ) {
        const review = await runReviewer({
          client,
          provider,
          model,
          task: goal,
          plan,
          answer: text,
          steps,
          proposals: toolbox.proposals,
          toolbox,
          maxTokens: Math.min(700, Math.max(300, Math.floor(maxTokens / 8) || 700)),
          signal,
          onEvent,
          usageSink: addUsage,
        });
        onEvent({ type: "agent_note", agent: "reviewer", note: clip(review.raw, 1500) });
        if (!review.ok && review.gaps.length) {
          repairs++;
          recordFact(memory, `Reviewer found: ${review.gaps[0].slice(0, 200)}`);
          pending = repairPrompt(review.gaps.map((gap) => `- ${gap}`).join("\n"));
          onEvent({ type: "repair", count: repairs });
          continue;
        }
      }

      if (check.missing.length && repairs < MAX_REPAIRS && !signal?.aborted) {
        repairs++;
        pending = repairPrompt(check.repair);
        onEvent({ type: "repair", count: repairs });
        continue;
      }
      return finish("end");
    }

    for (const call of calls) {
      onEvent({ type: "tool_start", id: call.id, name: call.name, args: call.args });
      let outcome;
      if (call.args == null)
        outcome = {
          isError: true,
          content: `${call.argsError || "Invalid arguments"}. Send the call again with valid JSON arguments.`,
        };
      else {
        try {
          outcome = await toolbox.execute(call.name, call.args);
        } catch (error) {
          outcome = { isError: true, content: `${call.name} failed: ${error?.message || error}` };
        }
      }
      const summary = String(outcome.content || "").split("\n")[0].slice(0, 160);
      steps.push({ id: call.id, name: call.name, ok: !outcome.isError, summary });
      tail.push({
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        content: clip(outcome.content || "", 12000),
      });
      onEvent({ type: "tool_end", id: call.id, name: call.name, ok: !outcome.isError, summary });

      recordTool(memory, call.name, outcome, call.args);
      if (call.name === "use_skill") recordFact(memory, `Loaded skill: ${call.args?.name || "unknown"}`);
      if (call.name === "web_search" && !outcome.isError)
        recordFact(memory, `Web research used for: ${String(call.args?.query || "").slice(0, 140)}`);

      // Changes are applied inside the tool call (same bridge the MCP agent
      // uses), so there is nothing to stage or review: only memory is updated.
      for (const proposal of toolbox.proposals) {
        if (!knownProposals.has(proposal.id)) {
          knownProposals.add(proposal.id);
          recordProposal(memory, proposal);
        }
      }
    }
  }

  warnings.push(
    `Reached the safety limit after ${step} steps and ${autoContinues} automatic continuations. The task is paused, not lost; press Continue to resume.`,
  );
  return finish("max_steps");

  function finish(reason) {
    stopReason = reason;
    const proposals = toolbox.proposals;
    if (reason === "end" && !proposals.length && CLAIMS.test(text) && mode === "builder") {
      warnings.push("The assistant described changes, but no change tool succeeded, so nothing in your project changed.");
    }
    if (reason === "end" && typeof toolbox.verify === "function") warnings.push(...toolbox.verify(text));
    return {
      text: text.trim(),
      steps,
      proposals,
      warnings: [...new Set(warnings)],
      stopReason,
      usage,
      aborted: reason === "aborted",
    };
  }
}
