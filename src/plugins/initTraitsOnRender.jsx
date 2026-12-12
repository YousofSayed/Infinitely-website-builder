
import { getMediaBreakpoint } from "@/helpers/functions";
import { isFunction } from "lodash";

/**
 * Initializes traits for newly created components in batches.
 *
 * @param {import("grapesjs").Editor} editor
 */
export const initTraitsOnRender = (editor) => {
  /** @type {Map<import("grapesjs").Component, boolean>} */
  const pendingTraits = new Map();

  let timeout = null;
  let isProcessing = false;

  const scheduleProcessing = () => {
    if (timeout !== null) {
      clearTimeout(timeout);
    }

    timeout = setTimeout(processPendingTraits, 50);
  };

  const processPendingTraits = () => {
    timeout = null;

    if (isProcessing || pendingTraits.size === 0) {
      return;
    }

    isProcessing = true;

    const batch = [...pendingTraits.keys()];
    pendingTraits.clear();

    editor.UndoManager.stop();

    try {
      const mediaBreakPoint = getMediaBreakpoint(editor);

      for (const model of batch) {
        if (!model || typeof model.getTraits !== "function") {
          continue;
        }

        const traits = model.getTraits();
        const attrs = model.getAttributes();

        for (const trait of traits) {
          const config = trait.attributes;
          const name = config?.name;
          const role = config?.role;

          if (!name) {
            continue;
          }

          if (attrs[name] && role === "attribute") {
            trait.set("value", attrs[name], {
              avoidStore: true,
            });

            config.value = attrs[name];
          }

          if (role === "handler") {
            trait.set("value", attrs[name], {
              avoidStore: true,
            });

            model.removeAttributes([name], {
              avoidStore: true,
            });
          }

          if (!attrs[name]) {
            model.removeAttributes([name], {
              avoidStore: true,
            });
          }

          if (isFunction(config?.init)) {
            config.init({
              editor,
              trait: config,
              model,
              mediaBreakPoint,
            });
          }
        }
      }
    } catch (error) {
      console.error("Failed to initialize component traits:", error);
    } finally {
      editor.clearDirtyCount();
      editor.UndoManager.start();
      isProcessing = false;

      if (pendingTraits.size > 0) {
        scheduleProcessing();
      }
    }
  };

  editor.on("component:create", (model) => {
    if (!model || typeof model.getTraits !== "function") {
      return;
    }

    pendingTraits.set(model, true);
    scheduleProcessing();
  });

  editor.on("destroy", () => {
    if (timeout !== null) {
      clearTimeout(timeout);
      timeout = null;
    }

    pendingTraits.clear();
  });
};


// import { parse } from "@/helpers/cocktail";
// import { getMediaBreakpoint, isWordpress } from "@/helpers/functions";
// import { isFunction } from "lodash";

// /**
//  *
//  * @param {import('grapesjs').Editor} editor
//  */
// export const initTraitsOnRender = (editor) => {
//   const pendingTraits = new Map();
//   let timeout = null;

//   editor.on(
//     "component:create",
//     /**
//      *
//      * @param {import('grapesjs').Component} model
//      */
//     (model) => {
      
//       const traits = model.getTraits();
//       const attrs = model.getAttributes();
//       editor.UndoManager.stop();
//       for (const trait of traits) {
        
//         if (
//           attrs[trait.attributes.name] &&
//           trait.attributes.role == "attribute"
//         ) {
//           trait.set("value", attrs[trait.attributes.name], {
//             avoidStore: true,
//           });
//           trait.attributes.value = attrs[trait.attributes.name];
//         }
//         // console.log(
//         //   "attr name : ",
//         //   attrs?.[trait?.attributes?.name],
//         //   trait?.attributes?.name,
//         // );

//         if (trait.attributes.role == "handler") {
//           trait.set("value", attrs[trait.attributes.name], {
//             avoidStore: true,
//           });
//           model.removeAttributes([trait.attributes.name], { avoidStore: true });
//         }

//         !attrs[trait.attributes.name] &&
//           model.removeAttributes([trait.attributes.name], { avoidStore: true });

//         //Handling init callback
//         trait.attributes?.init &&
//           isFunction(trait.attributes?.init) &&
//           trait.attributes?.init({
//             editor,
//             trait: trait.attributes,
//             model,
//             mediaBreakPoint: getMediaBreakpoint(editor),
//           });

//         editor.clearDirtyCount();
//       }
//       editor.UndoManager.start();
//       // console.log("autoplay traits : ", traits);
//     },
//   );
// };
