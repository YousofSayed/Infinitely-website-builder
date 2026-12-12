import {
  interactionId,
  mainInteractionId,
  mainMotionId,
  motionId,
} from "@/constants/shared";
import {
  asideControllersNotifiresState,
  cmpRulesState,
  currentElState,
} from "@/helpers/atoms";
import { useEditorMaybe } from "@grapesjs/react";
import React, { useEffect } from "react";
import { useRecoilValue, useSetRecoilState } from "recoil";

/**
 * The signature of a notifier state: only the flags that are ON take part in
 * the comparison.
 *
 * The notifier object is written to a recoil atom, so a NEW object re-renders
 * every subscriber (the whole editor header). The state only has to change
 * when a flag really flips.
 */
const notifierSignature = (state) => {
  if (!state) return "";

  return Object.keys(state)
    .filter((key) => state[key])
    .sort()
    .join("|");
};

export const useNotifiers = () => {
  const editor = useEditorMaybe();
  const sle = useRecoilValue(currentElState);
  const cmpRules = useRecoilValue(cmpRulesState);
  const setNotify = useSetRecoilState(asideControllersNotifiresState);

  useEffect(() => {
    if (!editor || !sle || !sle.currentEl) return;
    const selectedCmp = editor?.getSelected();
    if (!selectedCmp) return;
    const vAttributeExcludes = ["v-gsap", "v-mount"];

    const callback = () => {
      /**
       *
       * @param {import('grapesjs').Component} selectedCmp
       */
      const checkers = (selectedCmp) => {
        const attributes = selectedCmp.getAttributes();
        const traits = selectedCmp.getTraits();
        const checkCommands = () =>
          Object.keys(attributes)
            .filter(
              (attrKey) => !vAttributeExcludes.includes(attrKey.toLowerCase()),
            )
            .some((attrKey) => attrKey.startsWith("v-"));
        const checkTraits = () =>
          traits.some((trait) => Boolean(trait.attributes.value));
        const checkInteractions = () =>
          attributes[interactionId] || attributes[mainInteractionId];
        const checkMotion = () =>
          attributes[motionId] || attributes[mainMotionId];
        const checkStyling = () =>
          cmpRules.length > 0 || selectedCmp.getClasses().length > 0;

        const checkElementAttributes = () => {
          const elementAttributes = attributes;
          const traitAttributes = traits.map((trait) => trait.attributes);
          traitAttributes.forEach((trait) => {
            delete elementAttributes[trait.name];
          });

          Object.keys(elementAttributes).forEach((key) => {
            if (
              key.startsWith("_") ||
              key.startsWith("inf") ||
              key.startsWith("v-")
            ) {
              delete elementAttributes[key];
            }
          });

          delete elementAttributes.class;

          const hasCustomAttrs = Object.keys(elementAttributes).length > 0;
          return hasCustomAttrs;
        };

        return {
          commands: checkCommands(),
          traits: checkTraits(),
          interactions: checkInteractions(),
          motion: checkMotion(),
          styling: checkStyling(),
          elementAttributes: checkElementAttributes(),
        };
      };
      try {
        const next = checkers(selectedCmp);

        // 🚀 STABLE WRITE: the notifier object is only replaced when a flag
        // really changed. Writing it unconditionally re-rendered the editor
        // header on every selection (and on every rules update that landed
        // 120 ms later), which is what made the blue dot on the desktop
        // device icon blink.
        setNotify((prev) =>
          notifierSignature(prev) === notifierSignature(next) ? prev : next,
        );
      } catch (error) {
        console.error(`Error : ${error.message}`);
      }
    };

    callback();

    editor.on("component:update", callback);

    return () => {
      // NOTE: the flags are NOT reset here on purpose. Resetting them made
      // the dot disappear for one frame and re-appear right after - the
      // "blue dot notifier" the user reported. The next callback writes the
      // state of the new selection anyway.
      editor.off("component:update", callback);
    };
  }, [sle, cmpRules, editor]);
};
