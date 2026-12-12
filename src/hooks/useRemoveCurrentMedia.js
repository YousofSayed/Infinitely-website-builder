import {
  cmpRulesState,
  currentElState,
  ruleState,
  selectorState,
} from "@/helpers/atoms";
import {
  getCurrentMediaDevice,
  getCurrentSelector,
  getProjectSettings,
} from "@/helpers/functions";
import { getCachedComponentRules, writeCmpRules } from "@/helpers/rulesCache";
import { useRemoveCssProp } from "@/hooks/useRemoveCssProp";
import { useEditorMaybe } from "@grapesjs/react";
import React from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";

export const useRemoveCurrentMedia = () => {
  const editor = useEditorMaybe();
  const rule = useRecoilValue(ruleState);
  const [selector, setSelector] = useRecoilState(selectorState);
  // const removeProp = useRemoveCssProp();
  const [cmpRules, setCmpRules] = useRecoilState(cmpRulesState);
  const [currentEl, setCurrentEl] = useRecoilState(currentElState);
  const {projectSettings} = getProjectSettings();

  return () => {
    const Media = getCurrentMediaDevice(editor);
    const sle = editor.getSelected();

    let currentSelector = getCurrentSelector(selector, sle);
    console.log("from set style current selector is : ", currentSelector);
    const ruleWillRemoved = editor.CssComposer.getRule(
      `${currentSelector}${rule.ruleString}`,
      {
        ...Media,
        addStyles: true,
        // validate: false,
        // inline:true,
        addStyle: true,
      }
    );
    editor.CssComposer.remove(ruleWillRemoved);

    // The cache serializes + parses the stylesheet once and reuses the
    // result, and `writeCmpRules` keeps the previous array when the content
    // did not change (no re-render of every subscriber, no notifier flicker).
    const ownerRules = getCachedComponentRules({
      editor,
      cmp: editor.getSelected(),
      nested: false,
    });

    writeCmpRules(setCmpRules, ownerRules.rules || []);

    setCurrentEl({
        currentEl: {id : editor.getSelected().getId()}, //JSON.parse(JSON.stringify(editor.getSelected() || {})),
        currentElId : editor.getSelected().getId(),
      });

      if(projectSettings.enable_auto_save){
        editor.store();
      }
  };
};
