import { BUILTIN_SKILLS } from "@/ai/skillsBuiltin";
import { createSkillRegistry } from "@/shared/agent/skills/core";
import { setSkills } from "@/ai/skillsHub";
import { electronApi } from "@/utils/electronApi";

// The skills registry used by the app. User skills live in the desktop app (main process), so a script
// running in the canvas or preview can never read or change the instructions the model receives.

const bridge = electronApi?.ai?.skills ?? null;

export const skills = createSkillRegistry({
  builtin: BUILTIN_SKILLS,
  remote: bridge && {
    list: () => bridge.list(),
    get: (name) => bridge.get(name),
    save: (spec) => bridge.save(spec),
    import: (text, fileName) => bridge.import(text, fileName),
    remove: (name) => bridge.remove(name),
    setEnabled: (name, enabled) => bridge.setEnabled(name, enabled),
  },
});

setSkills(skills);

export const { registerSkill, unregisterSkill, listSkills, getSkill, saveUserSkill, importSkillFile, removeUserSkill, setSkillEnabled } = skills;
export const refreshSkills = () => skills.refresh();
export const onSkillsChange = (listener) => skills.onChange(listener);
export const canUploadSkills = () => bridge !== null;

// Load the user's skills once, as soon as the AI engine is imported.
refreshSkills();
