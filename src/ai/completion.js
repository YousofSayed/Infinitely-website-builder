import { clip } from "@/ai/text";

// Task-completion checks. These run *after* the model has used its tools, so a
// reply that only describes work (or edits the wrong surface) is caught before
// it reaches the user. Checks are deliberately conservative: a false warning is
// cheaper than silently leaving half a task undone.

const CHANGE_VERB = /\b(add|adds|change|changes|make|build|builds|create|creates|fix|fixes|update|updates|remove|removes|replace|edit|design|style|implement|improve|redesign|write|set up|convert)\b|أضف|أضيف|غير|تغيير|عدّل|تعديل|اصنع|انشئ|أنشئ|ابنِ|ابنها|حسّن|أصلح|احذف|صمّم|اكتب|أضف|انشئ|يعمل/i;
const PAGE_NOUN = /\b(page|pages|section|hero|header|footer|nav|menu|button|card|form|layout|html|css|element|component|site|website|landing|banner|background|colour|color|text|title|heading|theme|query|condition|slider|gallery)\b|صفحة|صفحات|قسم|هيدر|فوتر|قائمة|زر|بطاقة|نموذج|تخطيط|موقع|خلفية|لون|نص|عنوان|ثيم|استعلام|شرط|صور|معرض/i;
const BEHAVIOUR = /\b(interactive|interaction|click|toggle|tabs?|modal|dropdown|accordion|counter|form validation|state|reactive|petite|vue|filter|sort|search|cart|slider|behaviour|behavior|animation|motion|hover|scroll)\b|تفاعل|تفاعلي|زر|تبويب|نافذة|قائمة منسدلة|عداد|حالة|فلتر|بحث|سلة|متحرك|حركة|تمرير/i;
const CURRENT_INFO = /\b(latest|current|today|20\d{2}|version|news|docs?|documentation|api reference|up[- ]?to[- ]?date|recent|pricing|changelog|release)\b|أحدث|حالي|اليوم|الإصدار|وثائق|آخر|سعر|تحديث/i;
const CLAIMS = /\b(i(?:'ve| have)?\s+(?:just\s+)?(?:applied|updated|changed|added|removed|fixed|created|modified|replaced|edited)|has been (?:applied|updated|changed|fixed)|done[!.])/i;

export function analyzeTask(task = "") {
  const text = String(task || "");
  return {
    text,
    wantsChange: CHANGE_VERB.test(text) && PAGE_NOUN.test(text),
    wantsBehaviour: BEHAVIOUR.test(text),
    wantsCurrentInfo: CURRENT_INFO.test(text),
  };
}

const proposalKinds = (proposals = []) =>
  proposals.map((proposal) => String(proposal?.kind || "")).join(" ");

/**
 * @returns {{ warnings: string[], missing: string[], repair: string }}
 */
export function checkCompletion({
  task = "",
  analysis,
  text = "",
  steps = [],
  proposals = [],
  mode = "builder",
  stopReason = "end",
  loadedSkills = [],
}) {
  const intent = analysis || analyzeTask(task);
  const warnings = [];
  const missing = [];
  const kinds = proposalKinds(proposals);
  const used = (name) => steps.some((step) => step.name === name);
  const usedOk = (name) => steps.some((step) => step.name === name && step.ok);
  const hasProposal = proposals.length > 0;

  if (stopReason === "refusal") warnings.push("The model declined to answer this request.");
  if (stopReason === "max_steps")
    missing.push("The step limit was reached before the task was verified as complete.");
  if (stopReason === "length")
    missing.push("The answer was cut off by the output limit before the task was verified as complete.");

  if (mode === "builder") {
    if (!hasProposal && intent.wantsChange && CLAIMS.test(text)) {
      missing.push("The reply claims changes were made, but no change tool succeeded and nothing in the project changed.");
    }
    if (intent.wantsChange && !hasProposal) {
      missing.push("The user asked for a change, but nothing was applied through a change tool.");
    }
    const canvasKinds = /canvas|css|theme|feature|interaction|motion|file|custom:|terminal|device/i.test(kinds) || /page/i.test(kinds);
    const pageSurface = /canvas|css|theme|feature|interaction|motion/i.test(kinds);
    if (intent.wantsChange && hasProposal && !canvasKinds) {
      missing.push("The change tools did not touch the page or a builder feature, so the requested change was not applied.");
    }
    if (intent.wantsChange && used("apply_file_edit") && !pageSurface) {
      missing.push("The edit was aimed at a project file instead of the editor canvas. Use get_page_outline and apply_canvas_changes for page changes.");
    }
    if (intent.wantsBehaviour && !usedOk("web_search") && !usedOk("fetch_web_page") && !/interaction|motion|js|behavior|page/i.test(kinds) && !usedOk("apply_js_changes") && !usedOk("apply_interaction")) {
      missing.push("The requested behaviour was not applied. Use petite-vue state in v-scope plus JS functions in apply_js_changes, or apply_interaction for simple events.");
    }
    if (intent.wantsBehaviour && !loadedSkills.includes("petite-vue") && !used("use_skill")) {
      // Guidance only: do not force a repair on its own, since interactions may not need vue.
      warnings.push("For page behaviour, load the petite-vue skill and keep logic in JS functions used by v-scope.");
    }
  }

  if (intent.wantsCurrentInfo && !usedOk("web_search") && !usedOk("fetch_web_page")) {
    missing.push("The request depends on current information, but no web search tool returned evidence.");
  }

  const failed = new Set(
    steps.filter((step) => step.ok === false).map((step) => step.name),
  );
  for (const name of failed) {
    if (!usedOk(name)) missing.push(`The tool ${name} failed and was never retried successfully.`);
  }

  for (const proposal of proposals) {
    if (proposal.status === "failed")
      missing.push(`Change "${proposal.title}" was rejected: ${proposal.error || "unknown error"}.`);
    if (Array.isArray(proposal.warnings) && proposal.warnings.length)
      warnings.push(`"${proposal.title}": ${proposal.warnings.slice(0, 2).join(" ")}`);
  }

  const repair = missing.length
    ? [
        "The task is not finished yet. The completion check found:",
        ...missing.map((item) => `- ${item}`),
        "",
        "Finish the missing parts now with the correct tools, then report only what the tool results prove. Changes are applied immediately by the tools, so never say a change is waiting for approval.",
      ].join("\n")
    : "";

  return { warnings: [...warnings, ...missing.map((m) => `Not complete: ${m}`)], missing, repair };
}

export const taskCard = (analysis) => {
  if (!analysis) return "";
  return [
    "TASK COMPLETION CONTRACT",
    `- Requested change: ${analysis.wantsChange ? "yes" : "not detected"}`,
    `- Page behaviour: ${analysis.wantsBehaviour ? "yes" : "not detected"}`,
    `- Needs current web facts: ${analysis.wantsCurrentInfo ? "yes" : "not detected"}`,
    "- Plan internally as an ordered checklist, then finish every item with tools in this one request instead of asking permission to proceed.",
    "- For page changes, inspect the canvas and apply canvas/CSS changes with apply_canvas_changes / apply_css_changes; never edit index.html or generated preview files.",
    "- WordPress projects use WordPress tokens; normal projects stay frontend-only. Keep every change inside the current Infinitely project.",
    "- For behaviour, use petite-vue: v-scope state in the markup, heavy logic as named functions in the page JS file.",
    "- Before answering, confirm every requested part is backed by a successful tool result. If a tool failed, retry or say exactly what is blocked.",
  ].join("\n");
};

export const repairPrompt = (repair) => `COMPLETION REPAIR REQUEST\n${clip(repair, 6000)}`;
