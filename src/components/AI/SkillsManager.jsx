import { canUploadSkills, getSkill, importSkillFile, listSkills, onSkillsChange, refreshSkills, removeUserSkill, saveUserSkill, setSkillEnabled } from "@/ai/api";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

// Manage AI skills (Markdown guides the model can load): upload .md files, write one, turn user skills
// on/off, delete them. A NEW, self-contained component: mount it wherever you like, e.g.
//   <SkillsManager />
// Built-in skills are read-only. User skills are stored by the desktop app, not in the page.

const BADGE = { builtin: "bg-slate-700 text-slate-200", code: "bg-indigo-900/50 text-indigo-200", user: "bg-emerald-900/40 text-emerald-200" };
const EMPTY = { name: "", description: "", content: "" };

export const SkillsManager = () => {
  const [skills, setSkills] = useState(() => listSkills({ includeDisabled: true }));
  const [openName, setOpenName] = useState("");
  const [openContent, setOpenContent] = useState("");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const canUpload = canUploadSkills();

  useEffect(() => {
    const update = () => setSkills(listSkills({ includeDisabled: true }));
    const off = onSkillsChange(update);
    refreshSkills().then(update);
    return off;
  }, []);

  const run = useCallback(async (task, success) => {
    setBusy(true);
    try {
      const result = await task();
      if (success) toast.success(<ToastMsgInfo msg={success} />);
      return result;
    } catch (error) {
      toast.error(<ToastMsgInfo msg={error.message || String(error)} />);
    } finally {
      setBusy(false);
    }
  }, []);

  const upload = async (fileList) => {
    for (const file of Array.from(fileList || [])) {
      const saved = await run(() => importSkillFile(file));
      if (!saved) continue;
      toast.success(<ToastMsgInfo msg={`Skill "${saved.name}" added 🎉`} />);
      saved.warnings?.forEach((warning) => toast.warn(<ToastMsgInfo msg={`${saved.name}: ${warning}`} />));
    }
  };

  const toggle = async (name) => {
    if (openName === name) return setOpenName("");
    const skill = await run(() => getSkill(name));
    if (skill) {
      setOpenName(name);
      setOpenContent(skill.content);
    }
  };

  const save = async () => {
    const saved = await run(() => saveUserSkill(form));
    if (!saved) return;
    toast.success(<ToastMsgInfo msg={`Skill "${saved.name}" saved 🎉`} />);
    saved.warnings?.forEach((warning) => toast.warn(<ToastMsgInfo msg={`${saved.name}: ${warning}`} />));
    setForm(null);
  };

  const groups = [
    ["Built-in", skills.filter((skill) => skill.source !== "user")],
    ["Your skills", skills.filter((skill) => skill.source === "user")],
  ];

  return (
    <section className="p-1 flex flex-col gap-2">
      {canUpload && (
        <div
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files); }}
          className={`rounded-lg border border-dashed p-3 flex flex-col items-center gap-2 text-sm ${dragging ? "border-brand-primary bg-surface-secondary" : "border-slate-600 bg-surface-tertiary"}`}
        >
          <p className="text-slate-300 text-center">Drop <b>.md</b> files here to add skills</p>
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".md,.markdown,.txt" multiple hidden onChange={(event) => { upload(event.target.files); event.target.value = ""; }} />
            <button disabled={busy} onClick={() => fileRef.current?.click()} className="px-3 py-1.5 rounded bg-brand-primary text-white text-sm disabled:opacity-50">Upload skill</button>
            <button disabled={busy} onClick={() => setForm(form ? null : { ...EMPTY })} className="px-3 py-1.5 rounded bg-surface-secondary text-slate-200 text-sm">{form ? "Cancel" : "Write a skill"}</button>
          </div>
          <p className="text-[11px] text-slate-400 text-center">Optional front-matter: name, description. Max 120 KB each.</p>
        </div>
      )}

      {form && (
        <div className="rounded-lg bg-surface-tertiary p-2 flex flex-col gap-2">
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="name (lowercase-with-dashes)" className="p-2 rounded bg-surface-secondary text-slate-100 text-sm outline-none" />
          <input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="When should the AI use this skill?" className="p-2 rounded bg-surface-secondary text-slate-100 text-sm outline-none" />
          <textarea value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} rows={8} placeholder="Markdown instructions..." dir="auto" className="p-2 rounded bg-surface-secondary text-slate-100 text-sm outline-none resize-y font-mono" />
          <button disabled={busy} onClick={save} className="py-1.5 rounded bg-brand-primary text-white text-sm disabled:opacity-50">Save skill</button>
        </div>
      )}

      {!canUpload && <p className="p-2 text-xs rounded-lg bg-amber-900/30 text-amber-200">Uploading skills is available in the Infinitely Studio desktop app. Built-in skills below are always available.</p>}

      {groups.map(([title, list]) =>
        list.length ? (
          <div key={title} className="flex flex-col gap-1">
            <h3 className="text-xs uppercase tracking-wide text-slate-400 px-1">{title} ({list.length})</h3>
            {list.map((skill) => (
              <div key={skill.name} className={`rounded-lg bg-surface-tertiary ${skill.enabled ? "" : "opacity-60"}`}>
                <div className="flex items-center gap-2 p-2">
                  <button className="flex-1 min-w-0 text-left" onClick={() => toggle(skill.name)}>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text-primary truncate">{skill.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${BADGE[skill.source] || BADGE.builtin}`}>{skill.always ? "always on" : skill.source}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{skill.description}</p>
                  </button>
                  {skill.source === "user" && (
                    <>
                      <button disabled={busy} title={skill.enabled ? "Turn off" : "Turn on"} onClick={() => run(() => setSkillEnabled(skill.name, !skill.enabled))} className="text-xs px-2 py-1 rounded bg-surface-secondary text-slate-200">{skill.enabled ? "On" : "Off"}</button>
                      <button disabled={busy} title="Delete" onClick={() => run(() => removeUserSkill(skill.name), "Skill deleted 😉")} className="text-xs px-2 py-1 rounded bg-surface-secondary text-slate-200 hover:text-[crimson]">✕</button>
                    </>
                  )}
                </div>
                {skill.warnings?.length > 0 && <p className="mx-2 mb-2 text-[11px] rounded bg-amber-900/30 text-amber-200 p-1.5">⚠ {skill.warnings.join(" ")}</p>}
                {openName === skill.name && <pre className="mx-2 mb-2 p-2 rounded bg-surface-secondary text-[11px] text-slate-300 whitespace-pre-wrap max-h-72 overflow-auto">{openContent}</pre>}
              </div>
            ))}
          </div>
        ) : null,
      )}
    </section>
  );
};
