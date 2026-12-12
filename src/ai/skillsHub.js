// One shared pointer to the skills registry, so the prompt builder and the toolbox can reach it without
// importing the Electron bridge (which keeps them testable). src/ai/skills.js sets it.
let current = null;
export const setSkills = (registry) => {
  current = registry;
};
export const getSkills = () => current;
