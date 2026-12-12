import { useEffect } from "react";
import { projectSettingsState } from "@/helpers/atoms";
import { getProjectSettings } from "@/helpers/functions";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";

/**
 *
 * @returns {[import('@/helpers/types').ProjectSetting , React.Dispatch<React.SetStateAction<import('@/types').ProjectSetting>>]}
 */
export const useProjectSettings = () => {
  const projectSettingsFromLocal = getProjectSettings();
  const [projectSettings , setProjectSettingsRs] = useRecoilState(projectSettingsState);
  // const setProjectSettingsRs = useSetRecoilState(projectSettingsState);
  console.log('projectSettings : ' , projectSettings);

  // Keep the Recoil atom in sync with localStorage so UI switches (Settings
  // modal) always reflect changes made by MCP agents and other windows. The
  // builder's settings store writes localStorage + dispatches "local-storage";
  // without this listener the modal showed stale values while localStorage had
  // already changed.
  useEffect(() => {
    const sync = () => {
      const latest = getProjectSettings().projectSettings;
      setProjectSettingsRs((old) =>
        JSON.stringify(old) === JSON.stringify(latest) ? old : latest,
      );
    };
    window.addEventListener("local-storage", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("local-storage", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  /**
   *
   * @param {import('@/helpers/types').ProjectSetting} newSettings
   */
  const setProjectSetting = (newSettings) => {
    projectSettingsFromLocal.set(newSettings);
    setProjectSettingsRs((old) => ({ ...old, ...newSettings }));
    window.dispatchEvent(new CustomEvent('local-storage',{detail:{ ...projectSettings, ...newSettings }}))
  };
  return [projectSettings, setProjectSetting];
};
