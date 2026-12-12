import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { Input } from "@/components/Editor/Protos/Input";
import { MiniTitle } from "@/components/Editor/Protos/MiniTitle";
import { Select } from "@/components/Editor/Protos/Select";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { Icons } from "@/components/Icons/Icons";
import { Button } from "@/components/Protos/Button";
import { SwitchButton } from "@/components/Protos/SwitchButton";
import { ShowIf } from "@/components/ShowIf";
import { CUSTOM_BASE_PROVIDERS, DEFAULT_BASE_URLS, PROVIDERS, PROVIDER_SETUP_NOTES, getKeyStatus, isAiAvailable, isProviderConfigured, migrateLegacyKeys, removeKey, saveKey } from "@/ai/aiClient";
import { chooseDevtoolsWorkspace, getDevtoolsStatus } from "@/ai/devtoolsBridge";
import { APPROVAL_MODES, getDevtoolsSettings, setDevtoolsSetting } from "@/ai/devtoolsSettings";
import { db } from "@/helpers/db";
import { getProjectData, getProjectId } from "@/helpers/functions";
import { useBusyCallback } from "@/hooks/useBusyCallback";
import { useLiveQuery } from "dexie-react-hooks";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { SkillsManager } from "@/components/AI/SkillsManager";

const providerName = (id) => PROVIDERS.find((provider) => provider.id === id)?.name || id;
const approvalKeywords = APPROVAL_MODES.map(({ value, label }) => ({ value, title: label }));
const setupNotes = Object.entries(PROVIDER_SETUP_NOTES);

// API keys are stored encrypted by the desktop app and are never shown again after saving.
export const Prefrences = () => {
  const projectId = getProjectId();
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ provider: "", apiKey: "", baseUrl: "" });
  const [replacing, setReplacing] = useState("");
  const [defaultProvider, setDefaultProvider] = useState("");
  const [maxTokens, setMaxTokens] = useState("");
  const [multiAgent, setMultiAgent] = useState(true);
  const [contextPolicy, setContextPolicy] = useState("auto");
  const [searchBaseUrl, setSearchBaseUrl] = useState("");
  const [approvalMode, setApprovalMode] = useState(getDevtoolsSettings().approvalMode);
  const [deviceWorkspace, setDeviceWorkspace] = useState("");
  const [deviceError, setDeviceError] = useState("");
  const [choosingWorkspace, setChoosingWorkspace] = useState(false);

  useLiveQuery(async () => {
    const projectData = await getProjectData();
    const ai = projectData?.aiSettings || {};
    setDefaultProvider(ai.defaultProvider || "");
    setMaxTokens(ai.max_tokens ?? "");
    setMultiAgent(ai.multiAgent !== false);
    setContextPolicy(ai.contextPolicy || "auto");
    setSearchBaseUrl(ai.searchBaseUrl || "");
  });

  const refresh = useCallback(async () => {
    if (!isAiAvailable()) return;
    try {
      setStatus(await getKeyStatus());
    } catch (error) {
      toast.error(<ToastMsgInfo msg={error.message} />);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const result = await migrateLegacyKeys();
      if (result.moved) toast.success(<ToastMsgInfo msg={`Moved ${result.moved} API key(s) into encrypted storage 🔒`} />);
      await refresh();
    })();
  }, [refresh]);

  useEffect(() => {
    if (!isAiAvailable()) return;
    (async () => {
      const result = await getDevtoolsStatus();
      if (result.error) setDeviceError(result.error);
      else {
        setDeviceWorkspace(result.workspace || "");
        setDeviceError("");
      }
    })();
  }, []);

  const configured = Object.entries(status?.providers || {})
    .filter(([id, value]) => isProviderConfigured(id, value))
    .map(([id, value]) => ({ id, ...value }));

  const [save, { isLoading: isSaving }] = useBusyCallback(async () => {
    const provider = form.provider || replacing;
    if (!provider) return toast.error(<ToastMsgInfo msg="Choose a provider 😣" />);
    if (provider === "opencode-cli") {
      return toast.info(<ToastMsgInfo msg="OpenCode CLI is a local bridge. Install it once, sign in with the CLI, then select it as a chat provider." />);
    }
    const enteredBaseUrl = form.baseUrl.trim().replace(/\/+$/, "");
    const baseUrl = CUSTOM_BASE_PROVIDERS.has(provider) ? enteredBaseUrl || DEFAULT_BASE_URLS[provider] : undefined;
    // Local Ollama / OpenCode-compatible servers do not need a key; hosted endpoints do.
    const localEndpoint = provider === "ollama" || (provider === "opencode" && enteredBaseUrl && enteredBaseUrl !== DEFAULT_BASE_URLS.opencode);
    if (!localEndpoint && !form.apiKey.trim()) return toast.error(<ToastMsgInfo msg="Enter the API key 😣" />);
    try {
      const result = await saveKey(provider, { apiKey: form.apiKey, baseUrl });
      setStatus(result);
      setForm({ provider: "", apiKey: "", baseUrl: "" });
      setReplacing("");
      if (result.persisted === false) toast.warn(<ToastMsgInfo msg="Secure storage is unavailable on this system, so the key lasts only until you close the app." />);
      else toast.success(<ToastMsgInfo msg="Saved and encrypted 🔒" />);
    } catch (error) {
      toast.error(<ToastMsgInfo msg={error.message} />);
    }
  });

  const [remove, { isLoading: isRemoving }] = useBusyCallback(async (provider) => {
    try {
      setStatus(await removeKey(provider));
      if (defaultProvider === provider) await updateSettings({ defaultProvider: "" });
      toast.success(<ToastMsgInfo msg="Provider removed 😉" />);
    } catch (error) {
      toast.error(<ToastMsgInfo msg={error.message} />);
    }
  });

  const updateSettings = async (patch) => {
    const projectData = await getProjectData();
    await db.projects.update(projectId, { aiSettings: { ...(projectData?.aiSettings || {}), ...patch } });
  };

  const chooseWorkspace = async () => {
    setChoosingWorkspace(true);
    try {
      const result = await chooseDevtoolsWorkspace();
      if (result.error) throw new Error(result.error);
      if (result.canceled) return;
      setDeviceWorkspace(result.workspace);
      setDeviceError("");
      toast.success(<ToastMsgInfo msg="Device workspace updated 📁" />);
    } catch (error) {
      toast.error(<ToastMsgInfo msg={error.message} />);
    } finally {
      setChoosingWorkspace(false);
    }
  };

  if (!isAiAvailable()) {
    return (
      <section className="p-3 text-slate-300 text-sm">
        AI runs in the Infinitely Studio desktop app, where your API keys are stored encrypted and never exposed to the page.
      </section>
    );
  }

  const pickedProvider = form.provider || replacing;
  const noteIds = pickedProvider
    ? [pickedProvider]
    : configured.length
      ? configured.map((provider) => provider.id)
      : ["opencode-cli", "openrouter", "cerebras"];
  const visibleNotes = setupNotes.filter(
    ([id]) => noteIds.includes(id) || configured.some((provider) => provider.id === id),
  );
  return (
    <section className="p-1 flex flex-col gap-3 auto-animate hideScrollBar overflow-y-auto max-h-full">
      <ShowIf condition={status && status.encrypted === false}>
        <div className="p-2 rounded-lg bg-amber-900/40 text-amber-200 text-xs">
          Secure storage is not available on this system. Keys are kept in memory only and must be entered again after restarting the app.
        </div>
      </ShowIf>

      <header className="flex flex-col gap-2 p-1 bg-surface-tertiary rounded-lg auto-animate">
        <MiniTitle>{replacing ? `Replace ${providerName(replacing)} key` : "Add provider API key"}</MiniTitle>
        <ShowIf condition={!replacing}>
          <Select
            inputClassName="!p-3 bg-surface-secondary text-center"
            containerClassName="!p-0"
            className="!p-0"
            keywords={PROVIDERS.map((provider) => provider.id)}
            placeholder="Choose provider"
            value={form.provider}
            onAll={(value) => setForm({ ...form, provider: value })}
          />
        </ShowIf>
        <ShowIf condition={pickedProvider && pickedProvider !== "ollama" && pickedProvider !== "opencode-cli"}>
          <Input
            type="password"
            autoComplete="off"
            className="!p-2 bg-surface-secondary text-center"
            placeholder={pickedProvider === "opencode" ? "API key (optional for a local server)" : "API key (stored encrypted, never shown again)"}
            value={form.apiKey}
            onInput={(event) => setForm({ ...form, apiKey: event.target.value })}
          />
        </ShowIf>
        <ShowIf condition={CUSTOM_BASE_PROVIDERS.has(pickedProvider)}>
          <Input
            className="!p-2 bg-surface-secondary text-center"
            placeholder={`${providerName(pickedProvider)} address (default ${DEFAULT_BASE_URLS[pickedProvider]})`}
            value={form.baseUrl}
            onInput={(event) => setForm({ ...form, baseUrl: event.target.value })}
          />
        </ShowIf>
        <ShowIf condition={pickedProvider === "opencode" || pickedProvider === "nvidia"}>
          <p className="text-xs text-slate-400 px-1">
            Leave blank to use the default endpoint, or enter an OpenAI-compatible server address (include <code>/v1</code>).
          </p>
        </ShowIf>
        <div className="flex gap-2">
          <Button className="flex-1 text-center justify-center font-medium bg-surface-secondary hover:bg-brand-primary transition-colors" disabled={isSaving || pickedProvider === "opencode-cli"} onClick={save}>
            {pickedProvider === "opencode-cli" ? "No key needed" : replacing ? "Replace" : "Add"}
          </Button>
          <ShowIf condition={replacing}>
            <Button className="text-center justify-center font-medium bg-surface-secondary" onClick={() => { setReplacing(""); setForm({ provider: "", apiKey: "", baseUrl: "" }); }}>
              Cancel
            </Button>
          </ShowIf>
        </div>
      </header>

      <ShowIf condition={visibleNotes.length}>
        <section className="flex flex-col gap-2 p-1 bg-surface-tertiary rounded-lg auto-animate">
          <FitTitle>Free &amp; trial access</FitTitle>
          {visibleNotes.map(([id, note]) => (
            <div key={id} className="p-2 bg-surface-secondary rounded-lg">
              <h1 className="text-text-primary font-medium text-xs">{providerName(id)}</h1>
              <p className="text-[11px] text-slate-400 mt-1">{note}</p>
            </div>
          ))}
        </section>
      </ShowIf>

      <ShowIf condition={configured.length}>
        <main className="flex flex-col gap-2 auto-animate">
          <section className="flex flex-col gap-2 p-1 bg-surface-tertiary rounded-lg auto-animate">
            <MiniTitle>Providers</MiniTitle>
            {configured.map((provider) => {
              const label = provider.id === "opencode-cli"
                ? "Uses the OpenCode CLI on this computer"
                : [
                    provider.baseUrl || (CUSTOM_BASE_PROVIDERS.has(provider.id) ? DEFAULT_BASE_URLS[provider.id] : ""),
                    provider.hasKey ? `••••${provider.last4}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
              return (
              <div key={provider.id} className="flex flex-col gap-2">
                <section className="flex items-center justify-between gap-2">
                  <FitTitle>{providerName(provider.id)}</FitTitle>
                  <ShowIf condition={provider.id !== "opencode-cli"}>
                    <div className="flex gap-1">
                      <SmallButton className="p-1 aspect-square" tooltipTitle="Replace key" onClick={() => { setReplacing(provider.id); setForm({ provider: "", apiKey: "", baseUrl: provider.baseUrl || "" }); }}>
                        <Icons.edite fill="white" width={18} height={18} />
                      </SmallButton>
                      <SmallButton disabled={isRemoving} className="p-1 aspect-square hover:!bg-[crimson]" tooltipTitle="Delete provider" tooltipClassName="!bg-[crimson]" onClick={() => remove(provider.id)}>
                        {Icons.trash("white", 2)}
                      </SmallButton>
                    </div>
                  </ShowIf>
                </section>
                <div className="p-2 bg-surface-secondary rounded-lg text-slate-300 text-sm font-mono break-all">
                  {label}
                </div>
                <section className="flex items-center justify-between p-2 bg-surface-secondary rounded-lg">
                  <h1 className="text-text-primary font-medium">Set as default</h1>
                  <SwitchButton defaultValue={defaultProvider === provider.id} onSwitch={(value) => updateSettings({ defaultProvider: value ? provider.id : "" })} />
                </section>
              </div>
              );
            })}
          </section>

          <section className="flex flex-col gap-2 p-1 bg-surface-tertiary rounded-lg">
            <FitTitle>Max output tokens per reply</FitTitle>
            <Input
              type="number"
              className="!p-2 bg-surface-secondary"
              placeholder="8192 (default)"
              value={maxTokens}
              onInput={(event) => {
                setMaxTokens(event.target.value);
                updateSettings({ max_tokens: Number(event.target.value) || undefined });
              }}
            />
            <p className="text-xs text-slate-400 px-1">Long answers are continued automatically. Raise this only if your model supports it.</p>
          </section>

          <section className="flex flex-col gap-2 p-1 bg-surface-tertiary rounded-lg">
            <FitTitle>AI behaviour</FitTitle>
            <section className="flex items-center justify-between p-2 bg-surface-secondary rounded-lg">
              <div className="flex flex-col pr-2">
                <h1 className="text-text-primary font-medium">Multi-agent review</h1>
                <p className="text-xs text-slate-400">On by default. A planner and a reviewer help the builder finish the whole task in one request. Uses more tokens.</p>
              </div>
              <SwitchButton defaultValue={multiAgent} onSwitch={(value) => { setMultiAgent(value); updateSettings({ multiAgent: value }); }} />
            </section>
            <section className="flex flex-col gap-1 p-2 bg-surface-secondary rounded-lg">
              <h1 className="text-text-primary font-medium">Context window</h1>
              <Select
                inputClassName="!p-2 bg-surface-tertiary"
                containerClassName="!p-0"
                keywords={["auto", "safe", "full"]}
                placeholder="auto"
                value={contextPolicy}
                onAll={(value) => { setContextPolicy(value); updateSettings({ contextPolicy: value }); }}
              />
              <p className="text-xs text-slate-400">Use <code>safe</code> for small/free models with tiny context windows.</p>
            </section>
            <section className="flex flex-col gap-1 p-2 bg-surface-secondary rounded-lg">
              <h1 className="text-text-primary font-medium">Web search server (optional)</h1>
              <Input
                className="!p-2 bg-surface-tertiary"
                placeholder="SearXNG address, e.g. https://search.example.com"
                value={searchBaseUrl}
                onInput={(event) => setSearchBaseUrl(event.target.value)}
                onBlur={() => updateSettings({ searchBaseUrl: searchBaseUrl.trim() })}
              />
              <p className="text-xs text-slate-400">Leave blank for DuckDuckGo. A custom server must expose SearXNG JSON.</p>
            </section>
          </section>

          <section className="flex flex-col gap-2 p-1 bg-surface-tertiary rounded-lg">
            <FitTitle>Device tools</FitTitle>
            <section className="flex flex-col gap-1 p-2 bg-surface-secondary rounded-lg">
              <h1 className="text-text-primary font-medium">Approval mode</h1>
              <Select
                inputClassName="!p-2 bg-surface-tertiary"
                containerClassName="!p-0"
                keywords={approvalKeywords}
                placeholder="Ask every time"
                value={approvalMode}
                onAll={(value) => {
                  setApprovalMode(value);
                  setDevtoolsSetting("approvalMode", value);
                }}
              />
              <p className="text-xs text-slate-400">
                {APPROVAL_MODES.find((mode) => mode.value === approvalMode)?.help}
              </p>
            </section>

            <section className="flex flex-col gap-2 p-2 bg-surface-secondary rounded-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col pr-2">
                  <h1 className="text-text-primary font-medium">Device workspace</h1>
                  <p className="text-xs text-slate-400">AI commands and device files are confined to this folder.</p>
                </div>
                <Button
                  className="text-center justify-center font-medium bg-surface-tertiary hover:bg-brand-primary transition-colors"
                  disabled={choosingWorkspace}
                  onClick={chooseWorkspace}
                >
                  {choosingWorkspace ? "Choosing…" : "Choose folder"}
                </Button>
              </div>
              <div className="p-2 bg-surface-tertiary rounded-lg text-slate-300 text-sm font-mono break-all">
                {deviceWorkspace || "Loading…"}
              </div>
              <p className="text-xs text-slate-400">
                Commands are allow-listed, run without a shell, and cannot use absolute paths.
              </p>
              {deviceError && <p className="text-xs text-red-300">{deviceError}</p>}
            </section>
          </section>
        </main>
      </ShowIf>

      <SkillsManager/>
    </section>
  );
};
