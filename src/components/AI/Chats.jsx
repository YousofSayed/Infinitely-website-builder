import {
  createClient,
  friendlyAiError,
  getKeyStatus,
  isAiAvailable,
  isProviderConfigured,
  listAvailableModels,
  migrateLegacyKeys,
} from "@/ai/aiClient";
import { runAgent } from "@/ai/agent";
import {
  endRun,
  getRun,
  hasActiveRun,
  publishChatsChanged,
  publishMessagesChanged,
  startRun,
  subscribeChats,
  subscribeMessages,
  subscribeRuns,
} from "@/ai/chatRuns";
import { createAiEnv, fetchBuilderDocs } from "@/ai/env";
import { buildSystemPrompt } from "@/ai/prompt";
import { summarizeProject } from "@/ai/summary";
import { createToolbox } from "@/ai/toolbox";
import FastMarkdown from "@/components/AI/FastMarkdown";
import { Select } from "@/components/Editor/Protos/Select";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { ShowIf } from "@/components/ShowIf";
import { aiChatsState, aiChatState } from "@/helpers/atoms";
import { defineRoot } from "@/helpers/bridge";
import { db } from "@/helpers/db";
import { detectDir, getProjectData, getProjectId } from "@/helpers/functions";
import { opfs } from "@/helpers/initOpfs";
import { useEditorMaybe } from "@grapesjs/react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "react-toastify";
import { useRecoilState } from "recoil";
import {
  buildHistory,
  buildUserMessage,
  hasImages,
  visionSupport,
} from "@/ai/attachments";
import { AttachmentGallery } from "@/components/AI/AttachmentPreview";
import { AiProgress } from "@/components/AI/AiProgress";
import { Composer } from "@/components/AI/Composer";
import { UsageSummary } from "@/components/AI/UsageSummary";

const TOOL_LABELS = {
  get_project_summary: "Looked at the project",
  list_files: "Listed files",
  read_file: "Read a file",
  search_files: "Searched files",
  get_page_code: "Read page code",
  get_page_outline: "Looked at the page",
  get_component: "Inspected a component",
  find_components: "Searched components",
  get_css: "Read CSS",
  get_selected_component: "Looked at the selection",
  get_feature_data: "Read builder data",
  get_interaction_catalog: "Read the interactions catalog",
  get_builder_docs: "Read the docs",
};
const toolLabel = (name) =>
  TOOL_LABELS[name] ||
  (name.startsWith("apply_")
    ? "Applied a change"
    : // MCP tool ids from the OpenCode CLI: inf_builder_feature_apply -> builder feature apply.
      name.startsWith("inf_")
      ? name.slice(4).replace(/_/g, " ")
      : name);
const chatPath = (id) => `ai/chats/${id}.json`;
const byDate = (a, b) =>
  new Date(b.updated_at || b.created_at || 0) -
  new Date(a.updated_at || a.created_at || 0);

// Serialized per-chat message writes. A throttled streaming-draft save invoked
// just before the run finished must NEVER land after the final save: OPFS is
// last-writer-wins, so that stale draft (still streaming:true) overwrote the
// finished answer and the "Working on it…" loader stayed on screen forever.
// Chaining every write per chat keeps call order = write order.
const messageWriteChains = new Map();
const persistMessages = (env, chatId, messages) => {
  const key = String(chatId);
  const previous = messageWriteChains.get(key) || Promise.resolve();
  const job = previous
    .catch(() => {})
    .then(() => env.writeProjectFile(chatPath(key), JSON.stringify(messages)));
  // The chain only tracks ordering; a failed write must not block the next one.
  messageWriteChains.set(
    key,
    job.then(
      () => {},
      () => {},
    ),
  );
  return job;
};

// Drafts saved while a run was still streaming can outlive it (app reload,
// crash, killed request). On load, any streaming draft without a live run is
// finalized once, so a finished/interrupted answer can never show a loader.
const revivedChats = new Set();
const reviveLoadedMessages = async (env, chatId, loaded) => {
  if (!Array.isArray(loaded) || hasActiveRun(chatId)) return loaded;
  const alreadyRevived = revivedChats.has(String(chatId));
  let changed = false;
  const next = loaded.map((message) => {
    if (message?.role === "assistant" && message.streaming) {
      changed = true;
      return {
        ...message,
        streaming: false,
        running: "",
        ...(alreadyRevived
          ? {}
          : {
              warnings: [
                ...(message.warnings || []),
                "This response was interrupted before it finished. Press Continue to resume.",
              ],
            }),
      };
    }
    return message;
  });
  if (changed && !alreadyRevived) {
    revivedChats.add(String(chatId));
    await persistMessages(env, chatId, next).catch(() => {});
    publishMessagesChanged(chatId);
  }
  return next;
};

const Svg = ({ d, size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);
const ICON = {
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  stop: "M6 6h12v12H6z",
  clip: "M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48",
  back: "M15 18l-6-6 6-6",
  trash: "M3 6h18M8 6V4h8v2m-9 0l1 14h8l1-14",
  pin: "M12 17v5M9 3h6l-1 7 3 3H7l3-3-1-7z",
  plus: "M12 5v14M5 12h14",
};

export const Chats = () => {
  const editor = useEditorMaybe();
  const projectId = getProjectId();
  const [chats, setChats] = useRecoilState(aiChatsState);
  const [chat, setChat] = useRecoilState(aiChatState);
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState(null);
  const [models, setModels] = useState([]);
  const [modelsError, setModelsError] = useState("");
  const [modelsNotice, setModelsNotice] = useState("");
  const [checkingModels, setCheckingModels] = useState(false);
  const [running, setRunning] = useState(false);

  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const runningRef = useRef(false);
  runningRef.current = running;
  // Set when THIS instance started a run. A run found in the registry on mount
  // belongs to a detached previous instance (the user switched views
  // mid-answer); this instance re-attaches to it instead of owning it.
  const ownedRunRef = useRef(null);

  const env = useMemo(() => (editor ? createAiEnv(editor) : null), [editor]);

  // ---- providers -----------------------------------------------------------
  const configured = useMemo(
    () =>
      Object.entries(status?.providers || {})
        .filter(([id, value]) => isProviderConfigured(id, value))
        .map(([id]) => id),
    [status],
  );

  useEffect(() => {
    if (!isAiAvailable()) return;
    (async () => {
      await migrateLegacyKeys();
      try {
        setStatus(await getKeyStatus());
      } catch (error) {
        toast.error(<ToastMsgInfo msg={error.message} />);
      }
    })();
  }, []);

  const getMessages = useCallback(
    async (chatId) => {
      if (!env) return [];
      const text = await env.readProjectFile(chatPath(chatId));
      try {
        const parsed = text ? JSON.parse(text) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    },
    [env],
  );

  // Load the chat's messages and re-attach to a live run.
  //
  // If this chat has a run in the registry, a previous (unmounted) instance
  // started it: show running state and the saved streaming draft, then keep
  // reloading from project storage as that detached run saves. When the run
  // finishes, the final reply appears and the composer unlocks. Depend on
  // chat.id (not the whole chat object): metadata updates like rename/model
  // reset create a new chat object but must NOT reload messages mid-run.
  useEffect(() => {
    const chatId = chat?.id;
    if (!chatId || !env) return;
    let lastReload = 0;
    let pending = null;
    let prevActive = null;
    const reload = async () => {
      // While this instance owns the running answer, its local streaming state
      // is fresher than the throttled saves on disk.
      if (ownedRunRef.current === chatId) return;
      const now = Date.now();
      if (now - lastReload < 600) {
        if (pending == null)
          pending = setTimeout(() => {
            pending = null;
            void reload();
          }, 700);
        return;
      }
      lastReload = now;
      const loaded = await getMessages(chatId);
      const revived = await reviveLoadedMessages(env, chatId, loaded);
      if (ownedRunRef.current !== chatId) setMessages(revived);
    };
    const sync = () => {
      const active = hasActiveRun(chatId);
      if (active === prevActive) return;
      prevActive = active;
      setRunning(active);
      void reload();
    };
    sync();
    const unsubscribeRuns = subscribeRuns(sync);
    const unsubscribeMessages = subscribeMessages(chatId, reload);
    return () => {
      unsubscribeRuns();
      unsubscribeMessages();
      if (pending != null) clearTimeout(pending);
    };
  }, [chat?.id, env, getMessages]);

  // Keep the chat list (and the open chat's metadata) in sync with project
  // storage, including changes made by a detached run (auto-rename on finish).
  useEffect(() => {
    let cancelled = false;
    const reload = async () => {
      const projectData = await getProjectData();
      if (cancelled) return;
      const list = (projectData?.aiChats || []).map(
        ({ messages: _drop, ...rest }) => rest,
      );
      setChats(list);
      setChat((prev) =>
        prev ? list.find((item) => item.id === prev.id) || prev : prev,
      );
    };
    void reload();
    return subscribeChats(reload);
  }, [projectId, setChat, setChats]);

  const persistChats = useCallback(
    async (next) => {
      setChats(next);
      await db.projects.update(projectId, {
        aiChats: next.map(({ messages: _drop, ...rest }) => rest),
      });
    },
    [projectId, setChats],
  );

  // Always written through the per-chat serialized queue (see persistMessages):
  // the final save of a finished answer can never be overtaken by an older
  // streaming-draft save.
  const saveMessages = useCallback(
    (chatId, next) => {
      if (!env) return Promise.resolve();
      return persistMessages(env, chatId, next).catch((error) => {
        console.warn("Could not save the chat", error);
      });
    },
    [env],
  );

  const updateChat = useCallback(
    async (patch) => {
      if (!chat) return;
      const updated = {
        ...chat,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      setChat(updated);
      await persistChats(
        (chats || []).map((item) => (item.id === updated.id ? updated : item)),
      );
    },
    [chat, chats, persistChats, setChat],
  );
  // Keeps the model-loading effect from re-running whenever chat metadata changes.
  const updateChatRef = useRef(updateChat);
  updateChatRef.current = updateChat;

  // DB-first chat metadata patch. Unlike updateChat() it never writes a list
  // captured from component state: a detached run's finally block must not
  // overwrite chats created after the run started.
  const patchChatRecord = useCallback(
    async (chatId, patch) => {
      if (!chatId) return;
      const projectData = await getProjectData();
      const updated_at = new Date().toISOString();
      const next = (projectData?.aiChats || []).map((item) =>
        item.id === chatId ? { ...item, ...patch, updated_at } : item,
      );
      await db.projects.update(projectId, {
        aiChats: next.map(({ messages: _drop, ...rest }) => rest),
      });
      setChats(next);
      setChat((prev) =>
        prev && prev.id === chatId ? { ...prev, ...patch, updated_at } : prev,
      );
      publishChatsChanged();
    },
    [projectId, setChat, setChats],
  );

  const openChat = useCallback(
    async (target) => {
      setChat(target);
      setMessages([]);
      const loaded = await getMessages(target.id);
      setMessages(await reviveLoadedMessages(env, target.id, loaded));
    },
    [env, setChat],
  );

  const createChat = async () => {
    const defaultProvider = (await getProjectData())?.aiSettings
      ?.defaultProvider;
    const provider = configured.includes(defaultProvider)
      ? defaultProvider
      : configured[0] || "";
    const fresh = {
      id: crypto.randomUUID(),
      name: "New Chat",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_pinned: false,
      provider,
      model: null,
      mode: "builder",
    };
    await persistChats([...(chats || []), fresh]);
    await openChat(fresh);
  };

  const deleteChat = async (target) => {
    // Stop a run that is still answering this chat before deleting it.
    const activeRun = getRun(target.id);
    if (activeRun?.controller) activeRun.controller.abort();
    await persistChats((chats || []).filter((item) => item.id !== target.id));
    try {
      await opfs.removeFiles([defineRoot(chatPath(target.id))]);
    } catch {}
    if (chat?.id === target.id) {
      setChat(null);
      setMessages([]);
    }
  };

  useEffect(() => {
    setModels([]);
    setModelsError("");
    setModelsNotice("");
    setCheckingModels(false);
    if (!chat?.provider || !isAiAvailable()) return;
    let cancelled = false;
    // All providers are loaded asynchronously; NVIDIA additionally gets an
    // access check, but the picker should show its loader for every provider.
    setCheckingModels(true);
    listAvailableModels(chat.provider)
      .then(({ models: list, notice }) => {
        if (cancelled) return;
        setModels(list);
        setModelsNotice(notice || "");
        // Drop a saved model the provider no longer offers (e.g. a non-chat or inaccessible NVIDIA NIM).
        if (
          list.length &&
          chat.model?.model &&
          !list.some((item) => item.model === chat.model.model)
        ) {
          updateChatRef.current({ model: null });
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setModelsError(error.message);
        toast.error(<ToastMsgInfo msg={error.message} />);
      })
      .finally(() => {
        if (!cancelled) setCheckingModels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chat?.provider]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, running]);

  // ---- sending -------------------------------------------------------------
  // Called by Composer as onSend(text, files, restore). restore() puts the text and files back in the
  // message box when the message could not be sent.
  const send = async (rawText, attached = [], restore) => {
    const text = String(rawText || "").trim();
    if (!text || running) return restore?.();

    if (!env) {
      restore?.();
      return toast.error(<ToastMsgInfo msg="Open a project first." />);
    }
    if (!chat?.provider || !chat?.model) {
      restore?.();
      return toast.warn(
        <ToastMsgInfo msg="Choose a provider and a model first 😅" />,
      );
    }
    // A run that started before this panel mounted is still answering (the
    // user left the view and came back). Block a duplicate send instead of
    // letting two runs interleave saves into the same chat.
    if (hasActiveRun(chat.id)) {
      restore?.();
      return toast.warn(
        <ToastMsgInfo msg="Still answering the previous message — wait for it or press Stop." />,
      );
    }
    if (
      models.length &&
      !models.some((item) => item.model === chat.model.model)
    ) {
      restore?.();
      return toast.warn(
        <ToastMsgInfo msg="That model isn't available for this provider. Choose one from the list 😅" />,
      );
    }
    if (
      hasImages(attached) &&
      visionSupport(chat.provider, chat.model) === false
    ) {
      restore?.();
      return toast.warn(
        <ToastMsgInfo
          msg={`${chat.model.name || chat.model.model} cannot read images. Choose a model with vision (for example Claude, GPT-4o/5 or Gemini) 😅`}
        />,
      );
    }

    let built;
    try {
      built = await buildUserMessage(text, attached);
    } catch (error) {
      restore?.();
      return toast.error(<ToastMsgInfo msg={error.message} />);
    }
    const userContent = built.content;

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      createdAt: Date.now(),
      attachments: built.attachments,
    };
    const draft = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      createdAt: Date.now(),
      steps: [],
      warnings: [],
      running: "",
      stage: "Reading your project…",
      startedAt: Date.now(),
      streaming: true,
    };
    // Text history, plus the images of the last two turns that had images.
    const history = buildHistory(messages);
    const base = [...messages, userMessage];
    setMessages([...base, draft]);
    setRunning(true);

    const controller = new AbortController();
    abortRef.current = controller;
    // Register the run BEFORE the first save: if the user switches panels while
    // the answer streams, the next panel mount finds it here, re-attaches and
    // follows the saved draft until the final reply lands.
    ownedRunRef.current = chat.id;
    startRun(chat.id, controller);

    let frame = 0;
    let lastSaved = 0;
    const persistDraft = (force = false) => {
      const now = Date.now();
      if (!force && now - lastSaved < 900) return;
      lastSaved = now;
      void saveMessages(chat.id, [
        ...base,
        { ...draft, steps: [...draft.steps] },
      ]).then(() => publishMessagesChanged(chat.id));
    };
    void saveMessages(chat.id, [...base, draft]).then(() =>
      publishMessagesChanged(chat.id),
    );

    // Production watchdog: abort a run that stopped producing events (stalled
    // free-tier models) or that runs absurdly long, instead of leaving
    // "Working on it…" on screen forever.
    let lastEventAt = Date.now();
    const runStartedAt = Date.now();
    const watchdog = setInterval(() => {
      if (Date.now() - lastEventAt > 180000) {
        controller.abort(
          new Error("The model stopped responding for 3 minutes."),
        );
      } else if (Date.now() - runStartedAt > 600000) {
        controller.abort(
          new Error(
            "This response ran for over 10 minutes and was stopped automatically. Press Continue to resume.",
          ),
        );
      }
    }, 20000);
    const flush = () => {
      frame = 0;
      setMessages([...base, { ...draft, steps: [...draft.steps] }]);
      persistDraft();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(flush);
    };

    try {
      const projectData = await env.getProjectData();
      const selected = editor.getSelected?.();
      const summary = summarizeProject(projectData, {
        currentPage: env.getCurrentPageId(),
        selected: selected ? { id: selected.getId() } : null,
      });
      const mode = chat.mode === "chat" ? "chat" : "builder";
      const toolbox = createToolbox({ env, mode, fetchDocs: fetchBuilderDocs });
      const aiSettings = projectData?.aiSettings || {};
      const settingsMax = Number(aiSettings.max_tokens) || 8192;
      const modelMax = Number(chat.model?.max_output_tokens) || Infinity;

      const result = await runAgent({
        client: createClient(controller.signal),
        provider: chat.provider,
        model: chat.model.model,
        modelInfo: chat.model,
        settings: aiSettings,
        multiAgent: (aiSettings.multiAgent !== false) && mode === "builder",
        system: buildSystemPrompt({
          mode,
          summary,
          appType: projectData?.app_type,
        }),
        history,
        userContent,
        toolbox,
        maxTokens: Math.min(settingsMax, modelMax),
        signal: controller.signal,
        onEvent: (event) => {
          lastEventAt = Date.now();
          if (event.type === "text") {
            draft.content += event.delta;
            if (!draft.stage.startsWith("Writing")) draft.stage = "Writing the answer…";
          } else if (event.type === "reset_text") {
            draft.content = draft.content.slice(0, event.length);
          } else if (event.type === "reasoning") {
            draft.stage = "Thinking through the task…";
          } else if (event.type === "tool_start") {
            draft.running = toolLabel(event.name);
            draft.stage = `Using ${toolLabel(event.name).toLowerCase()}…`;
          } else if (event.type === "tool_end") {
            draft.running = "";
            draft.stage = "Checking the result…";
            draft.steps.push({
              name: event.name,
              ok: event.ok,
              summary: event.summary,
            });
          } else if (event.type === "stage") {
            // The OpenCode CLI reports real activity (tool use, retries,
            // background waits). Showing it keeps the reply "running" until
            // the process really stops, instead of looking finished early.
            draft.stage = event.text;
          } else if (event.type === "step")
            draft.stage = `Working through step ${event.step}…`;
          else if (event.type === "agent_step")
            draft.stage = `${event.agent === "planner" ? "Planning" : "Reviewing"} step ${event.step}…`;
          else if (event.type === "continue")
            draft.stage = "Continuing until the task is complete…";
          else if (event.type === "compact")
            draft.stage = `Compacting context (${event.count}) — continuing automatically…`;
          else if (event.type === "agent_note")
            draft.stage = `${event.agent === "planner" ? "Planning" : "Reviewing"} the task…`;
          else if (event.type === "repair")
            draft.stage = `Finishing missing parts (${event.count})…`;
          schedule();
        },
      });

      if (frame) cancelAnimationFrame(frame);
      draft.streaming = false;
      draft.running = "";
      draft.content = result.text || draft.content;
      draft.warnings = result.warnings;
      draft.stopReason = result.stopReason;
      draft.usage = result.usage;
    } catch (error) {
      if (frame) cancelAnimationFrame(frame);
      draft.streaming = false;
      draft.running = "";
      draft.error = friendlyAiError(error);
      toast.error(<ToastMsgInfo msg={draft.error} />);
    } finally {
      clearInterval(watchdog);
      abortRef.current = null;
      ownedRunRef.current = null;
      const finalMessages = [...base, { ...draft, steps: [...draft.steps] }];
      setMessages(finalMessages);
      // Persist BEFORE clearing the registry: a re-attached panel reloads on
      // this publish, so the finished reply replaces the saved streaming draft.
      await saveMessages(chat.id, finalMessages);
      publishMessagesChanged(chat.id);
      endRun(chat.id);
      setRunning(false);
      // DB-first patch (never a stale component-state list): safe whether this
      // instance is still mounted or was unmounted by a view switch mid-run.
      if (chat.name === "New Chat")
        await patchChatRecord(chat.id, {
          name: text.replace(/\s+/g, " ").slice(0, 40),
        });
      else await patchChatRecord(chat.id, {});
    }
  };

  // Stop works for the run this instance started AND for a run started before
  // this mount (found in the registry, with its own abort controller).
  const stop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      return;
    }
    const activeRun = chat && getRun(chat.id);
    if (activeRun?.controller) activeRun.controller.abort();
  };

  // ---- render --------------------------------------------------------------
  if (!isAiAvailable()) {
    return (
      <section className="p-3 text-slate-300 text-sm">
        AI runs in the Infinitely Studio desktop app, where your API keys are
        stored encrypted and never exposed to the page.
      </section>
    );
  }

  if (!chat) {
    const pinned = [...(chats || [])].filter((c) => c.is_pinned).sort(byDate);
    const others = [...(chats || [])].filter((c) => !c.is_pinned).sort(byDate);
    const row = (c) => (
      <div
        key={c.id}
        className="flex items-center gap-1 p-2 rounded-lg bg-surface-tertiary hover:bg-surface-main transition-colors  "
        onClick={() => openChat(c)}
      >
        <span className="flex-1 truncate text-sm text-text-primary font-medium">
          {c.name || "New Chat"}
        </span>
        <button
          title={c.is_pinned ? "Unpin" : "Pin"}
          className="p-1 text-slate-400 hover:text-white"
          onClick={(e) => {
            e.stopPropagation();
            persistChats(
              chats.map((x) =>
                x.id === c.id ? { ...x, is_pinned: !x.is_pinned } : x,
              ),
            );
          }}
        >
          <Svg d={ICON.pin} size={15} />
        </button>
        <button
          title="Delete"
          className="p-1 text-slate-400 hover:text-[crimson]"
          onClick={(e) => {
            e.stopPropagation();
            deleteChat(c);
          }}
        >
          <Svg d={ICON.trash} size={15} />
        </button>
      </div>
    );
    return (
      <section className="p-1 flex flex-col gap-2">
        <ShowIf condition={status && !configured.length}>
          <p className="p-2 text-xs rounded-lg bg-amber-900/30 text-amber-200">
            Add an API key in the Prefrences tab to start chatting.
          </p>
        </ShowIf>
        <button
          disabled={!configured.length || !env}
          onClick={createChat}
          className="flex items-center justify-center gap-1 py-2 rounded-lg bg-brand-primary text-white text-sm font-medium disabled:opacity-40"
        >
          <Svg d={ICON.plus} size={16} /> New chat
        </button>
        {pinned.map(row)}
        {others.map(row)}
      </section>
    );
  }

  const providerKeywords =
    configured.includes(chat.provider) || !chat.provider
      ? configured
      : [...configured, chat.provider];
  const lastAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const canContinue =
    !running &&
    lastAssistant &&
    ["length", "max_steps", "context"].includes(lastAssistant.stopReason);

  return (
    <section className="flex flex-col h-full min-h-0 gap-1">
      <header className="flex flex-col gap-1 p-1 bg-surface-tertiary rounded-lg">
        <div className="flex items-center gap-1">
          <button
            title="All chats"
            className="p-1 text-slate-300 hover:text-white"
            onClick={() => {
              setChat(null);
              setMessages([]);
            }}
          >
            <Svg d={ICON.back} />
          </button>
          <span className="flex-1 truncate text-sm font-medium text-text-primary">
            {chat.name}
          </span>
          <div className="flex rounded-md overflow-hidden text-xs">
            {["builder", "chat"].map((mode) => (
              <button
                key={mode}
                onClick={() => updateChat({ mode })}
                className={`px-2 py-1 ${(chat.mode || "builder") === mode ? "bg-brand-primary text-white" : "bg-surface-secondary text-slate-300"}`}
              >
                {mode === "builder" ? "Builder" : "Chat"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-1 flex-col">
          <Select
            centerInputText
            inputClassName="!p-2 bg-surface-secondary"
            containerClassName="!p-0 "
            className="!p-0 "
            keywords={providerKeywords}
            placeholder="Provider"
            value={chat.provider}
            onAll={(value) => updateChat({ provider: value, model: null })}
          />
          <Select
            centerInputText
            useLoader={checkingModels}
            inputClassName="!p-2 bg-surface-secondary"
            containerClassName="!p-0"
            className="!p-0 shrink! w-full! max-w-full! "
            keywords={models.map((m) => ({
              value: m.model,
              title: `${m.model}${m.free ? " · free" : m.paid ? " · needs credits" : m.trial ? " · trial" : m.router ? " · router" : ""}`,
            }))}
            placeholder={
              modelsError
                ? "Models unavailable"
                : checkingModels
                  ? chat.provider === "nvidia"
                    ? "Checking model access…"
                    : "Loading models…"
                  : "Model"
            }
            value={chat.model?.model || ""}
            onAll={(value) =>
              updateChat({
                model: models.find((m) => m.model === value) || {
                  model: value,
                  name: value,
                },
              })
            }
          />
        </div>
        <ShowIf condition={modelsError}>
          <p className="text-[11px] text-red-300 px-1">{modelsError}</p>
        </ShowIf>
        <ShowIf condition={modelsNotice}>
          <p className="w-full px-1 text-center text-[11px] text-amber-300">
            {modelsNotice}
          </p>
        </ShowIf>
      </header>

      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto w-full hideScrollBar flex flex-col gap-2 p-1"
      >
        {messages.length === 0 && (
          <p className="text-xs text-slate-400 p-2">
            {(chat.mode || "builder") === "builder"
              ? "Ask me to build or change something, review your code, or create motions, interactions, themes and WordPress queries. I read your project first and every change waits for your approval."
              : "Ask me about your project or how the builder works. Switch to Builder mode to let me prepare changes."}
          </p>
        )}

        {messages.map((m) => (
          <article
            key={m.id}
            style={{ direction: detectDir(m.content) }}
            className={`flex flex-col gap-2 max-w-full  ${m.role === "user" ? `${ detectDir(m.content) === "rtl" ? "items-end self-end" : "items-start self-start"} bg-surface-tertiary rounded-lg w-fit ` : "items-stretch bg-surface-main p-2 rounded-lg"}`}
          >
            <div
              className={`rounded-lg p-2 text-sm max-w-full break-words ${m.role === "user" ? "bg-brand-primary/80 text-white " : "bg-surface-secondary text-slate-100"}`}
            >
              <AttachmentGallery attachments={m.attachments} />
              {m.content ? (
                <div className="flex flex-col w-full min-w-0" style={{ direction: detectDir(m.content) }}>
                  <FastMarkdown
                    content={m.content}
                    isUser={m.role === "user"}
                  />
                </div>
              ) : m.streaming ? (
                <span className="text-slate-400 animate-pulse">Working on it…</span>
              ) : !m.error ? (
                <span className="text-slate-400 animate-pulse">Get ready…</span>
              ) : (
                ""
              )}
              {m.error && (
                <p
                  style={{ direction: detectDir(m.error) }}
                  className="text-xs text-red-300 mt-1"
                >
                  {m.error}
                </p>
              )}
            </div>

            {m.streaming && (
              <AiProgress
                startedAt={m.startedAt}
                stage={m.stage || "Getting ready…"}
                steps={m.steps?.length || 0}
                provider={chat.provider}
                model={chat.model?.name || chat.model?.model}
                onStop={stop}
              />
            )}

            {!m.streaming && m.running && (
              <p className="text-xs text-slate-400 animate-pulse">
                {m.running}…
              </p>
            )}

            {m.steps?.length > 0 && (
              <details className="text-xs text-slate-400">
                <summary className="cursor-pointer">
                  {m.steps.length} step{m.steps.length > 1 ? "s" : ""} (what I
                  looked at)
                </summary>
                <ul className="mt-1 flex flex-col gap-1">
                  {m.steps.map((step, index) => (
                    <li
                      key={index}
                      style={{ direction: detectDir(step.summary) }}
                      className={step.ok ? "" : "text-amber-300"}
                    >
                      {step.ok ? "✓" : "✗"} {toolLabel(step.name)}
                      {!step.ok && step.summary ? `: ${step.summary}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {m.warnings?.map((warning, index) => (
              <p
                key={index}
                className="text-xs rounded bg-amber-900/30 text-amber-200 p-1.5"
              >
                ⚠ {warning}
              </p>
            ))}

            {!m.streaming && (
              <UsageSummary
                projectId={projectId}
                usage={m.usage}
                text={m.content}
              />
            )}

          </article>
        ))}

        {canContinue && (
          <button
            onClick={() => send("Continue.")}
            className="self-start text-xs px-2 py-1 rounded bg-surface-tertiary text-slate-200"
          >
            Continue
          </button>
        )}
      </div>

      {}

      <Composer running={running} onSend={send} onStop={stop} />
    </section>
  );
};
