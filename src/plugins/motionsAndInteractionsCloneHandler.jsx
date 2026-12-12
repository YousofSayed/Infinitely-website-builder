// import {
//   current_page_id,
//   current_project_id,
//   interactionId,
//   interactionInstanceId,
//   mainInteractionId,
//   mainMotionId,
//   motionId,
//   motionInstanceId,
// } from "@/constants/shared";
// import { buildInteractionsAttributes } from "@/helpers/bridge";
// import { db } from "@/helpers/db";
// import {
//   deleteAttributesInAllPages,
//   doInNormal,
//   getInfinitelySymbolInfo,
//   getProjectData,
//   getProjectSettings,
//   handleCloneComponent,
//   preventSelectNavigation,
//   store,
// } from "@/helpers/functions";
// import { cloneDeep, isPlainObject, random, uniqueId } from "lodash";

// /**
//  *
//  * @param {import('grapesjs').Editor} editor
//  * @returns
//  */
// export const motionsAndInteractionsCloneHandler = (editor) => {
//   // editor.on("component:clone", async (model) => {
//   //   await handleCloneComponent(model, editor);
//   // });


  

//   console.log(`motionsAndInteractionsCloneHandler plugin is fire`);

//   // /**
//   //  *
//   //  * @param {import('grapesjs').Component} model
//   //  */
//   // const recuseCmp = async (model, data = {}) => {
//   //   if (model.handled) return;
//   //   model.handled = true;
//   //   const symbolInfo = getInfinitelySymbolInfo(model);
//   //   if (symbolInfo.isSymbol) return;
//   //   if (model.get("type").toLowerCase() == "textnode") return;
//   //   const attributes = model.getAttributes();
//   //   const projectData = {
//   //     ...(await getProjectData()),
//   //     ...data,
//   //   };

//   //   console.log('motionsAndInteractionsCloneHandler plugin recuseCmp', model, attributes, projectData);

//   //   // 1- Handle Motions
//   //   const mainId = attributes[motionId] || attributes[mainMotionId];
//   //   const instanceId = attributes[motionInstanceId];
//   //   const interactionsId =
//   //     attributes[interactionId] || attributes[mainInteractionId];
//   //   const interactionInstanceIdAttr = attributes[interactionInstanceId];
//   //   const isNotMainMotion =
//   //     editor.getWrapper().find(`[${motionId}="${mainId}"] `).length > 1;
//   //   const isThereSameMotionInstance =
//   //     editor.getWrapper().find(`[${motionInstanceId}="${instanceId}"] `)
//   //       .length > 1;
//   //   const isNotMainInteractions =
//   //     editor.getWrapper().find(`[${interactionId}="${interactionsId}"]`)
//   //       .length > 1;
//   //   const isThereSameInteractionsInstance =
//   //     editor
//   //       .getWrapper()
//   //       .find(`[${interactionInstanceId}="${interactionInstanceIdAttr}"] `)
//   //       .length > 1;

//   //   let isChanged = false;
//   //   // return;
//   //   if (!(mainId || interactionId)) return;

//   //   if (mainId && (isNotMainMotion || isThereSameMotionInstance)) {
//   //     console.log("this motion is already in use");
//   //     const uuid = uniqueId(`mt${random(99, 9999)}${random(99, 599)}`);
//   //     console.log(
//   //       "motion will update : ",
//   //       mainId,
//   //       projectData?.motions?.[mainId],
//   //     );

//   //     !isPlainObject(projectData?.motions?.[mainId]?.instances) &&
//   //       (projectData.motions[mainId].instances = {});
//   //     projectData.motions[mainId].instances[uuid] = {
//   //       id: uuid,
//   //       page: localStorage.getItem(current_page_id),
//   //     };
//   //     projectData.motions[mainId].pages = [
//   //       ...new Set([
//   //         ...projectData.motions[mainId].pages,
//   //         localStorage.getItem(current_page_id),
//   //       ]),
//   //     ];
//   //     model.removeAttributes([motionId]);
//   //     model.addAttributes({ [motionInstanceId]: uuid, [mainMotionId]: mainId } , { avoidStore:true});
//   //     editor.clearDirtyCount();
//   //     // preventSelectNavigation(editor, model);
//   //     console.log("main motion", model, model.getEl());
//   //     isChanged = true;
//   //   }

//   //   if (
//   //     interactionsId &&
//   //     (isNotMainInteractions || isThereSameInteractionsInstance)
//   //   ) {
//   //     const uuid = uniqueId(`iNN${random(99, 9999)}${random(99, 599)}`);
//   //     model.removeAttributes([interactionId]);
//   //     model.addAttributes({
//   //       ...buildInteractionsAttributes(
//   //         projectData.interactions[interactionsId],
//   //         uuid,
//   //         true,
//   //       ),
//   //       [interactionInstanceId]: uuid,
//   //       [mainInteractionId]: interactionsId,
//   //     });
//   //     preventSelectNavigation(editor, model);
//   //     isChanged = true;
//   //   }

//   //   if (isChanged) {
//   //     const updateResponse = await db.projects.update(
//   //       +localStorage.getItem(current_project_id),
//   //       {
//   //         motions: cloneDeep(projectData.motions),
//   //         interactions: cloneDeep(projectData.interactions),
//   //       },
//   //     );

//   //     // console.log(
//   //     //   "updateResponse : ",
//   //     //   updateResponse,
//   //     //   await getProjectData(),
//   //     //   projectData.motions,
//   //     //   model.getEl()
//   //     // );
//   //   }

//   //   const childs = model.components().models;
//   //   for (const child of childs) {
//   //     await recuseCmp(child, projectData);
//   //   }
//   // };

//   ///==========================================================================
//   /**
//    * Process a component subtree efficiently.
//    *
//    * @param {import('grapesjs').Component} model
//    * @param {object} data
//    */
//   const recuseCmp = async (model, data = {}) => {
//     if (!model) return;

//     // Load the project snapshot only once.
//     const projectData =
//       data && Object.keys(data).length ? data : await getProjectData();

//     const pageId = localStorage.getItem(current_page_id);
//     const projectId = +localStorage.getItem(current_project_id);

//     const trackedAttrs = [
//       motionId,
//       motionInstanceId,
//       interactionId,
//       interactionInstanceId,
//     ];

//     // Build attribute counts once instead of querying the rendered DOM
//     // repeatedly for every component.
//     const counts = new Map(trackedAttrs.map((attr) => [attr, new Map()]));

//     const changeCount = (attr, value, delta) => {
//       if (value == null || value === "") return;

//       const values = counts.get(attr);
//       if (!values) return;

//       const next = (values.get(value) || 0) + delta;

//       if (next <= 0) values.delete(value);
//       else values.set(value, next);
//     };

//     const syncCounts = (before, after) => {
//       for (const attr of trackedAttrs) {
//         if (before[attr] === after[attr]) continue;

//         changeCount(attr, before[attr], -1);
//         changeCount(attr, after[attr], 1);
//       }
//     };

//     const getCount = (attr, value) =>
//       value == null || value === "" ? 0 : counts.get(attr)?.get(value) || 0;

//     // Include all descendants, but not the wrapper itself.
//     const collect = (parent) => {
//       const children = parent.components().models;

//       for (const child of children) {
//         const attrs = child.getAttributes();

//         for (const attr of trackedAttrs) {
//           changeCount(attr, attrs[attr], 1);
//         }

//         collect(child);
//       }
//     };

//     collect(editor.getWrapper());

//     let isChanged = false;
//     const visited = new Set();

//     const visit = (cmp) => {
//       if (!cmp || visited.has(cmp)) return;
//       visited.add(cmp);

//       // Preserve your existing handled guard.
//       if (cmp.handled) return;
//       cmp.handled = true;

//       const symbolInfo = getInfinitelySymbolInfo(cmp);

//       // Preserve the original behavior of skipping symbols and text nodes.
//       if (symbolInfo.isSymbol) return;

//       if (String(cmp.get("type") || "").toLowerCase() === "textnode") {
//         return;
//       }

//       const attributes = cmp.getAttributes();

//       const mainId = attributes[motionId] || attributes[mainMotionId];
//       const instanceId = attributes[motionInstanceId];

//       const interactionsId =
//         attributes[interactionId] || attributes[mainInteractionId];

//       const interactionInstanceIdAttr = attributes[interactionInstanceId];

//       // Use in-memory counts instead of four DOM queries.
//       const isNotMainMotion = !!mainId && getCount(motionId, mainId) > 1;

//       const isThereSameMotionInstance =
//         !!instanceId && getCount(motionInstanceId, instanceId) > 1;

//       const isNotMainInteractions =
//         !!interactionsId && getCount(interactionId, interactionsId) > 1;

//       const isThereSameInteractionsInstance =
//         !!interactionInstanceIdAttr &&
//         getCount(interactionInstanceId, interactionInstanceIdAttr) > 1;

//       // 1. Handle motions.
//       if (
//         mainId &&
//         projectData.motions?.[mainId] &&
//         (isNotMainMotion || isThereSameMotionInstance)
//       ) {
//         const uuid = uniqueId(`mt${random(99, 9999)}${random(99, 599)}`);

//         const motion = projectData.motions[mainId];

//         if (!isPlainObject(motion.instances)) {
//           motion.instances = {};
//         }

//         motion.instances[uuid] = {
//           id: uuid,
//           page: pageId,
//         };

//         motion.pages = [...new Set([...(motion.pages || []), pageId])];

//         const before = cmp.getAttributes();

//         cmp.removeAttributes([motionId]);

//         cmp.addAttributes(
//           {
//             [motionInstanceId]: uuid,
//             [mainMotionId]: mainId,
//           },
//           { avoidStore: true },
//         );

//         syncCounts(before, cmp.getAttributes());
//         isChanged = true;
//       }

//       // 2. Handle interactions.
//       if (
//         interactionsId &&
//         projectData.interactions?.[interactionsId] &&
//         (isNotMainInteractions || isThereSameInteractionsInstance)
//       ) {
//         const uuid = uniqueId(`iNN${random(99, 9999)}${random(99, 599)}`);

//         const before = cmp.getAttributes();

//         cmp.removeAttributes([interactionId]);

//         cmp.addAttributes(
//           {
//             ...buildInteractionsAttributes(
//               projectData.interactions[interactionsId],
//               uuid,
//               true,
//             ),
//             [interactionInstanceId]: uuid,
//             [mainInteractionId]: interactionsId,
//           },
//           { avoidStore: true },
//         );

//         syncCounts(before, cmp.getAttributes());

//         preventSelectNavigation(editor, cmp);
//         isChanged = true;
//       }

//       // IMPORTANT: always visit children, even if this component has
//       // no motion or interaction.
//       for (const child of cmp.components().models) {
//         visit(child);
//       }
//     };

//     visit(model);

//     // Persist the entire operation once, not once per component.
//     if (isChanged) {
//       await db.projects.update(projectId, {
//         motions: cloneDeep(projectData.motions),
//         interactions: cloneDeep(projectData.interactions),
//       });
//     }
//   };
//   ///==========================================================================

//   let timeout;

//   editor.on(
//     "component:mount",
//     /**
//      *
//      * @param {import('grapesjs').Component} model
//      */
//     (model) => {
//       console.log("before timeout in motionsAndInteractionsCloneHandler");

//       timeout && clearTimeout(timeout);
//       timeout = setTimeout(async () => {
//         const cmps = editor
//           .getWrapper()
//           .find(
//             `[${motionId}] , [${mainMotionId}] , [${interactionId}] , [${mainInteractionId}]`,
//           );

//         console.log(
//           "after timeout in motionsAndInteractionsCloneHandler",
//           cmps,
//         );
//         for (const cmp of cmps) {
//           await recuseCmp(cmp);
//         }
//       }, 20);
//     },
//   );

//   // editor.on(
//   //   "component:create",
//   //   /**
//   //    *
//   //    * @param {import('grapesjs').Component} model
//   //    */
//   //   (model) => {

//   //     timeout && clearTimeout(timeout);
//   //     timeout = setTimeout(async () => {
//   //       const cmps = editor
//   //         .getWrapper()
//   //         .find(
//   //           `[${motionId}] , [${mainMotionId}] , [${interactionId}] , [${mainInteractionId}]`,
//   //         );
//   //       for (const cmp of cmps) {
//   //         await recuseCmp(cmp);
//   //       }
//   //     }, 20);

//   //   },
//   // );

//   const removerBeforeHandler =
//     /**
//      *
//      * @param {import('grapesjs').Component} model
//      */
//     (model, remove, options) => {
//       console.log(
//         "from remover : ",
//         editor.infLoading,
//         options.infinitelyClear,
//       );

//       if (editor.leaving || editor.infLoading || options.infinitelyClear)
//         return;
//       const attributes = model.getAttributes();
//       const symbolInfo = getInfinitelySymbolInfo(model);
//       if (symbolInfo.isSymbol) return;
//       const mainId = attributes[motionId];
//       const mainIntaractionsIdAttr = attributes[interactionId];
//       console.log(
//         "from remover : ",
//         editor.infLoading,
//         options.infinitelyClear,
//         mainId,
//         mainIntaractionsIdAttr,
//       );
//       if (!(mainId || mainIntaractionsIdAttr)) return;
//       options.abort = true;
//       (async () => {
//         const projectData = await getProjectData();
//         const motion = projectData.motions[mainId];
//         const instancesLength = Object.keys(motion?.instances || {}).length;
//         const { projectSettings } = getProjectSettings();
//         const cnfrm =
//           mainId && mainIntaractionsIdAttr
//             ? confirm(
//                 `This component is the main motion and main interactions. If you remove them, all their instances will also be removed (In current page only). Are you sure you want to remove it?`,
//               )
//             : mainId
//               ? confirm(
//                   `This component is the main motion. If you remove it, all its instances will also be removed (In current page only). Are you sure you want to remove it?`,
//                 )
//               : mainIntaractionsIdAttr
//                 ? confirm(
//                     `This component is the main interactions. If you remove it, all its instances will also be removed (In current page only). Are you sure you want to remove it?`,
//                   )
//                 : null;
//         if (!cnfrm) return;
//         // doInNormal(() => {
//         if (cnfrm && mainId) {
//           // editor.UndoManager.stop();
//           const keysWillRemoved = {
//             [motionId]: mainId,
//             [mainMotionId]: mainId,
//             [motionInstanceId]: "",
//             ...Object.fromEntries(
//               Object.keys(motion.instances).map((key) => [
//                 motionInstanceId,
//                 key,
//               ]),
//             ),
//           };
//           // model.removeAttributes([mainMotionId, motionId, motionInstanceId]);
//           // const originalAutosave = editor.Storage.config.autosave;
//           editor
//             .getWrapper()
//             .find(`[${motionId}="${mainId}"] , [${mainMotionId}="${mainId}"]`)
//             .forEach((model) => {
//               model.removeAttributes(Object.keys(keysWillRemoved));
//             });
//           editor.Storage.setAutosave(false);
//           // deleteAttributesInAllPages(keysWillRemoved, () => {
//           //   editor.Storage.setAutosave(projectSettings.enable_auto_save);
//           //   // editor.UndoManager.start();
//           //   model.remove();
//           //   projectSettings.enable_auto_save && store({}, editor);
//           //   // options.abort = false;
//           //   console.log("motion removed", mainId, mainIntaractionsIdAttr);
//           // });
//         }

//         if (cnfrm && mainIntaractionsIdAttr) {
//           const keysWillRemoved = [
//             mainInteractionId,
//             interactionId,
//             interactionInstanceId,
//           ];

//           editor
//             .getWrapper()
//             .find(
//               `[${interactionId}="${mainIntaractionsIdAttr}"] , [${mainInteractionId}="${mainIntaractionsIdAttr}"]`,
//             )
//             .forEach((model) => {
//               model.removeAttributes(keysWillRemoved);
//             });

//           model.removeAttributes();

//           editor.Storage.setAutosave(false);
//           // const interactions = projectData.interactions[mainIntaractionsIdAttr];
//           // deleteAttributesInAllPages(
//           //   {
//           //     // [interactionId]: mainIntaractionsIdAttr,
//           //     [mainInteractionId]: mainIntaractionsIdAttr,
//           //     [interactionInstanceId]: null,
//           //     ...Object.fromEntries(
//           //       Object.keys(
//           //         buildInteractionsAttributes(
//           //           interactions,
//           //           mainIntaractionsIdAttr
//           //         ) || {}
//           //       ).map((key) => [key, null])
//           //     ),
//           //   },
//           //   () => {
//           // editor.Storage.setAutosave(projectSettings.enable_auto_save);
//           // // editor.UndoManager.start();
//           // model.remove();
//           // projectSettings.enable_auto_save && store({}, editor);
//           // // options.abort = false;
//           //   },
//           //   `[${mainInteractionId}="${mainIntaractionsIdAttr}"][${interactionInstanceId}]`
//           // );
//         }
//         // });

//         editor.Storage.setAutosave(projectSettings.enable_auto_save);
//         // editor.UndoManager.start();
//         model.remove();
//         projectSettings.enable_auto_save && store({}, editor);
//         // options.abort = false;
//       })();
//     };
//   editor.removerBeforeHandler = removerBeforeHandler;
//   editor.on("component:remove:before", editor.removerBeforeHandler);
//   // editor.on("component:clone:before", editor.removerBeforeHandler);
// };


import {
  current_page_id,
  current_project_id,
  interactionId,
  interactionInstanceId,
  mainInteractionId,
  mainMotionId,
  motionId,
  motionInstanceId,
} from "@/constants/shared";
import { buildInteractionsAttributes } from "@/helpers/bridge";
import { db } from "@/helpers/db";
import {
  deleteAttributesInAllPages,
  doInNormal,
  getInfinitelySymbolInfo,
  getProjectData,
  getProjectSettings,
  handleCloneComponent,
  preventSelectNavigation,
  store,
} from "@/helpers/functions";
import { cloneDeep, isPlainObject, random, uniqueId } from "lodash";

/**
 * 
 * @param {import('grapesjs').Editor} editor 
 */
export const motionsAndInteractionsCloneHandler = (editor) => {
  console.log("motionsAndInteractionsCloneHandler plugin is fire");

  /**
   * Process multiple matching components in one pass.
   * Project data and wrapper-wide attribute counts are calculated once
   * per batch instead of once for every matching component.
   */
  const recuseCmp = async (models, suppliedProjectData = null) => {
    if (!models) return;

    const roots = (Array.isArray(models) ? models : [models]).filter(Boolean);

    if (!roots.length) return;

    const projectData =
      suppliedProjectData || (await getProjectData());

    if (!projectData) return;

    const pageId = localStorage.getItem(current_page_id);
    const projectId = +localStorage.getItem(current_project_id);

    const trackedAttrs = [
      motionId,
      motionInstanceId,
      interactionId,
      interactionInstanceId,
    ];

    const counts = new Map(
      trackedAttrs.map((attr) => [attr, new Map()]),
    );

    const changeCount = (attr, value, delta) => {
      if (value == null || value === "") return;

      const values = counts.get(attr);
      if (!values) return;

      const next = (values.get(value) || 0) + delta;

      if (next <= 0) {
        values.delete(value);
      } else {
        values.set(value, next);
      }
    };

    const syncCounts = (before, after) => {
      for (const attr of trackedAttrs) {
        if (before[attr] === after[attr]) continue;

        changeCount(attr, before[attr], -1);
        changeCount(attr, after[attr], 1);
      }
    };

    const getCount = (attr, value) =>
      value == null || value === ""
        ? 0
        : counts.get(attr)?.get(value) || 0;

    // Count tracked attributes across the wrapper only once per batch.
    // Exclude the wrapper itself.
    const collect = (parent) => {
      const children = parent.components().models;

      for (const child of children) {
        const attrs = child.getAttributes();

        for (const attr of trackedAttrs) {
          changeCount(attr, attrs[attr], 1);
        }

        collect(child);
      }
    };

    collect(editor.getWrapper());

    let isChanged = false;
    const visited = new Set();

    const visit = (cmp) => {
      if (!cmp || visited.has(cmp)) return;

      visited.add(cmp);

      if (cmp.handled) return;

      cmp.handled = true;

      const symbolInfo = getInfinitelySymbolInfo(cmp);

      // Preserve existing symbol and text-node behavior.
      if (symbolInfo.isSymbol) return;

      if (
        String(cmp.get("type") || "").toLowerCase() === "textnode"
      ) {
        return;
      }

      const attributes = cmp.getAttributes();

      const mainId =
        attributes[motionId] || attributes[mainMotionId];

      const instanceId = attributes[motionInstanceId];

      const interactionsId =
        attributes[interactionId] ||
        attributes[mainInteractionId];

      const interactionInstanceIdAttr =
        attributes[interactionInstanceId];

      const isNotMainMotion =
        !!mainId && getCount(motionId, mainId) > 1;

      const isThereSameMotionInstance =
        !!instanceId &&
        getCount(motionInstanceId, instanceId) > 1;

      const isNotMainInteractions =
        !!interactionsId &&
        getCount(interactionId, interactionsId) > 1;

      const isThereSameInteractionsInstance =
        !!interactionInstanceIdAttr &&
        getCount(
          interactionInstanceId,
          interactionInstanceIdAttr,
        ) > 1;

      if (
        mainId &&
        projectData.motions?.[mainId] &&
        (isNotMainMotion || isThereSameMotionInstance)
      ) {
        const uuid = uniqueId(
          `mt${random(99, 9999)}${random(99, 599)}`,
        );

        const motion = projectData.motions[mainId];

        if (!isPlainObject(motion.instances)) {
          motion.instances = {};
        }

        motion.instances[uuid] = {
          id: uuid,
          page: pageId,
        };

        motion.pages = [
          ...new Set([...(motion.pages || []), pageId]),
        ];

        const before = cmp.getAttributes();

        cmp.removeAttributes([motionId]);

        cmp.addAttributes(
          {
            [motionInstanceId]: uuid,
            [mainMotionId]: mainId,
          },
          { avoidStore: true },
        );

        syncCounts(before, cmp.getAttributes());
        isChanged = true;
      }

      if (
        interactionsId &&
        projectData.interactions?.[interactionsId] &&
        (isNotMainInteractions ||
          isThereSameInteractionsInstance)
      ) {
        const uuid = uniqueId(
          `iNN${random(99, 9999)}${random(99, 599)}`,
        );

        const before = cmp.getAttributes();

        cmp.removeAttributes([interactionId]);

        cmp.addAttributes(
          {
            ...buildInteractionsAttributes(
              projectData.interactions[interactionsId],
              uuid,
              true,
            ),
            [interactionInstanceId]: uuid,
            [mainInteractionId]: interactionsId,
          },
          { avoidStore: true },
        );

        syncCounts(before, cmp.getAttributes());

        preventSelectNavigation(editor, cmp);
        isChanged = true;
      }

      for (const child of cmp.components().models) {
        visit(child);
      }
    };

    // Process every matching root using the same counts and visited set.
    for (const root of roots) {
      editor.UndoManager.stop();
      visit(root);
      editor.UndoManager.start();
    }

    // Persist once after processing the complete batch.
    if (isChanged) {
      await db.projects.update(projectId, {
        motions: cloneDeep(projectData.motions),
        interactions: cloneDeep(projectData.interactions),
      });
    }
  };

  // Debounce mount events so a large cloned subtree is handled as one batch.
  let timeout;
  let processing = false;
  let rerunRequested = false;

  const scheduleMotionInteractionProcessing = () => {
    if (editor.leaving || editor.infLoading) return;

    clearTimeout(timeout);

    timeout = setTimeout(async () => {
      if (editor.leaving || editor.infLoading) return;

      // If processing is already underway, schedule one follow-up pass.
      if (processing) {
        rerunRequested = true;
        return;
      }

      processing = true;

      try {
        do {
          rerunRequested = false;

          const cmps = editor
            .getWrapper()
            .find(
              `[${motionId}], [${mainMotionId}], [${interactionId}], [${mainInteractionId}]`,
            );

          if (!cmps.length) break;

          // One project-data read, one wrapper count, one persistence pass.
          await recuseCmp(cmps);
        } while (
          rerunRequested &&
          !editor.leaving &&
          !editor.infLoading
        );
      } catch (error) {
        console.error(
          "Failed to process cloned motions/interactions:",
          error,
        );
      } finally {
        processing = false;

        // Handle a mount event that arrived as the batch was finishing.
        if (rerunRequested && !editor.leaving && !editor.infLoading) {
          scheduleMotionInteractionProcessing();
        }
      }
    }, 20);
  };

  editor.on(
    "component:mount",
    scheduleMotionInteractionProcessing,
  );

  const removerBeforeHandler = (model, remove, options) => {
    console.log(
      "from remover : ",
      editor.infLoading,
      options.infinitelyClear,
    );

    if (
      editor.leaving ||
      editor.infLoading ||
      options.infinitelyClear
    ) {
      return;
    }

    const attributes = model.getAttributes();
    const symbolInfo = getInfinitelySymbolInfo(model);

    if (symbolInfo.isSymbol) return;

    const mainId = attributes[motionId];
    const mainInteractionsId = attributes[interactionId];

    console.log(
      "from remover : ",
      editor.infLoading,
      options.infinitelyClear,
      mainId,
      mainInteractionsId,
    );

    if (!(mainId || mainInteractionsId)) return;

    options.abort = true;

    (async () => {
      const projectData = await getProjectData();
      const motion = projectData.motions[mainId];
      const { projectSettings } = getProjectSettings();

      const confirmed =
        mainId && mainInteractionsId
          ? confirm(
              "This component is the main motion and main interactions. If you remove them, all their instances will also be removed (In current page only). Are you sure you want to remove it?",
            )
          : mainId
            ? confirm(
                "This component is the main motion. If you remove it, all its instances will also be removed (In current page only). Are you sure you want to remove it?",
              )
            : mainInteractionsId
              ? confirm(
                  "This component is the main interactions. If you remove it, all their instances will also be removed (In current page only). Are you sure you want to remove it?",
                )
              : null;

      if (!confirmed) return;

      if (confirmed && mainId) {
        const keysWillRemoved = {
          [motionId]: mainId,
          [mainMotionId]: mainId,
          [motionInstanceId]: "",
          ...Object.fromEntries(
            Object.keys(motion?.instances || {}).map((key) => [
              motionInstanceId,
              key,
            ]),
          ),
        };

        editor
          .getWrapper()
          .find(
            `[${motionId}="${mainId}"], [${mainMotionId}="${mainId}"]`,
          )
          .forEach((component) => {
            component.removeAttributes(Object.keys(keysWillRemoved));
          });

        editor.Storage.setAutosave(false);
      }

      if (confirmed && mainInteractionsId) {
        const keysWillRemoved = [
          mainInteractionId,
          interactionId,
          interactionInstanceId,
        ];

        editor
          .getWrapper()
          .find(
            `[${interactionId}="${mainInteractionsId}"], [${mainInteractionId}="${mainInteractionsId}"]`,
          )
          .forEach((component) => {
            component.removeAttributes(keysWillRemoved);
          });

        model.removeAttributes();

        editor.Storage.setAutosave(false);
      }

      editor.Storage.setAutosave(
        projectSettings.enable_auto_save,
      );

      model.remove();

      if (projectSettings.enable_auto_save) {
        store({}, editor);
      }
    })();
  };

  editor.removerBeforeHandler = removerBeforeHandler;

  editor.on(
    "component:remove:before",
    editor.removerBeforeHandler,
  );
};