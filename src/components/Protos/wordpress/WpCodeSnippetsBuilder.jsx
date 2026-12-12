import { Loader } from "@/components/Loader";
import { CodeEditor } from "@/components/Editor/Protos/CodeEditor";
import { Input } from "@/components/Editor/Protos/Input";
import { MiniTitle } from "@/components/Editor/Protos/MiniTitle";
import { Select } from "@/components/Editor/Protos/Select";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { Icons } from "@/components/Icons/Icons";
import { Button } from "@/components/Protos/Button";
import { SwitchButton } from "@/components/Protos/SwitchButton";
import { ShowIf } from "@/components/ShowIf";
import { getProjectId } from "@/helpers/functions";
import {
  useCreateSnippet,
  useDeleteSnippet,
  useExecuteSnippet,
  useSnippetNonce,
  useSnippets,
  useSnippetsCatalog,
  useUpdateSnippet,
  useValidateSnippet,
} from "@/queries/snippets.queries";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

const DEFAULT_CODE =
  "// Write restricted PHP here. Hook variables are already available.\n";

const DEFAULT_DRAFT = {
  id: null,
  name: "",
  description: "",
  hook: "",
  is_filter: false,
  priority: 10,
  accepted_args: 1,
  enabled: true,
  code: DEFAULT_CODE,
};

// ═══════════════════════════════════════════
// Small helpers (plain text only — never render server HTML)
// ═══════════════════════════════════════════
function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    return Object.entries(value).map(([key, item]) =>
      item && typeof item === "object"
        ? { key, ...item }
        : { key, message: String(item) },
    );
  }
  return value === undefined || value === null || value === "" ? [] : [value];
}

function messageText(item) {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    return (
      item.message ||
      item.error ||
      item.text ||
      item.description ||
      item.code ||
      item.key ||
      ""
    );
  }
  return item ? String(item) : "";
}

function textList(value) {
  return asArray(value)
    .map(messageText)
    .filter(Boolean)
    .join(", ");
}

function labelList(value) {
  if (!value || typeof value !== "object") return textList(value);
  return Object.entries(value)
    .map(([key, item]) =>
      `${key}: ${
        item && typeof item === "object" ? JSON.stringify(item) : String(item)
      }`,
    )
    .join(", ");
}

function validationFromError(error) {
  return error?.validation || error?.payload?.validation || null;
}

function validationMessages(validation) {
  return {
    errors: asArray(validation?.errors).map(messageText).filter(Boolean),
    warnings: asArray(validation?.warnings).map(messageText).filter(Boolean),
  };
}

function validationStatus(validation) {
  if (!validation) return "unchecked";
  const ok =
    typeof validation.ok === "boolean"
      ? validation.ok
      : typeof validation.valid === "boolean"
        ? validation.valid
        : null;
  if (ok === true) return "passed";
  if (ok === false) return "failed";
  const { errors } = validationMessages(validation);
  return errors.length ? "failed" : "unchecked";
}

function normalizeSnippet(snippet, index = 0) {
  const id = snippet?.id ?? snippet?.snippet_id ?? index;
  return {
    id,
    name: snippet?.name || snippet?.title || "Unnamed snippet",
    description: snippet?.description || "",
    hook: snippet?.hook || snippet?.hook_name || "",
    is_filter: Boolean(snippet?.is_filter),
    priority: Number(snippet?.priority ?? 10),
    accepted_args: Number(snippet?.accepted_args ?? 1),
    enabled: snippet?.enabled !== false,
    code: typeof snippet?.code === "string" ? snippet.code : "",
    validation: snippet?.validation || null,
  };
}

const Badge = ({ children, className = "" }) => (
  <span
    className={`pointer-events-none rounded-full px-2 py-0.5 text-[10px] font-semibold ${className}`}
  >
    {children}
  </span>
);

const Field = ({ title, children, hint }) => (
  <div className="flex flex-col gap-2 rounded-lg bg-surface-tertiary p-2">
    <MiniTitle className="w-fit !font-medium">{title}</MiniTitle>
    {children}
    {hint && (
      <small className="text-[12px] italic text-slate-200">{hint}</small>
    )}
  </div>
);

const ExecutionResult = ({ execution }) => {
  const shown = execution?.output ?? execution?.return ?? execution;
  const text =
    typeof shown === "string" ? shown : JSON.stringify(shown, null, 2);

  return (
    <section className="flex flex-col gap-2 rounded-lg bg-surface-tertiary p-2">
      <MiniTitle className="w-fit !font-medium">Execution Result</MiniTitle>
      <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface-secondary p-2 font-mono text-xs text-green-400">
        {text || "(no output)"}
      </pre>
    </section>
  );
};

// ═══════════════════════════════════════════
// DETAIL VIEW: Snippet editor
// ═══════════════════════════════════════════
const SnippetDetail = ({
  draft,
  isChanged,
  isValidating,
  isSaving,
  isExecuting,
  validation,
  execution,
  hooks,
  hookKeywords,
  allowedVariables,
  allowedFunctions,
  allowedConstants,
  safety,
  rules,
  limits,
  onBack,
  onFieldChange,
  onHookChange,
  onValidate,
  onSave,
  onExecute,
}) => {
  const hookMeta = hooks[draft.hook] || {};
  const hookType = String(hookMeta?.type || "manual").toLowerCase();
  const isManualHook = hookType === "manual";
  const isHookManaged = Boolean(draft.hook) && !isManualHook;
  const { errors, warnings } = validationMessages(validation);

  return (
    <section className="flex h-full max-h-full w-full flex-col gap-2 overflow-y-auto overflow-x-hidden bg-surface-secondary p-2 hideScrollBar auto-animate">
      <header className="sticky left-0 top-0 z-50 flex gap-2">
        <section
          className="flex w-full cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-lg bg-surface-tertiary p-3 transition-all hover:bg-brand-primary"
          onClick={onBack}
        >
          <div className="flex items-center gap-2">
            <i className="block rotate-90">
              <Icons.arrow />
            </i>
            <h1 className="select-none text-nowrap font-semibold capitalize text-text-primary">
              Go To Snippets
            </h1>
          </div>
        </section>
      </header>

      <ShowIf condition={isChanged}>
        <span className="animate-pulse rounded-lg bg-surface-tertiary p-2 text-xs font-medium text-yellow-500">
          ● Unsaved Changes
        </span>
      </ShowIf>

      <Field title="Snippet Name">
        <Input
          className="bg-surface-secondary"
          placeholder="e.g. Custom Header Notice"
          value={draft.name}
          onInput={(e) => onFieldChange("name", e.target.value)}
        />
      </Field>

      <Field title="Description">
        <Input
          className="bg-surface-secondary"
          placeholder="What does this snippet do?"
          value={draft.description}
          onInput={(e) => onFieldChange("description", e.target.value)}
        />
      </Field>

      <Field
        title="WordPress Hook"
        hint={hookMeta?.description || "Choose a hook from the WordPress catalog."}
      >
        <Select
          className="!p-[unset]"
          inputClassName="!p-2 bg-surface-secondary text-xs"
          placeholder="Select a hook"
          value={draft.hook}
          keywords={hookKeywords}
          onAll={onHookChange}
        />
        <div className="flex flex-wrap gap-2 text-[11px] text-slate-200">
          <span>Type: {hookType}</span>
          <span>Arguments: {textList(hookMeta?.args) || "none"}</span>
          {hookMeta?.source && <span>Source: {hookMeta.source}</span>}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Field title="Priority">
          <Input
            className="bg-surface-secondary"
            type="number"
            value={draft.priority}
            onInput={(e) => onFieldChange("priority", Number(e.target.value))}
          />
        </Field>
        <Field
          title="Accepted Args"
          hint={
            isHookManaged
              ? "Set automatically from the hook catalog."
              : "Manual hooks accept any argument count."
          }
        >
          <Input
            className="bg-surface-secondary"
            type="number"
            min={0}
            disabled={isHookManaged}
            value={draft.accepted_args}
            onInput={(e) =>
              onFieldChange("accepted_args", Number(e.target.value))
            }
          />
        </Field>
      </div>

      <section className="flex flex-col gap-2 rounded-lg bg-surface-tertiary p-2">
        <div className="flex items-center justify-between gap-2">
          <MiniTitle className="w-fit !font-medium">Enabled</MiniTitle>
          <SwitchButton
            tooltipTitle="Enable this snippet"
            defaultValue={Boolean(draft.enabled)}
            onSwitch={(value) => onFieldChange("enabled", value)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <MiniTitle className="w-fit !font-medium">Is Filter</MiniTitle>
          <SwitchButton
            tooltipTitle={
              isHookManaged
                ? "Set automatically from the hook catalog"
                : "Return a value to the hook"
            }
            disabled={isHookManaged}
            defaultValue={Boolean(draft.is_filter)}
            onSwitch={(value) => onFieldChange("is_filter", value)}
          />
        </div>
        {isHookManaged && (
          <small className="text-[12px] italic text-slate-200">
            This hook sets is_filter and accepted_args automatically.
          </small>
        )}
        {isManualHook && (
          <small className="text-[12px] italic text-slate-200">
            Manual snippets allow custom filter behavior and argument counts.
          </small>
        )}
      </section>

      <Field
        title="PHP Code"
        hint="PHP body only (no opening/closing tags). Local variables are allowed; superglobals, $GLOBALS and $this are blocked. Only metadata and PHP source are stored."
      >
        <div className="h-[320px] min-h-[240px] w-full overflow-hidden rounded-lg border border-border-default">
          <CodeEditor
            key={`snippet-code-${draft.id || "new"}`}
            mcpEditorId={`wpSnippet.${draft.id || "new"}`}
            mcpEditorLabel="WordPress snippet PHP"
            props={{
              language: "php",
              value: draft.code || "",
              onChange: (value) => onFieldChange("code", value),
            }}
          />
        </div>
      </Field>

      <ShowIf
        condition={Boolean(
          allowedVariables.length ||
            allowedFunctions.length ||
            allowedConstants.length ||
            safety.length ||
            rules.length ||
            Object.keys(limits || {}).length,
        )}
      >
        <section className="flex flex-col gap-1 rounded-lg bg-surface-tertiary p-2 text-[11px] text-slate-200">
          <ShowIf condition={Boolean(allowedVariables.length)}>
            <span>Allowed variables: {textList(allowedVariables)}</span>
          </ShowIf>
          <ShowIf condition={Boolean(allowedFunctions.length)}>
            <span>Allowed functions: {textList(allowedFunctions)}</span>
          </ShowIf>
          <ShowIf condition={Boolean(allowedConstants.length)}>
            <span>Allowed constants: {textList(allowedConstants)}</span>
          </ShowIf>
          <ShowIf condition={Boolean(safety.length)}>
            <span>Safety: {textList(safety)}</span>
          </ShowIf>
          <ShowIf condition={Boolean(rules.length)}>
            <span>Rules: {textList(rules)}</span>
          </ShowIf>
          <ShowIf condition={Boolean(Object.keys(limits || {}).length)}>
            <span>Limits: {labelList(limits)}</span>
          </ShowIf>
        </section>
      </ShowIf>

      <ShowIf condition={Boolean(validation)}>
        <section className="flex flex-col gap-1 rounded-lg bg-surface-tertiary p-2">
          <MiniTitle className="w-fit !font-medium">Validation</MiniTitle>
          <span
            className={`text-xs font-semibold ${
              validationStatus(validation) === "passed"
                ? "text-green-400"
                : validationStatus(validation) === "failed"
                  ? "text-red-400"
                  : "text-yellow-400"
            }`}
          >
            {validationStatus(validation) === "passed"
              ? "PHP syntax OK"
              : validationStatus(validation) === "failed"
                ? "Validation failed"
                : "Not validated yet"}
          </span>
          {errors.map((error, index) => (
            <p key={`err-${index}`} className="text-xs text-red-400">
              • {error}
            </p>
          ))}
          {warnings.map((warning, index) => (
            <p key={`warn-${index}`} className="text-xs text-yellow-400">
              • {warning}
            </p>
          ))}
        </section>
      </ShowIf>

      <ShowIf condition={Boolean(execution)}>
        <ExecutionResult execution={execution} />
      </ShowIf>

      <footer className="sticky bottom-0 flex flex-wrap gap-2 bg-surface-secondary py-2">
        <Button
          className="justify-center !px-3 text-xs"
          disabled={isValidating || isSaving || !draft.code?.trim()}
          onClick={onValidate}
        >
          Validate
        </Button>
        <Button
          className="justify-center !px-3 text-xs"
          disabled={isSaving || isValidating || !draft.name?.trim() || !draft.code?.trim()}
          onClick={onSave}
        >
          Save
        </Button>
        <Button
          className="justify-center !px-3 text-xs"
          disabled={isExecuting || !draft.id}
          onClick={onExecute}
        >
          Execute
        </Button>
        <Button
          className="justify-center border border-border-default !bg-surface-tertiary !px-3 text-xs hover:!bg-brand-primary"
          onClick={onBack}
        >
          Back
        </Button>
      </footer>
    </section>
  );
};

// ═══════════════════════════════════════════
// LIST VIEW: All snippets
// ═══════════════════════════════════════════
export const WpCodeSnippetsBuilder = () => {
  // eslint-disable-next-line no-unused-vars
  const projectId = getProjectId();
  const [newSnippetName, setNewSnippetName] = useState("");
  const [selectedSnippetId, setSelectedSnippetId] = useState(null);
  const [draft, setDraft] = useState({ ...DEFAULT_DRAFT });
  const [isChanged, setIsChanged] = useState(false);
  const [validation, setValidation] = useState(null);
  const [execution, setExecution] = useState(null);

  const nonceQuery = useSnippetNonce();
  const nonce = nonceQuery.data || "";
  const catalogQuery = useSnippetsCatalog(nonce);
  const snippetsQuery = useSnippets(nonce);

  const {
    mutateAsync: validateSnippet,
    isPending: isValidating,
  } = useValidateSnippet();
  const { mutateAsync: createSnippet, isPending: isCreating } =
    useCreateSnippet();
  const { mutateAsync: updateSnippet, isPending: isUpdating } =
    useUpdateSnippet();
  const { mutateAsync: deleteSnippet, isPending: isDeleting } =
    useDeleteSnippet();
  const { mutateAsync: executeSnippet, isPending: isExecuting } =
    useExecuteSnippet();

  const catalog = catalogQuery.data || {};
  const snippets = snippetsQuery.data || [];
  const hooks = useMemo(
    () =>
      catalog?.hooks && typeof catalog.hooks === "object" ? catalog.hooks : {},
    [catalog],
  );
  const hookKeywords = useMemo(
    () =>
      Object.entries(hooks).map(([name, meta]) => ({
        value: name,
        title: meta?.source ? `${name} — ${meta.source}` : name,
      })),
    [hooks],
  );
  const allowedVariables = useMemo(
    () => asArray(catalog?.variables ?? []),
    [catalog],
  );
  const allowedFunctions = useMemo(
    () => asArray(catalog?.functions ?? []),
    [catalog],
  );
  const allowedConstants = useMemo(
    () => asArray(catalog?.constants ?? []),
    [catalog],
  );
  const safety = useMemo(() => asArray(catalog?.safety ?? []), [catalog]);
  const rules = useMemo(() => asArray(catalog?.rules ?? []), [catalog]);
  const limits = catalog?.limits || {};

  useEffect(() => {
    setIsChanged(false);
    setValidation(null);
  }, [selectedSnippetId]);

  const isSaving = isCreating || isUpdating;
  const isLoading = nonceQuery.isLoading || snippetsQuery.isLoading;
  const isManualHook = String(hooks[draft.hook]?.type || "manual") === "manual";

  // The catalog can arrive after an existing snippet is opened. Keep the
  // server-owned fields in sync as soon as the hook metadata is available.
  useEffect(() => {
    if (!selectedSnippetId || selectedSnippetId === "new") return;
    const meta = hooks[draft.hook] || {};
    if (!draft.hook || String(meta?.type || "manual") === "manual") return;

    const is_filter = Boolean(meta?.is_filter);
    const accepted_args = Number(meta?.accepted_args ?? 0);

    setDraft((old) =>
      old.is_filter === is_filter && old.accepted_args === accepted_args
        ? old
        : { ...old, is_filter, accepted_args },
    );
  }, [hooks, draft.hook, selectedSnippetId]);

  const updateDraft = (key, value) => {
    setIsChanged(true);
    setDraft((old) => ({ ...old, [key]: value }));
  };

  const handleHookChange = (hook) => {
    const meta = hooks[hook] || {};
    const isManual = String(meta?.type || "manual") === "manual";

    setIsChanged(true);
    setDraft((old) => ({
      ...old,
      hook,
      // Non-manual hooks are fully controlled by the catalog on the server;
      // mirror those values here so the UI never sends contradictory fields.
      ...(isManual
        ? {}
        : {
            is_filter: Boolean(meta?.is_filter),
            accepted_args: Number(meta?.accepted_args ?? 0),
          }),
    }));
  };

  const openNewSnippet = () => {
    const name = newSnippetName.trim();
    if (!name) {
      toast.error(<ToastMsgInfo msg="Please enter a snippet name" />);
      return;
    }

    setDraft({ ...DEFAULT_DRAFT, name, code: DEFAULT_CODE });
    setSelectedSnippetId("new");
    setIsChanged(true);
    setNewSnippetName("");
  };

  const openSnippet = (snippet, index) => {
    const normalized = normalizeSnippet(snippet, index);
    const meta = hooks[normalized.hook] || {};
    if (
      normalized.hook &&
      String(meta?.type || "manual") !== "manual"
    ) {
      normalized.is_filter = Boolean(meta?.is_filter);
      normalized.accepted_args = Number(meta?.accepted_args ?? 0);
    }

    setDraft(normalized);
    setSelectedSnippetId(snippet?.id ?? snippet?.snippet_id ?? index);
  };

  const backToList = () => {
    setSelectedSnippetId(null);
    setDraft({ ...DEFAULT_DRAFT });
    setIsChanged(false);
    setValidation(null);
    setExecution(null);
  };

  const runValidation = async () => {
    try {
      const response = await validateSnippet({ nonce, ...draft });
      const result = response?.validation || {};
      setValidation(result);
      return result;
    } catch (error) {
      console.error(error);
      const invalid = validationFromError(error);
      if (invalid) setValidation(invalid);
      toast.error(
        <ToastMsgInfo
          msg={error?.message || "Could not validate snippet 😥"}
        />,
      );
      return null;
    }
  };

  const handleValidate = async () => {
    const result = await runValidation();
    if (!result) return;

    const { errors } = validationMessages(result);
    if (result.ok === false || errors.length) {
      toast.error(<ToastMsgInfo msg="Validation failed — see the errors 😥" />);
      return;
    }
    toast.success(<ToastMsgInfo msg="Snippet validated successfully 💙" />);
  };

  const handleSave = async () => {
    if (!draft.name?.trim() || !draft.code?.trim()) {
      toast.error(<ToastMsgInfo msg="Name and PHP code are required" />);
      return;
    }

    const tid = toast.loading(<ToastMsgInfo msg="Saving snippet..." />);
    try {
      // Always validate before saving so bad PHP never reaches the server.
      const result = await validateSnippet({ nonce, ...draft });
      const validationResult = result?.validation || {};
      setValidation(validationResult);
      const { errors } = validationMessages(validationResult);
      if (validationResult.ok === false || errors.length) {
        toast.dismiss(tid);
        toast.error(
          <ToastMsgInfo msg="Validation failed — snippet was not saved 😥" />,
        );
        return;
      }

      if (selectedSnippetId === "new") {
        await createSnippet({ nonce, ...draft });
      } else {
        await updateSnippet({ nonce, ...draft, id: draft.id });
      }

      setIsChanged(false);
      toast.update(tid, {
        render: <ToastMsgInfo msg="Snippet saved successfully 💙" />,
        type: "success",
        isLoading: false,
        autoClose: 3000,
      });
      backToList();
    } catch (error) {
      console.error(error);
      toast.dismiss(tid);
      const invalid = validationFromError(error);
      if (invalid) {
        setValidation(invalid);
        toast.error(
          <ToastMsgInfo
            msg={error?.message || "Validation failed — snippet was not saved 😥"}
          />,
        );
        return;
      }
      toast.error(<ToastMsgInfo msg="Failed to save snippet 😥" />);
    }
  };

  const handleExecute = async (id = draft.id) => {
    if (!id) {
      toast.error(
        <ToastMsgInfo msg="Save the snippet before executing it" />,
      );
      return;
    }

    try {
      const response = await executeSnippet({ nonce, id, body: {} });
      setExecution(response || {});
      toast.success(<ToastMsgInfo msg="Snippet executed successfully 💙" />);
    } catch (error) {
      console.error(error);
      if (error?.payload) setExecution(error.payload);
      toast.error(
        <ToastMsgInfo
          msg={error?.message || "Failed to execute snippet 😥"}
        />,
      );
    }
  };

  const handleDelete = async (snippet, index) => {
    const id = snippet?.id ?? snippet?.snippet_id ?? index;
    const name = snippet?.name || "this snippet";
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      await deleteSnippet({ nonce, id });
      toast.success(<ToastMsgInfo msg="Snippet deleted successfully 💙" />);
    } catch (error) {
      console.error(error);
      toast.error(<ToastMsgInfo msg="Failed to delete snippet 😥" />);
    }
  };

  if (selectedSnippetId) {
    return (
      <SnippetDetail
        draft={draft}
        isChanged={isChanged}
        isValidating={isValidating}
        isSaving={isSaving}
        isExecuting={isExecuting}
        validation={validation}
        execution={execution}
        hooks={hooks}
        hookKeywords={hookKeywords}
        allowedVariables={allowedVariables}
        allowedFunctions={allowedFunctions}
        allowedConstants={allowedConstants}
        safety={safety}
        rules={rules}
        limits={limits}
        onBack={backToList}
        onFieldChange={(key, value) => {
          // The server forces these two fields from the hook catalog for every
          // non-manual hook, so don't let the UI send user overrides.
          if (!isManualHook && (key === "is_filter" || key === "accepted_args"))
            return;

          updateDraft(
            key,
            key === "accepted_args" ? Math.max(0, Number(value) || 0) : value,
          );
        }}
        onHookChange={handleHookChange}
        onValidate={handleValidate}
        onSave={handleSave}
        onExecute={() => handleExecute()}
      />
    );
  }

  return (
    <main className="flex h-full max-h-full w-full flex-col gap-2 overflow-y-auto overflow-x-hidden bg-surface-secondary p-2 hideScrollBar animate-to-go">
      <ShowIf condition={isLoading}>
        <Loader />
      </ShowIf>

      <ShowIf condition={Boolean(nonceQuery.isError || snippetsQuery.isError)}>
        <section className="rounded-lg bg-surface-tertiary p-3 text-xs text-red-400">
          Could not load WordPress snippets. Check the site connection and try
          again.
          <Button
            className="mt-2 w-full justify-center !px-3 text-xs"
            onClick={() => {
              nonceQuery.refetch();
              snippetsQuery.refetch();
            }}
          >
            Retry
          </Button>
        </section>
      </ShowIf>

      <ShowIf condition={!isLoading}>
        <section className="flex w-full shrink-0 flex-col gap-2">
          <Input
            className="w-full bg-surface-tertiary text-center"
            placeholder="Snippet name"
            value={newSnippetName}
            onInput={(e) => setNewSnippetName(e.target.value)}
            onKeyUp={(e) => e.key === "Enter" && openNewSnippet()}
          />
          <Button
            className="w-full justify-center bg-surface-tertiary font-semibold text-white transition-colors hover:bg-brand-primary"
            disabled={!newSnippetName.trim()}
            onClick={openNewSnippet}
          >
            Add Snippet
          </Button>
        </section>

        <ShowIf condition={snippets.length > 0}>
          <nav className="flex h-full w-full flex-col gap-2 animate-to-go">
            {snippets.map((snippet, index) => {
              const normalized = normalizeSnippet(snippet, index);
              const status = validationStatus(normalized.validation);

              return (
                <section
                  key={normalized.id}
                  className="group flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-surface-tertiary !p-2 transition-all hover:bg-brand-primary has-[.action-area:hover]:bg-surface-tertiary"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    openSnippet(snippet, index);
                  }}
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <h1 className="overflow-hidden text-ellipsis text-nowrap font-semibold text-lg text-white capitalize">
                      {normalized.name}
                    </h1>
                    <div className="flex flex-wrap gap-1">
                      <Badge
                        className={
                          status === "passed"
                            ? "bg-green-600 text-white"
                            : status === "failed"
                              ? "bg-[crimson] text-white"
                              : "bg-surface-secondary text-slate-200"
                        }
                      >
                        {status === "passed"
                          ? "Validated"
                          : status === "failed"
                            ? "Invalid"
                            : "Not validated"}
                      </Badge>
                      <Badge
                        className={
                          normalized.enabled
                            ? "bg-blue-600 text-white"
                            : "bg-surface-secondary text-slate-200"
                        }
                      >
                        {normalized.enabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                    {normalized.hook && (
                      <small className="overflow-hidden text-ellipsis text-nowrap text-[11px] text-slate-200">
                        {normalized.hook}
                      </small>
                    )}
                  </div>

                  <section className="flex shrink-0 items-center gap-2">
                    <div className="action-area flex gap-1 rounded-lg bg-surface-secondary p-1">
                      <SmallButton
                        className="shrink-0 !p-1.5 w-fit"
                        tooltipTitle="Edit Snippet"
                        disabled={isDeleting}
                        onClick={(e) => {
                          e.stopPropagation();
                          openSnippet(snippet, index);
                        }}
                      >
                        {Icons.edite({ width: 16 })}
                      </SmallButton>
                      <SmallButton
                        className="shrink-0 !p-1.5 w-fit"
                        tooltipTitle="Execute Snippet"
                        disabled={isExecuting || isDeleting}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExecute(normalized.id);
                        }}
                      >
                        {Icons.play({ width: 16, height: 16 })}
                      </SmallButton>
                      <SmallButton
                        className="shrink-0 !p-1.5 w-fit hover:!bg-[crimson]"
                        tooltipTitle="Delete Snippet"
                        tooltipClassName="!bg-[crimson]"
                        disabled={isDeleting}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(snippet, index);
                        }}
                      >
                        <Icons.delete />
                      </SmallButton>
                    </div>
                    <i className="arrow -rotate-90 block cursor-pointer">
                      <Icons.arrow />
                    </i>
                  </section>
                </section>
              );
            })}
          </nav>
        </ShowIf>

        <ShowIf condition={snippets.length === 0}>
          <section className="flex h-full flex-col items-center justify-center gap-4 rounded-lg px-5 animate-to-go">
            <h1 className="animate-pulse text-2xl font-bold text-slate-200">
              No snippets found
            </h1>
            <small className="text-center text-xs text-slate-200">
              Add a snippet to store PHP code on this WordPress site.
            </small>
          </section>
        </ShowIf>

        <ShowIf condition={Boolean(execution)}>
          <ExecutionResult execution={execution} />
        </ShowIf>
      </ShowIf>
    </main>
  );
};
