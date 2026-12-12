// import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
// import { InfinitelyEvents } from "@/constants/infinitelyEvents";
// import {
//   current_dynamic_template_id,
//   current_page_id,
//   current_project_id,
//   current_symbol_id,
//   current_symbol_rule,
//   current_template_id,
//   DEV_SCRIPT_DEFINITIONS,
//   DEV_SCRIPT_DEFINITIONS_BEFORE,
//   DEV_STYLE_DEFINITIONS,
//   inf_symbol_Id_attribute,
//   mainScriptsForEditor,
//   SCRIPT_DEFINITIONS,
//   STYLE_DEFINITIONS,
// } from "@/constants/shared";
// import { defineRoot, getPageURLException } from "@/helpers/bridge";
// import { changePageName } from "@/helpers/customEvents";
// import { db } from "@/helpers/db";
// import {
//   callWorkerCommand,
//   doActionAndPreventSaving,
//   getComponentRules,
//   getInfinitelySymbolInfo,
//   getProjectData,
//   getProjectId,
//   getProjectSettings,
//   getTailwindcssStyles,
//   initSymbolTimout,
//   reloadEditor,
//   screenshotTimout,
//   updatePrevirePage,
//   workerCallbackMaker,
// } from "@/helpers/functions";
// import { infinitelyWorker } from "@/helpers/infinitelyWorker";
// import { opfs } from "@/helpers/initOpfs";
// import { initDBAssetsSw } from "@/serviceWorkers/initDBAssets-sw";
// import { updateThumbnailTimeout } from "@/plugins/updateProjectThumbnail";
// import { minify } from "csso";
// import { isBoolean, isFunction, isPlainObject } from "lodash";
// import { toast } from "react-toastify";
// import { fetcherWorker, pageBuilderWorker } from "@/helpers/defineWorkers";
// import { editorStorageInstance } from "@/constants/InfinitelyInstances";

// let loadFooterScriptsCallback, loadHeadScriptsCallback, loadMainScriptsCallback;
// let storeTimeout;
// let pageBuilderTimeout;
// let loadTimeout, appenderTimeout;
// let currentPageName = localStorage.getItem(current_page_id);

// /**
//  * Safely applies saved body attributes to the GrapesJS wrapper without
//  * unconditionally wiping legitimate user classes or internal editor states.
//  */
// const attrsCallback = (editor, projectData) => {
//   const currentPageId = localStorage.getItem(current_page_id);
//   const pageRecord = projectData?.pages?.[`${currentPageId}`];
//   const bodyAttributes = pageRecord?.bodyAttributes || {};

//   const applyAttributes = () => {
//     const wrapper = editor.getWrapper();
//     if (!wrapper) return;

//     editor.wrapperWillUpdateClass = true;

//     const currentAttrs =
//       wrapper.getAttributes({ noClass: false, noStyle: false }) || {};

//     const keysToRemove = Object.keys(currentAttrs).filter(
//       (k) => !(k in bodyAttributes),
//     );
//     if (keysToRemove.length > 0) {
//       wrapper.removeAttributes(keysToRemove, { avoidStore: true });
//     }

//     if (Object.keys(bodyAttributes).length > 0) {
//       wrapper.setAttributes(bodyAttributes, { avoidStore: true });
//     }

//     editor.wrapperWillUpdateClass = false;
//     editor.clearDirtyCount();
//   };

//   applyAttributes();
// };

// async function getAllSymbolsStyles() {
//   const projectData = await getProjectData();
//   const allSymbolsStyle = await (
//     await Promise.all(
//       Object.values(projectData.blocks)
//         .filter((block) => block.pathes.style)
//         .map(
//           async (symbol) =>
//             await (await opfs.getFile(defineRoot(symbol.pathes.style))).text(),
//         ),
//     )
//   ).join("\n");

//   return await callWorkerCommand(fetcherWorker, "minifyCss", {
//     css: allSymbolsStyle,
//   });
// }

// export const loadElements = async (
//   editor,
//   { justSendToWorker = false, onSend = (response = [], styles) => {} },
// ) => {
//   !editor.loadTimes && (editor.loadTimes = 0);
//   editor.loadTimes++;
//   editor.trigger(InfinitelyEvents.storage.loadStart);

//   const projectID = +localStorage.getItem(current_project_id);
//   const projectData = await db.projects.get(projectID);
//   const projectSettings = getProjectSettings().projectSettings;

//   console.time("loading");
//   let cssCode = "";

//   const loadCurrentPage = async () => {
//     if (!localStorage.getItem(current_page_id)) {
//       localStorage.setItem(current_page_id, "index");
//     }
//     currentPageName = localStorage.getItem(current_page_id);
//     const currentPageId = currentPageName;

//     let cssStyles = "";
//     try {
//       cssStyles = await (
//         await opfs.getFile(defineRoot(`css/${currentPageId}.css`))
//       ).text();
//     } catch (e) {
//       console.warn("CSS file not found, using empty CSS");
//     }

//     let allSymbolsStyle = await getAllSymbolsStyles();

//     cssCode = await callWorkerCommand(fetcherWorker, "minifyCss", {
//       css: `${cssStyles} ${allSymbolsStyle}`,
//       options: { restructure: false },
//     });

//     const getElements = async () => {
//       const workerRes = await callWorkerCommand(
//         infinitelyWorker,
//         "parseHTMLAndRaplceSymbols",
//         {
//           pageName: currentPageId,
//           projectId: +projectID,
//         },
//       );

//       if (!workerRes || workerRes.done === false) {
//         throw new Error(workerRes?.msg || "Failed to parse HTML from worker");
//       }
//       return workerRes.response || [];
//     };

//     editor.onReady(() => {
//       const iframeEl = editor.Canvas.getFrameEl();
//       const root = iframeEl.contentDocument.documentElement;
//       const themes = projectData.themes;
//       if (!themes) return;

//       root.setAttribute("data-theme", themes.default_theme);
//       root.setAttribute("data-mode", themes.default_mode);
//     });

//     editor.trigger(InfinitelyEvents.pages.select);
//     editor.trigger(InfinitelyEvents.pages.update);
//     editor.trigger(InfinitelyEvents.pages.all);
//     window.dispatchEvent(changePageName({ pageName: currentPageId }));

//     if (justSendToWorker) {
//       const response = await getElements();
//       await loadScripts(editor, projectData);
//       onSend([renderCssStyles(editor, cssCode), ...response], cssCode);
//       return;
//     } else {
//       return {
//         components: [
//           renderCssStyles(editor, cssCode),
//           ...(await getElements()),
//         ],
//       };
//     }
//   };

//   [current_symbol_rule, current_symbol_id, current_template_id].forEach(
//     (item) => sessionStorage.removeItem(item),
//   );

//   return await loadCurrentPage();
// };

// /**
//  *
//  * @param {import('grapesjs').Editor} editor
//  * @returns
//  */
// export const IDB = (editor) => {
//   console.log("IDB.js Fired");

//   const projectID = getProjectId();
//   let tId;
//   editor.infDirty = 0;

//   const clearTimeouts = () => {
//     infinitelyWorker.postMessage({ command: "clearTimeouts" });
//     initSymbolTimout && clearTimeout(initSymbolTimout);
//     loadTimeout && clearTimeout(loadTimeout);
//     storeTimeout && clearTimeout(storeTimeout);
//     screenshotTimout && clearTimeout(screenshotTimout);
//     updateThumbnailTimeout && clearTimeout(updateThumbnailTimeout);
//   };

//   if (!projectID) {
//     console.error(`Error : No project id founded in local storage`);
//     return;
//   }

//   editor.Storage.add("infinitely", {
//     async load(options = {}) {
//       console.log("loading options : ", options);

//       // 1. Cancel any pending autosaves from TraitsAside to prevent race conditions
//       editor.trigger(InfinitelyEvents.storage.clearSaveTimeout);

//       // 2. If a store is actively running, wait for it to finish instead of returning early
//       if (editor.infStore) {
//         toast.warn(<ToastMsgInfo msg={`Waiting for save to complete...`} />);
//         await new Promise((resolve) => {
//           const cb = () => {
//             editor.off(InfinitelyEvents.storage.storeEnd, cb);
//             resolve();
//           };
//           editor.on(InfinitelyEvents.storage.storeEnd, cb);
//         });
//       }

//       if (editor.infLoading) {
//         return toast.warn(
//           <ToastMsgInfo msg={`Please wait while the editor is loading...`} />,
//         );
//       }

//       loadTimeout && clearTimeout(loadTimeout);
//       loadTimeout &&
//         window.cancelIdleCallback &&
//         cancelIdleCallback(loadTimeout);

//       editor.infLoading = true;
//       editor.trigger(InfinitelyEvents.storage.loadStart);
//       editorStorageInstance.emit(InfinitelyEvents.storage.loadStart);

//       try {
//         if (editor.getDirtyCount() > 0) {
//           const cnfrm = confirm(
//             `There are unsaved changes. Do you want to save them before reloading?`,
//           );
//           if (cnfrm) {
//             // Force store to run even though infLoading is true
//             editor.infForceStore = true;
//             await editor.store();
//             editor.infForceStore = false;

//             // Wait for store to actually finish
//             await new Promise((resolve) => {
//               const cb = () => {
//                 editor.off(InfinitelyEvents.storage.storeEnd, cb);
//                 resolve();
//               };
//               editor.on(InfinitelyEvents.storage.storeEnd, cb);
//             });

//             editor.StorageManager.setStepsBeforeSave(0);
//             editor.clearDirtyCount();
//             // Continue to load the page from DB instead of recursive call
//           }
//         }

//         const projectID = getProjectId();
//         const projectData = await getProjectData();
//         if (!projectData) throw new Error("Project data not found");

//         const { projectSettings } = getProjectSettings();
//         const currentPageId = localStorage.getItem(current_page_id) || "index";

//         const workerRes = await callWorkerCommand(
//           infinitelyWorker,
//           "parseHTMLAndRaplceSymbols",
//           {
//             pageName: currentPageId,
//             projectId: +projectID,
//           },
//         );

//         if (!workerRes || workerRes.done === false) {
//           throw new Error(workerRes?.msg || "Failed to parse HTML from worker");
//         }

//         const elements = workerRes.response || [];

//         let cssStyles = "";
//         try {
//           cssStyles = await (
//             await opfs.getFile(defineRoot(`css/${currentPageId}.css`))
//           ).text();
//         } catch (e) {
//           console.warn("CSS file not found, using empty CSS");
//         }

//         let allSymbolsStyle = await getAllSymbolsStyles();
//         const cssCode = await callWorkerCommand(fetcherWorker, "minifyCss", {
//           css: `${cssStyles} ${allSymbolsStyle}`,
//           options: { restructure: true },
//         });

//         editor.Storage.setAutosave(false);
//         editor.UndoManager.stop();

//         editor.Components.clear();
//         editor.DomComponents.clear();
//         editor.Css.clear();
//         editor.CssComposer.clear();
//         editor.setStyle("");
//         editor.setComponents("");
//         editor.select(undefined);
//         editor.clearDirtyCount();

//         editor.setComponents([...elements, renderCssStyles(editor, cssCode)]);

//         await loadScripts(editor, projectData);

//         editor.onReady(() => {
//           const iframeEl = editor.Canvas.getFrameEl();
//           const root = iframeEl.contentDocument.documentElement;
//           const themes = projectData.themes;
//           if (themes) {
//             themes?.default_theme &&
//               root.setAttribute("data-theme", themes?.default_theme);
//             themes?.default_mode &&
//               root.setAttribute("data-mode", themes?.default_mode);
//           }
//         });

//         [current_symbol_rule, current_symbol_id, current_template_id].forEach(
//           (item) => sessionStorage.removeItem(item),
//         );

//         attrsCallback(editor, projectData);

//         editor.trigger(InfinitelyEvents.pages.select);
//         editor.trigger(InfinitelyEvents.pages.update);
//         editor.trigger(InfinitelyEvents.pages.all);
//         window.dispatchEvent(changePageName({ pageName: currentPageId }));

//         const updatePreviewIframe = async() => {
//           // updatePrevirePage({
//           //   pageName: currentPageId,
//           //   projectId: projectID,
//           //   projectSetting: projectSettings,
//           //   data: {},
//           //   editorData: {},
//           // });

//           editor.off("canvas:frame:load:body", updatePreviewIframe);

//           await callWorkerCommand(pageBuilderWorker , 'writePreviewPage' , {
//             pageName: currentPageId,
//             projectId: projectID,
//             projectSetting: projectSettings,
//             data: {},
//             editorData: { canvasCss: editor.config.canvasCss }
//           })

//         };

//         editor.on("canvas:frame:load:body", updatePreviewIframe);

//         editor.render();
//         editor.UndoManager.start();
//         editor.Storage.setAutosave(projectSettings.enable_auto_save);
//       } catch (err) {
//         console.error("Load failed:", err);
//         toast.error(
//           <ToastMsgInfo
//             msg={`Failed to load page: ${err.message || "Unknown error"}`}
//           />,
//         );
//       } finally {
//         editor.infLoading = false;
//         editorStorageInstance.emit(InfinitelyEvents.storage.loadEnd);
//         editor.trigger(InfinitelyEvents.storage.loadEnd);
//         editor.clearDirtyCount();
//       }
//     },

//     store(storeProps = {}) {
//       if (editor.wrapperWillUpdateClass) {
//         editor.wrapperWillUpdateClass = false;
//         return;
//       }
//       if (storeTimeout) clearTimeout(storeTimeout);
//       if (pageBuilderTimeout) clearTimeout(pageBuilderTimeout);
//       if (editor.getDirtyCount() < 0) return;

//       // Allow store to run if forced (e.g. from load confirm dialog)
//       if (editor.infLoading && !editor.infForceStore) return;

//       if (editor.infLoadComponents) {
//         editor.needToStore = true;
//         return;
//       }

//       // Set infStore immediately to block any concurrent loads
//       editor.infStore = true;

//       storeTimeout = setTimeout(
//         () => {
//           const runStore = async () => {
//             const projectSettings = getProjectSettings().projectSettings;
//             editor.trigger(InfinitelyEvents.storage.storeStart);

//             let saveTimeoutId;

//             try {
//               tId && toast.done(tId);
//               if (!projectSettings.enable_auto_save) {
//                 tId = toast.loading(<ToastMsgInfo msg={"Saving..."} />);
//               }

//               const projectID = +localStorage.getItem(current_project_id);
//               const currentPageId = currentPageName;
//               const currentSymbolId = sessionStorage.getItem(current_symbol_id);
//               const projectData = await db.projects.get(projectID);
//               const files = {};
//               let tailwindcssStyle;

//               console.log('store start :');

//               const beforeunload = (e) => {
//                 e.preventDefault();
//                 e.returnValue = "";
//               };

//               if (projectSettings.enable_auto_save) {
//                 window.addEventListener("beforeunload", beforeunload);
//               }

//               const handleGlobalSymbol = async () => {
//                 if (!currentSymbolId) return false;
//                 const symbolEl = editor
//                   .getWrapper()
//                   .find(`[${inf_symbol_Id_attribute}="${currentSymbolId}"]`)[0];
//                 const symbolInf = getInfinitelySymbolInfo(editor.getSelected());
//                 const symbol = symbolInf?.symbol || symbolEl;
//                 const currentSymbol = projectData?.symbols?.[currentSymbolId];
//                 if (!symbol || !currentSymbol) return false;

//                 const content = symbol.toHTML({
//                   withProps: true,
//                   keepInlineStyle: true,
//                 });
//                 const style = getComponentRules({
//                   editor,
//                   cmp: symbol,
//                   nested: true,
//                 }).stringRules;

//                 files[currentSymbol.pathes.content] = content;
//                 files[currentSymbol.pathes.style] = style;
//                 return true;
//               };

//               await handleGlobalSymbol();

//               let cssCode = editor.getCss({
//                 avoidProtected: true,
//                 keepUnusedStyles: true,
//               });

//               // if (projectSettings?.enable_tailwind) {
//               //   const tailwindStyle = [
//               //     ...editor.Canvas.getDocument().head.querySelectorAll("style"),
//               //   ].find((style) =>
//               //     style.innerHTML.includes(
//               //       "MIT License | https://tailwindcss.com",
//               //     ),
//               //   );
//               //   tailwindcssStyle = tailwindStyle?.innerHTML || "";
//               // }

//               tailwindcssStyle = getTailwindcssStyles(editor);

//               const data = {
//                 pages: {
//                   ...projectData.pages,
//                   [currentPageId]: {
//                     ...projectData.pages[currentPageId],
//                     bodyAttributes: editor
//                       .getWrapper()
//                       .getAttributes({ noClass: false, noStyle: false }),
//                     symbols: (
//                       editor
//                         .getWrapper()
//                         .find(`[${inf_symbol_Id_attribute}]`) || []
//                     ).map(
//                       (cmp) => cmp.getAttributes()[inf_symbol_Id_attribute],
//                     ),
//                   },
//                 },
//               };

//               editor.Parser.config.optionsHtml.allowScripts = false;
//               files[`editor/pages/${currentPageId}.html`] = editor
//                 .getWrapper()
//                 .getInnerHTML({keepInlineStyle : true , withProps: true});
//                 // .getEl().innerHTML;

//               editor.Parser.config.optionsHtml.allowScripts = true;
//               files[`css/${currentPageId}.css`] = cssCode;

//               const propsData = {
//                 data,
//                 files,
//                 projectSetting: projectSettings,
//                 tailwindcssStyle,
//                 projectId: projectID,
//                 pageName: currentPageId,
//                 pageUrl: `pages/${currentPageId}.html`,
//                 updatePreviewPages: true,
//                 editorData: { canvasCss: editor.config.canvasCss },
//               };

//               const props = {
//                 ...propsData,
//                 ...(isFunction(storeProps)
//                   ? storeProps(propsData)
//                   : storeProps || {}),
//               };

//               let afterSave;
//               if (isFunction(props.afterSave)) {
//                 afterSave = props.afterSave;
//                 props.afterSave = null;
//               }

//               const onWorkerMessage = (ev) => {
//                 const { command, props: resProps } = ev.data;
//                 const isMatch = resProps?.projectId === projectID;

//                 if (
//                   isMatch &&
//                   (command === "updateDB" ||
//                     command === "storeGrapesjsDataIfSymbols")
//                 ) {
//                   clearTimeout(saveTimeoutId);
//                   infinitelyWorker.removeEventListener(
//                     "message",
//                     onWorkerMessage,
//                   );

//                   editor.trigger("block:add");
//                   editor.trigger("block:update");
//                   editor.infDirty = 0;
//                   editor.clearDirtyCount();

//                   isFunction(afterSave) && afterSave();
//                   editor.trigger(InfinitelyEvents.storage.storeEnd);

//                   infinitelyWorker.reInit((worker) => {
//                     worker.postMessage({
//                       command: "initOPFS",
//                       props: { id: opfs.id },
//                     });
//                   });

//                   if (projectSettings.enable_auto_save) {
//                     window.removeEventListener("beforeunload", beforeunload);
//                   }
//                   if (!projectSettings.enable_auto_save) {
//                     toast.done(tId);
//                     toast.success(
//                       <ToastMsgInfo msg={`Project saved successfully👍`} />,
//                     );
//                   }

//                   editor.Storage.setAutosave(projectSettings.enable_auto_save);
//                   editor.infStore = false; // Release lock
//                 }
//               };

//               // infinitelyWorker.addEventListener("message", onWorkerMessage);

//               // saveTimeoutId = setTimeout(() => {
//                 // infinitelyWorker.removeEventListener(
//                 //   "message",
//                 //   onWorkerMessage,
//                 // );
//                 // editor.infStore = false; // Release lock on timeout
//                 // editor.Storage.setAutosave(projectSettings.enable_auto_save);
//                 // if (projectSettings.enable_auto_save) {
//                 //   window.removeEventListener("beforeunload", beforeunload);
//                 // }
//                 // toast.error(
//                 //   <ToastMsgInfo
//                 //     msg={`Save timeout or failed to save project 🙁`}
//                 //   />,
//                 // );
//               // }, 60000);

//               // infinitelyWorker.postMessage({ command: "updateDB", props });

//               const resProps = await callWorkerCommand(
//                 infinitelyWorker,
//                 "updateDB",
//                 {
//                   ...props,
//                 },
//               );

//               await onWorkerMessage({
//                 data: { command: "updateDB", props: resProps },
//               });

//             } catch (err) {
//               console.error("Storage failed:", err);
//               editor.infStore = false; // Release lock on error
//               if (!projectSettings.enable_auto_save) {
//                 tId && toast.dismiss(tId);
//                 toast.error(
//                   <ToastMsgInfo msg={`Failed to save project 🙁`} />,
//                   { progressClassName: "bg-[crimson]" },
//                 );
//               }
//             }
//           };
//           runStore();
//         },
//         getProjectSettings().projectSettings?.enable_auto_save ? 700 : 0,
//       );
//       return storeTimeout;
//     },
//   });

//   editor.on(InfinitelyEvents.storage.clearSaveTimeout, () => {
//     clearTimeout(storeTimeout);
//     editor.infStore = false; // Release lock if store is cancelled
//   });

//   editor.on(InfinitelyEvents.storage.clearLoadTimeout, () =>
//     clearTimeout(loadTimeout),
//   );
// };

// export const renderCssStyles = (editor, cssCode) => {
//   const styleCmp = editor.getWrapper()?.find?.(`[infinitely-style]`)?.[0];
//   styleCmp?.[0] && styleCmp.remove();
//   return `<style infinitely-style>${cssCode}</style>`;
// };

// export const loadScripts = async (editor, projectData) => {
//   const currentPageName = localStorage.getItem(current_page_id);
//   const { projectSettings, set } = getProjectSettings();

//   for (const styleDef of STYLE_DEFINITIONS.concat(DEV_STYLE_DEFINITIONS)) {
//     if (isFunction(styleDef.condition) && !styleDef.condition(projectSettings))
//       continue;

//     editor.config.canvas.styles.push({
//       name: styleDef.name,
//       href: styleDef.localUrl,
//       rel: "stylesheet",
//     });
//   }

//   const appendToHeader = ({ type = "", attributes = {}, condition = true }) => {
//     if (!type) return;
//     const isExist = editor.config.canvas[type].findIndex(
//       (lib) => lib && typeof lib != "string" && lib?.name == attributes.name,
//     );
//     if (isExist == -1 && condition) {
//       editor.config.canvas[type].push(attributes);
//     } else if (isExist != -1 && !condition) {
//       editor.config.canvas[type].splice(isExist, 1);
//     }
//   };

//   editor.off("canvas:frame:load:body", loadFooterScriptsCallback);

//   loadHeadScriptsCallback = (ev) => {
//     console.log("from head event", ev);

//     const jsHeaderLibs = projectData.jsHeaderLibs;
//     const cssLibs = projectData.cssLibs;

//     const getJsLib = (lib) => {
//       const newObj = {
//         src: lib.isCDN ? lib.fileUrl : lib.path,
//         name: lib.name,
//         async: lib.async,
//         defer: lib.defer,
//       };
//       !lib.defer && delete newObj.defer;
//       !lib.async && delete newObj.async;
//       return newObj;
//     };

//     const getCssLib = (lib) => {
//       const url = lib.isCDN ? lib.fileUrl : lib.path;
//       return { url, libData: lib };
//     };

//     jsHeaderLibs.forEach((lib) => {
//       const libData = getJsLib(lib);
//       appendToHeader({ type: "scripts", attributes: libData });
//     });

//     cssLibs.map((lib) => {
//       if (typeof lib == "string") return lib;
//       const libData = getCssLib(lib);
//       appendToHeader({
//         type: "styles",
//         attributes: { href: libData.url, name: libData.libData.name },
//       });
//     });

//     appendToHeader({
//       type: "styles",
//       attributes: { href: `/global/global.css`, name: "global-css" },
//     });

//     appendToHeader({
//       type: "styles",
//       attributes: {
//         href: `/css/infinitely-themes.css`,
//         name: "infinitely-themes-css",
//       },
//       condition: isPlainObject(projectData?.themes),
//     });

//     const projectSetting = getProjectSettings().projectSettings;

//     appendToHeader({
//       type: "scripts",
//       attributes: { src: `/scripts/tailwindcss.v4.js`, name: "tailwindcss.js" },
//       condition: projectSetting.enable_tailwind,
//     });

//     appendToHeader({
//       type: "styles",
//       attributes: {
//         href: `/styles/global-rules.css`,
//         name: "global-rules.css",
//         rel: "stylesheet",
//       },
//       condition: !projectSetting.enable_tailwind,
//     });

//     appendToHeader({
//       type: "styles",
//       attributes: {
//         href: `${getPageURLException(currentPageName)}/css/fonts.css`,
//         rel: "stylesheet",
//         name: "fonts-installed",
//       },
//       condition: Object.values(projectData.fonts).length,
//     });

//     appendToHeader({
//       type: "styles",
//       attributes: {
//         href: `/styles/will-change.css`,
//         rel: "stylesheet",
//         name: "will-change",
//       },
//       condition: !projectSettings.disable_will_change_in_editor,
//     });
//   };

//   appendToHeader({
//     type: "styles",
//     attributes: {
//       href: "/styles/optimize-outlines.css",
//       rel: "stylesheet",
//       name: "optimize-outlines",
//     },
//     condition: projectSettings.optimize_outlines,
//   });

//   loadFooterScriptsCallback = async (ev) => {
//     console.log("evoooooooooooo - 1 : ", ev.window.document.body);
//     const body = ev.window.document.body;
//     const jsFooterLibs = projectData.jsFooterLibs;

//     const appendScript = async (
//       array = [],
//       index = 0,
//       callback = (script, lib) => {},
//     ) => {
//       if (index > array.length - 1) return true;
//       const script = ev.window.document.createElement("script");
//       const lib = array[index];

//       try {
//         callback(script, lib);
//         if (!script.src) return await appendScript(array, index + 1, callback);
//         if (!body) return false;

//         body.appendChild(script);

//         return await new Promise((res) => {
//           const loadCb = async () => {
//             script.removeEventListener("load", loadCb);
//             res(await appendScript(array, index + 1, callback));
//           };
//           script.addEventListener("load", loadCb);

//           const errCb = async (ev) => {
//             script.removeEventListener("error", errCb);
//             res(await appendScript(array, index + 1, callback));
//           };
//           script.addEventListener("error", errCb);
//         });
//       } catch (err) {
//         return await appendScript(array, index + 1, callback);
//       }
//     };

//     for (const scriptDefBefore of DEV_SCRIPT_DEFINITIONS_BEFORE) {
//       if (
//         isFunction(scriptDefBefore.condition) &&
//         !scriptDefBefore.condition(projectSettings)
//       )
//         continue;

//       await appendScript([scriptDefBefore.localUrl], 0, (script, lib) => {
//         script.src = lib;
//         if (isPlainObject(scriptDefBefore.attributes)) {
//           for (const attr in scriptDefBefore.attributes) {
//             script.setAttribute(attr, scriptDefBefore.attributes[attr]);
//           }
//         }
//         script.setAttribute("name", scriptDefBefore.name);
//       });
//     }

//     await appendScript(jsFooterLibs, 0, (script, lib) => {
//       if (lib.isCDN) {
//         script.src = lib.fileUrl;
//         script.setAttribute("name", lib.name);
//       } else {
//         script.src = lib.path;
//         script.setAttribute("name", lib.name);
//       }
//       lib?.async && script.setAttribute("async", "");
//       lib?.defer && script.setAttribute("defer", "");
//     });

//     await appendScript(["/global/global.js"], 0, (script, lib) => {
//       script.src = lib;
//     });

//     for (const scriptDef of SCRIPT_DEFINITIONS) {
//       if (
//         isFunction(scriptDef.condition) &&
//         !scriptDef.condition(projectSettings)
//       )
//         continue;
//       if (isBoolean(scriptDef.is_dev) && !scriptDef.is_dev) continue;

//       await appendScript([scriptDef.localUrl], 0, (script, lib) => {
//         script.src = lib;
//         if (isPlainObject(scriptDef.attributes)) {
//           for (const attr in scriptDef.attributes) {
//             script.setAttribute(attr, scriptDef.attributes[attr]);
//           }
//         }
//         script.setAttribute("name", scriptDef.name);
//       });
//     }

//     for (const scriptDef of DEV_SCRIPT_DEFINITIONS) {
//       if (
//         isFunction(scriptDef.condition) &&
//         !scriptDef.condition(projectSettings)
//       )
//         continue;

//       await appendScript([scriptDef.localUrl], 0, (script, lib) => {
//         script.src = lib;
//         if (isPlainObject(scriptDef.attributes)) {
//           for (const attr in scriptDef.attributes) {
//             script.setAttribute(attr, scriptDef.attributes[attr]);
//           }
//         }
//         script.setAttribute("name", scriptDef.name);
//       });
//     }

//     await appendScript(
//       [
//         `${currentPageName === "index" ? `./js/` : `../js/`}${currentPageName}.js`,
//       ],
//       0,
//       (script, lib) => {
//         script.src = lib;
//       },
//     );

//     editor.off("canvas:frame:load:body", loadFooterScriptsCallback);
//     loadFooterScriptsCallback = null;
//     loadHeadScriptsCallback = null;
//     loadMainScriptsCallback = null;
//   };

//   loadHeadScriptsCallback();
//   editor.on("canvas:frame:load:body", loadFooterScriptsCallback);
// };
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import {
  current_dynamic_template_id,
  current_page_id,
  current_project_id,
  current_symbol_id,
  current_symbol_rule,
  current_template_id,
  DEV_SCRIPT_DEFINITIONS,
  DEV_SCRIPT_DEFINITIONS_BEFORE,
  DEV_STYLE_DEFINITIONS,
  inf_symbol_Id_attribute,
  isExternalManagedScript,
  mainScriptsForEditor,
  SCRIPT_DEFINITIONS,
  STYLE_DEFINITIONS,
} from "@/constants/shared";
import {
  buildHeadFromEditorCanvasHeader,
  defineRoot,
  fixHTML,
  getPageURLException,
} from "@/helpers/bridge";
import { changePageName } from "@/helpers/customEvents";
import { db } from "@/helpers/db";
import { getActiveEditorProjectId } from "@/helpers/editorLeave";
import { isPageSwitchLoad, waitForStoreEnd } from "@/helpers/editorLoad";
import {
  callWorkerCommand,
  decodeAttributes,
  doActionAndPreventSaving,
  encodeAttributes,
  getComponentRules,
  getInfinitelySymbolInfo,
  getProjectData,
  getProjectId,
  getProjectSettings,
  initSymbolTimout,
  notifyLiveShareRefresh,
  reloadEditor,
  screenshotTimout,
  updatePrevirePage,
  workerCallbackMaker,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { opfs } from "@/helpers/initOpfs";
import { initDBAssetsSw } from "@/serviceWorkers/initDBAssets-sw";
import { updateThumbnailTimeout } from "@/plugins/updateProjectThumbnail";
import { minify } from "csso";
import { isBoolean, isFunction, isPlainObject } from "lodash";
import { toast } from "react-toastify";
import { fetcherWorker } from "@/helpers/defineWorkers";
import { editorStorageInstance } from "@/constants/InfinitelyInstances";
import {
  generateTailwindCSS,
  getTailwindClasses,
} from "tailwindcss-iso/browser";
import { decode } from "he";

let loadFooterScriptsCallback, loadHeadScriptsCallback, loadMainScriptsCallback;
let storeTimeout;
let pageBuilderTimeout;
let loadTimeout, appenderTimeout;
let currentPageName = localStorage.getItem(current_page_id);

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('@/helpers/types').Project} projectData
 */
const attrsCallback = (editor, projectData) => {
  const currentPageId = localStorage.getItem(current_page_id);
  const pageRecord = projectData?.pages?.[`${currentPageId}`];
  const bodyAttributes = pageRecord?.bodyAttributes || {};

  const applyAttributes = () => {
    const wrapper = editor.getWrapper();
    if (!wrapper) return;

    editor.wrapperWillUpdateClass = true;

    const currentAttrs =
      wrapper.getAttributes({ noClass: false, noStyle: false }) || {};

    const keysToRemove = Object.keys(currentAttrs).filter(
      (k) => !(k in bodyAttributes),
    );

    wrapper.removeAttributes(Object.keys(currentAttrs), { avoidStore: true });
    wrapper.setClass("");
    if (currentAttrs.length > 0) {
      // wrapper.removeAttributes(["class", "style"], { avoidStore: true ,  });
    }

    if (Object.keys(bodyAttributes).length > 0) {
    }
    wrapper.setAttributes(bodyAttributes, { avoidStore: true });

    editor.wrapperWillUpdateClass = false;
    editor.clearDirtyCount();
  };

  applyAttributes();
};

async function getAllSymbolsStyles() {
  const projectData = await getProjectData();
  const allSymbolsStyle = await (
    await Promise.all(
      Object.values(projectData.blocks)
        .filter((block) => block.pathes.style)
        .map(
          async (symbol) =>
            await (await opfs.getFile(defineRoot(symbol.pathes.style))).text(),
        ),
    )
  ).join("\n");

  return await callWorkerCommand(fetcherWorker, "minifyCss", {
    css: allSymbolsStyle,
  });
}

export const loadElements = async (
  editor,
  { justSendToWorker = false, onSend = (response = [], styles) => {} },
) => {
  !editor.loadTimes && (editor.loadTimes = 0);
  editor.loadTimes++;
  editor.trigger(InfinitelyEvents.storage.loadStart);

  const projectID = +localStorage.getItem(current_project_id);
  const projectData = await db.projects.get(projectID);
  const projectSettings = getProjectSettings().projectSettings;

  console.time("loading");
  let cssCode = "";

  const loadCurrentPage = async () => {
    if (!localStorage.getItem(current_page_id)) {
      localStorage.setItem(current_page_id, "index");
    }
    currentPageName = localStorage.getItem(current_page_id);
    const currentPageId = currentPageName;

    let cssStyles = "";
    try {
      cssStyles = await (
        await opfs.getFile(defineRoot(`css/${currentPageId}.css`))
      ).text();
    } catch (e) {
      console.warn("CSS file not found, using empty CSS");
    }

    let allSymbolsStyle = await getAllSymbolsStyles();

    cssCode = await callWorkerCommand(fetcherWorker, "minifyCss", {
      css: `${cssStyles} ${allSymbolsStyle}`,
      options: { restructure: false },
    });

    const getElements = async () => {
      const workerRes = await callWorkerCommand(
        infinitelyWorker,
        "parseHTMLAndRaplceSymbols",
        {
          pageName: currentPageId,
          projectId: +projectID,
        },
      );

      if (!workerRes || workerRes.done === false) {
        throw new Error(workerRes?.msg || "Failed to parse HTML from worker");
      }
      return workerRes.response || [];
    };

    editor.onReady(() => {
      const iframeEl = editor.Canvas.getFrameEl();
      const root = iframeEl.contentDocument.documentElement;
      const themes = projectData.themes;
      if (!themes) return;

      root.setAttribute("data-theme", themes.default_theme);
      root.setAttribute("data-mode", themes.default_mode);
    });

    editor.trigger(InfinitelyEvents.pages.select);
    editor.trigger(InfinitelyEvents.pages.update);
    editor.trigger(InfinitelyEvents.pages.all);
    window.dispatchEvent(changePageName({ pageName: currentPageId }));

    if (justSendToWorker) {
      const response = await getElements();
      await loadScripts(editor, projectData);
      onSend([renderCssStyles(editor, cssCode), ...response], cssCode);
      return;
    } else {
      return {
        components: [
          renderCssStyles(editor, cssCode),
          ...(await getElements()),
        ],
      };
    }
  };

  [current_symbol_rule, current_symbol_id, current_template_id].forEach(
    (item) => sessionStorage.removeItem(item),
  );

  return await loadCurrentPage();
};
/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
export const IDB = (editor) => {
  console.log("IDB.js Fired");

  const projectID = getProjectId();
  let tId;
  editor.infDirty = 0;

  // Remember the project/page this editor belongs to: when the user leaves,
  // the deferred save has to write into THIS project and not into the
  // project that is opened next.
  editor.infProjectId = projectID;
  editor.infPageName = currentPageName;

  const clearTimeouts = () => {
    infinitelyWorker.postMessage({ command: "clearTimeouts" });
    initSymbolTimout && clearTimeout(initSymbolTimout);
    loadTimeout && clearTimeout(loadTimeout);
    storeTimeout && clearTimeout(storeTimeout);
    screenshotTimout && clearTimeout(screenshotTimout);
    updateThumbnailTimeout && clearTimeout(updateThumbnailTimeout);
  };

  if (!projectID) {
    console.error(`Error : No project id founded in local storage`);
    return;
  }

  editor.on("update", () => {
    if (editor.infLoading) editor.clearDirtyCount();
  });

  editor.Storage.add("infinitely", {
    async load(options = {}) {
      console.log("loading options : ", options);

      editor.trigger(InfinitelyEvents.storage.clearSaveTimeout);

      if (editor.infStore) {
        toast.warn(<ToastMsgInfo msg={`Waiting for save to complete...`} />, {
          toastId: "infinitely-waiting-for-save",
        });
        const waited = await waitForStoreEnd(editor);
        if (waited.timedOut) {
          toast.warn(
            <ToastMsgInfo
              msg={`Save did not finish in time; continuing to load...`}
            />,
            { toastId: "infinitely-save-timeout" },
          );
        }
      }

      if (editor.infLoading) {
        return toast.warn(
          <ToastMsgInfo msg={`Please wait while the editor is loading...`} />,
          { toastId: "infinitely-editor-loading" },
        );
      }

      loadTimeout && clearTimeout(loadTimeout);
      loadTimeout &&
        window.cancelIdleCallback &&
        cancelIdleCallback(loadTimeout);

      const pageSwitch = isPageSwitchLoad(options);

      editor.infLoading = true;
      editor.trigger(InfinitelyEvents.storage.loadStart);
      editorStorageInstance.emit(InfinitelyEvents.storage.loadStart);

      try {
        // PagesSelector/select:page already asked about unsaved work. Asking
        // again here produced a second dialog and a deadlock when OK was
        // clicked, because the forced store can be skipped without storeEnd.
        if (pageSwitch) {
          editor.clearDirtyCount();
        } else if (editor.getDirtyCount() > 0) {
          const cnfrm = confirm(
            `There are unsaved changes. Do you want to save them before reloading?`,
          );
          if (cnfrm) {
            try {
              editor.infForceStore = true;
              await editor.store();

              const waited = await waitForStoreEnd(editor);
              if (waited.timedOut) {
                toast.warn(
                  <ToastMsgInfo
                    msg={`Save did not finish in time; continuing to load...`}
                  />,
                  { toastId: "infinitely-save-timeout" },
                );
              }
            } finally {
              editor.infForceStore = false;
            }

            editor.StorageManager.setStepsBeforeSave(0);
            editor.clearDirtyCount();
          }
        }

        const projectID = getProjectId();
        const projectData = await getProjectData();
        if (!projectData) throw new Error("Project data not found");

        const { projectSettings } = getProjectSettings();
        const currentPageId = localStorage.getItem(current_page_id) || "index";
        // FIX: store() saves to this module-level name. When pages are switched with editor.load()
        // (PagesSelector), it kept pointing at the page that was open at startup, so saving after
        // switching to "playground" overwrote "index" with the playground content.
        // It is updated here, AFTER the "save before reloading?" step above, so that save still
        // goes to the page that was open.
        currentPageName = currentPageId;
        editor.infPageName = currentPageId;

        const workerRes = await callWorkerCommand(
          infinitelyWorker,
          "parseHTMLAndRaplceSymbols",
          {
            pageName: currentPageId,
            projectId: +projectID,
          },
        );

        if (!workerRes || workerRes.done === false) {
          throw new Error(workerRes?.msg || "Failed to parse HTML from worker");
        }

        const elements = workerRes.response || [];

        let cssStyles = "";
        try {
          cssStyles = await (
            await opfs.getFile(defineRoot(`css/${currentPageId}.css`))
          ).text();
        } catch (e) {
          console.warn("CSS file not found, using empty CSS");
        }

        let allSymbolsStyle = await getAllSymbolsStyles();
        const cssCode = await callWorkerCommand(fetcherWorker, "minifyCss", {
          css: `${cssStyles} ${allSymbolsStyle}`,
          options: { restructure: true },
        });

        // editor.Storage.setAutosave(false);
        editor.UndoManager.stop();

        // editor.Components.clear();
        // editor.DomComponents.clear();
        editor.Css.clear();
        // editor.CssComposer.clear();
        editor.setStyle("");
        // editor.setComponents("");
        console.log(
          "symbol styles : ",
          allSymbolsStyle,
          "css styles : ",
          cssStyles,
          "css code : ",
          cssCode,
        );
        editor.select(undefined);
        editor.clearDirtyCount();

        editor.setComponents([...elements, renderCssStyles(editor, cssCode)]);

        await loadScripts(editor, projectData);

        // editor.onReady(() => {
        // });

        [current_symbol_rule, current_symbol_id, current_template_id].forEach(
          (item) => sessionStorage.removeItem(item),
        );
        editor.trigger(InfinitelyEvents.pages.select);
        editor.trigger(InfinitelyEvents.pages.update);
        editor.trigger(InfinitelyEvents.pages.all);
        window.dispatchEvent(changePageName({ pageName: currentPageId }));

        editor.render();

        // await new Promise((resolve) => {

        const updatePreviewIframe = async () => {
          const iframeEl = editor.Canvas.getFrameEl();
          const root = iframeEl.contentDocument.documentElement;
          const themes = projectData.themes;
          if (themes) {
            themes?.default_theme &&
              root.setAttribute("data-theme", themes?.default_theme);
            themes?.default_mode &&
              root.setAttribute("data-mode", themes?.default_mode);
          }

          attrsCallback(editor, projectData);

          updatePrevirePage({
            pageName: currentPageId,
            projectId: projectID,
            projectSetting: projectSettings,
            data: {},
            editorData: {},
          });

          iframeEl.contentDocument.title =
            projectData.pages[currentPageId]?.helmet.title ||
            `${currentPageId} - Page`;

          const { customMetaTags } = projectData.pages[currentPageId]?.helmet;

          const headMeta =
            customMetaTags instanceof Blob
              ? await customMetaTags.text()
              : typeof customMetaTags === "string"
                ? customMetaTags
                : "";

          console.log(`custom meta is:`, headMeta);

          iframeEl.contentDocument.head.insertAdjacentHTML(
            "beforeend",
            headMeta,
          );

          editor.clearDirtyCount();
          editor.UndoManager.clear();
          editor.UndoManager.start();

          console.log(
            "style after load : ",
            currentPageId,
            editor.getCss({ avoidProtected: true, keepUnusedStyles: true }),
          );
          // resolve(true);
          editor.off("canvas:frame:load:body", updatePreviewIframe);
        };
        editor.on("canvas:frame:load:body", updatePreviewIframe);
        // });

        editor.UndoManager.start();
        editor.Storage.setAutosave(projectSettings.enable_auto_save);
      } catch (err) {
        console.error("Load failed:", err);
        toast.error(
          <ToastMsgInfo
            msg={`Failed to load page: ${err.message || "Unknown error"}`}
          />,
        );
      } finally {
        editor.infLoading = false;
        editor.infForceStore = false;
        editorStorageInstance.emit(InfinitelyEvents.storage.loadEnd);
        editor.trigger(InfinitelyEvents.storage.loadEnd);
        editor.clearDirtyCount();
      }
    },

    async store(storeProps = {}, options = {}) {
      if (editor.wrapperWillUpdateClass) {
        editor.wrapperWillUpdateClass = false;
        return;
      }
      if (storeTimeout) clearTimeout(storeTimeout);
      if (pageBuilderTimeout) clearTimeout(pageBuilderTimeout);
      if (editor.getDirtyCount() < 0) return;

      if (editor.infLoading && !editor.infForceStore) return;

      if (editor.infLoadComponents) {
        editor.needToStore = true;
        return;
      }

      editor.infStore = true;

      storeTimeout = setTimeout(
        async () => {
          // The user is leaving the project: serializing the canvas here
          // would block the navigation. The deferred leave save (scheduled
          // after the next route was painted) performs this work instead.
          if (editor.leaving && !editor.infLeaveStoreActive) {
            editor.infStore = false;
            editor.needToStore = true;
            return;
          }

          editor.infStoreRunning = true;

          const projectSettings = getProjectSettings().projectSettings;
          editor.trigger(InfinitelyEvents.storage.storeStart);

          let saveTimeoutId;

          try {
            tId && toast.done(tId);
            if (!projectSettings.enable_auto_save) {
              tId = toast.loading(<ToastMsgInfo msg={"Saving..."} />);
            }

            // While leaving, the ids captured before the navigation are used:
            // localStorage may already point to another project (or to
            // nothing at all) and the save must stay inside its own project.
            const projectID =
              editor.infLeaveSave && editor.infLeaveProjectId
                ? editor.infLeaveProjectId
                : +localStorage.getItem(current_project_id);
            const currentPageId =
              editor.infLeaveSave && editor.infLeavePageName
                ? editor.infLeavePageName
                : currentPageName;
            const currentSymbolId = sessionStorage.getItem(current_symbol_id);
            const projectData = await db.projects.get(projectID);
            const files = {};
            let tailwindcssStyle;

            console.log(`Saving page: ${currentPageId}...`);

            const beforeunload = (e) => {
              e.preventDefault();
              e.returnValue = "";
            };

            if (projectSettings.enable_auto_save) {
              window.addEventListener("beforeunload", beforeunload);
            }

            const handleGlobalSymbol = async () => {
              if (!currentSymbolId) return false;
              const symbolEl = editor
                .getWrapper()
                .find(`[${inf_symbol_Id_attribute}="${currentSymbolId}"]`)[0];
              const symbolInf = getInfinitelySymbolInfo(editor.getSelected());
              const symbol = symbolInf?.symbol || symbolEl;
              const currentSymbol = projectData?.symbols?.[currentSymbolId];
              if (!symbol || !currentSymbol) return false;

              const content = symbol.toHTML({
                withProps: true,
                keepInlineStyle: true,
              });
              const style = getComponentRules({
                editor,
                cmp: symbol,
                nested: true,
              }).stringRules;

              files[currentSymbol.pathes.content] = content;
              files[currentSymbol.pathes.style] = style;
              return true;
            };

            await handleGlobalSymbol();

            let cssCode = editor.getCss({
              avoidProtected: true,
              keepUnusedStyles: true,
            });

            if (projectSettings?.enable_tailwind) {
              // const content = decode(editor.getWrapper().getEl().outerHTML);
              const content =
                editor.Canvas.getDocument().documentElement.outerHTML;

              try {
                // console.log("[Tailwind] Starting generation...");
                // console.log("[Tailwind] Content length:", content.length);

                // const classes = await getTailwindClasses({ content });

                // console.log("[Tailwind] Scanner successful:", classes);

                // tailwindcssStyle = await generateTailwindCSS({ content });
                tailwindcssStyle = await callWorkerCommand(
                  infinitelyWorker,
                  "generateTailwindCSSFromWorker",
                  {
                    html: content,
                    css: cssCode,
                  },
                );

                console.log("[Tailwind] CSS generated successfully");
              } catch (error) {
                console.error("[Tailwind] Generation failed:", error);
                console.error(
                  "[Tailwind] Content sample:",
                  content.slice(0, 500),
                );
                throw error;
              }
            }

            const bodyAttributes = encodeAttributes(
              editor
                .getWrapper()
                .getAttributes({ noClass: false, noStyle: false }),
            );

            console.log("bodyAttributes : ", bodyAttributes);

            const data = {
              pages: {
                ...projectData.pages,
                [currentPageId]: {
                  ...projectData.pages[currentPageId],
                  bodyAttributes,

                  symbols: (
                    editor.getWrapper().find(`[${inf_symbol_Id_attribute}]`) ||
                    []
                  ).map((cmp) => cmp.getAttributes()[inf_symbol_Id_attribute]),
                },
              },
            };

            editor.Parser.config.optionsHtml.allowScripts = false;
            const innerHTML = editor.getWrapper().getInnerHTML({
              keepInlineStyle: true,
              withProps: true,
              altQuoteAttr: false,
            });

            files[`editor/pages/${currentPageId}.html`] = innerHTML;
            // .getEl().innerHTML;
            files[`css/${currentPageId}.css`] = cssCode;
            editor.Parser.config.optionsHtml.allowScripts = true;

            console.log("css store code : ", cssCode);

            const propsData = {
              data,
              files,
              projectSetting: projectSettings,
              tailwindcssStyle,
              projectId: projectID,
              pageName: currentPageId,
              pageUrl: `pages/${currentPageId}.html`,
              updatePreviewPages: true,
              editorData: { canvasCss: editor.config.canvasCss },
            };

            console.log("store props before add:", storeProps, options);

            const props = {
              ...propsData,
              // ...(isFunction(storeProps)
              //   ? storeProps(propsData)
              //   : storeProps || {}),
              ...options,
            };

            let afterSave;
            if (isFunction(props.afterSave)) {
              afterSave = props.afterSave;
              props.afterSave = null;
            }


            // Last guard before the write: a deferred save must never write
            // into the project that is opened next.
            if (
              editor.infLeaveSave &&
              editor.infLeaveProjectId &&
              getActiveEditorProjectId() &&
              getActiveEditorProjectId() !== editor.infLeaveProjectId
            ) {
              throw new Error(
                `Save skipped: project ${editor.infLeaveProjectId} is not the active project (${getActiveEditorProjectId()})`,
              );
            }
            console.log("store props after add:", storeProps, options);

            // console.log("store res before:", res);

            const onWorkerMessage = (ev) => {
              const { command, props: resProps } = ev.data;
              const isMatch = resProps?.projectId === projectID;

              if (
                isMatch &&
                (command === "updateDB" ||
                  command === "storeGrapesjsDataIfSymbols")
              ) {
                clearTimeout(saveTimeoutId);
                infinitelyWorker.removeEventListener(
                  "message",
                  onWorkerMessage,
                );

                editor.trigger("block:add");
                editor.trigger("block:update");
                editor.infDirty = 0;
                editor.clearDirtyCount();

                // Confirmed save: refresh the same public URL in place when a
                // live share is active. No-op when none is running.
                notifyLiveShareRefresh(projectID);

                isFunction(afterSave) && afterSave();
                editor.trigger(InfinitelyEvents.storage.storeEnd);

                // infinitelyWorker.reInit((worker) => {
                //   worker.postMessage({
                //     command: "initOPFS",
                //     props: { id: opfs.id },
                //   });
                // });

                if (projectSettings.enable_auto_save) {
                  window.removeEventListener("beforeunload", beforeunload);
                }
                if (!projectSettings.enable_auto_save) {
                  toast.done(tId);
                  toast.success(
                    <ToastMsgInfo msg={`Project saved successfully👍`} />,
                  );
                }

                editor.Storage.setAutosave(projectSettings.enable_auto_save);
                editor.infStore = false;
                editor.infStoreRunning = false;
              }
            };

            const res = await callWorkerCommand(infinitelyWorker, "updateDB", {
              ...props,
            });

            console.log("store res:", res);

            if (res?.done) {
              onWorkerMessage({
                data: { command: "updateDB", props: res },
              });
            } else {
              editor.infStore = false;
              editor.infStoreRunning = false;
              editor.Storage.setAutosave(projectSettings.enable_auto_save);
              if (projectSettings.enable_auto_save) {
                window.removeEventListener("beforeunload", beforeunload);
              }
              toast.error(<ToastMsgInfo msg={`Failed to save project 🙁`} />, {
                progressClassName: "bg-[crimson]",
              });
            }

            // infinitelyWorker.addEventListener("message", onWorkerMessage);

            // saveTimeoutId = setTimeout(() => {
            //   infinitelyWorker.removeEventListener(
            //     "message",
            //     onWorkerMessage,
            //   );
            //   editor.infStore = false;
            //   editor.Storage.setAutosave(projectSettings.enable_auto_save);
            //   if (projectSettings.enable_auto_save) {
            //     window.removeEventListener("beforeunload", beforeunload);
            //   }
            //   toast.error(
            //     <ToastMsgInfo
            //       msg={`Save timeout or failed to save project 🙁`}
            //     />,
            //   );
            // }, 60000);

            // infinitelyWorker.postMessage({ command: "updateDB", props });
          } catch (err) {
            console.error("Storage failed:", err);
            editor.infStore = false;
            editor.infStoreRunning = false;
            if (!projectSettings.enable_auto_save) {
              tId && toast.dismiss(tId);
              toast.error(<ToastMsgInfo msg={`Failed to save project 🙁`} />, {
                progressClassName: "bg-[crimson]",
              });
            }
            throw err;
          }
        },
        // The deferred leave save must not wait for the autosave debounce.
        editor.infLeaveStoreActive
          ? 0
          : getProjectSettings().projectSettings?.enable_auto_save
            ? 700
            : 0,
      );
      return storeTimeout;
    },
  });

  editor.on(InfinitelyEvents.storage.clearSaveTimeout, () => {
    clearTimeout(storeTimeout);
    editor.infStore = false;
  });

  editor.on(InfinitelyEvents.storage.clearLoadTimeout, () =>
    clearTimeout(loadTimeout),
  );
};

export const renderCssStyles = (editor, cssCode) => {
  const styleCmp = editor.getWrapper()?.find?.(`[infinitely-style]`)?.[0];
  styleCmp?.[0] && styleCmp.remove();
  return `<style infinitely-style>${cssCode}</style>`;
};

export const loadScripts = async (editor, projectData) => {
  const currentPageName = localStorage.getItem(current_page_id);
  const { projectSettings, set } = getProjectSettings();

  for (const styleDef of STYLE_DEFINITIONS.concat(DEV_STYLE_DEFINITIONS)) {
    if (isFunction(styleDef.condition) && !styleDef.condition(projectSettings))
      continue;

    editor.config.canvas.styles.push({
      name: styleDef.name,
      href: styleDef.localUrl,
      rel: "stylesheet",
    });
  }

  const appendToHeader = ({ type = "", attributes = {}, condition = true }) => {
    if (!type) return;
    const isExist = editor.config.canvas[type].findIndex(
      (lib) => lib && typeof lib != "string" && lib?.name == attributes.name,
    );
    if (isExist == -1 && condition) {
      editor.config.canvas[type].push(attributes);
    } else if (isExist != -1 && !condition) {
      editor.config.canvas[type].splice(isExist, 1);
    }
  };

  editor.off("canvas:frame:load:body", loadFooterScriptsCallback);

  loadHeadScriptsCallback = (ev) => {
    console.log("from head event", ev);

    const jsHeaderLibs = (projectData.jsHeaderLibs || []).filter(
      (script) => !isExternalManagedScript(script),
    );
    const cssLibs = projectData.cssLibs;

    const getJsLib = (lib) => {
      const newObj = {
        src: lib.isCDN ? lib.fileUrl : lib.path,
        name: lib.name,
        async: lib.async,
        defer: lib.defer,
      };
      !lib.defer && delete newObj.defer;
      !lib.async && delete newObj.async;
      return newObj;
    };

    const getCssLib = (lib) => {
      const url = lib.isCDN ? lib.fileUrl : lib.path;
      return { url, libData: lib };
    };

    jsHeaderLibs.forEach((lib) => {
      const libData = getJsLib(lib);
      appendToHeader({ type: "scripts", attributes: libData });
    });

    cssLibs.map((lib) => {
      if (typeof lib == "string") return lib;
      const libData = getCssLib(lib);
      appendToHeader({
        type: "styles",
        attributes: { href: libData.url, name: libData.libData.name },
      });
    });

    appendToHeader({
      type: "styles",
      attributes: { href: `/global/global.css`, name: "global-css" },
    });

    appendToHeader({
      type: "styles",
      attributes: {
        href: `/css/infinitely-themes.css`,
        name: "infinitely-themes-css",
      },
      condition: isPlainObject(projectData?.themes),
    });

    const projectSetting = getProjectSettings().projectSettings;

    appendToHeader({
      type: "scripts",
      attributes: { src: `/scripts/tailwindcss.v4.js`, name: "tailwindcss.js" },
      condition: projectSetting.enable_tailwind,
    });

    appendToHeader({
      type: "styles",
      attributes: {
        href: `/styles/global-rules.css`,
        name: "global-rules.css",
        rel: "stylesheet",
      },
      condition: !projectSetting.enable_tailwind,
    });

    appendToHeader({
      type: "styles",
      attributes: {
        href: `${getPageURLException(currentPageName)}/css/fonts.css`,
        rel: "stylesheet",
        name: "fonts-installed",
      },
      condition: Object.values(projectData.fonts).length,
    });

    appendToHeader({
      type: "styles",
      attributes: {
        href: `/styles/will-change.css`,
        rel: "stylesheet",
        name: "will-change",
      },
      condition: !projectSettings.disable_will_change_in_editor,
    });
  };

  appendToHeader({
    type: "styles",
    attributes: {
      href: "/styles/optimize-outlines.css",
      rel: "stylesheet",
      name: "optimize-outlines",
    },
    condition: projectSettings.optimize_outlines,
  });

  loadFooterScriptsCallback = async (ev) => {
    console.log("evoooooooooooo - 1 : ", ev.window.document.body);
    const body = ev.window.document.body;
    const jsFooterLibs = (projectData.jsFooterLibs || []).filter(
      (script) => !isExternalManagedScript(script),
    );

    const appendScript = async (
      array = [],
      index = 0,
      callback = (script, lib) => {},
    ) => {
      if (index > array.length - 1) return true;
      const script = ev.window.document.createElement("script");
      const lib = array[index];

      try {
        callback(script, lib);
        if (!script.src) return await appendScript(array, index + 1, callback);
        if (!body) return false;

        body.appendChild(script);

        return await new Promise((res) => {
          const loadCb = async () => {
            script.removeEventListener("load", loadCb);
            res(await appendScript(array, index + 1, callback));
          };
          script.addEventListener("load", loadCb);

          const errCb = async (ev) => {
            script.removeEventListener("error", errCb);
            res(await appendScript(array, index + 1, callback));
          };
          script.addEventListener("error", errCb);
        });
      } catch (err) {
        return await appendScript(array, index + 1, callback);
      }
    };

    for (const scriptDefBefore of DEV_SCRIPT_DEFINITIONS_BEFORE) {
      if (
        isFunction(scriptDefBefore.condition) &&
        !scriptDefBefore.condition(projectSettings)
      )
        continue;

      await appendScript([scriptDefBefore.localUrl], 0, (script, lib) => {
        script.src = lib;
        if (isPlainObject(scriptDefBefore.attributes)) {
          for (const attr in scriptDefBefore.attributes) {
            script.setAttribute(attr, scriptDefBefore.attributes[attr]);
          }
        }
        script.setAttribute("name", scriptDefBefore.name);
      });
    }

    await appendScript(jsFooterLibs, 0, (script, lib) => {
      if (lib.isCDN) {
        script.src = lib.fileUrl;
        script.setAttribute("name", lib.name);
      } else {
        script.src = lib.path;
        script.setAttribute("name", lib.name);
      }
      lib?.async && script.setAttribute("async", "");
      lib?.defer && script.setAttribute("defer", "");
    });

    await appendScript(["/global/global.js"], 0, (script, lib) => {
      script.src = lib;
    });

    for (const scriptDef of SCRIPT_DEFINITIONS) {
      if (
        isFunction(scriptDef.condition) &&
        !scriptDef.condition(projectSettings)
      )
        continue;
      if (isBoolean(scriptDef.is_dev) && !scriptDef.is_dev) continue;

      await appendScript([scriptDef.localUrl], 0, (script, lib) => {
        script.src = lib;
        if (isPlainObject(scriptDef.attributes)) {
          for (const attr in scriptDef.attributes) {
            script.setAttribute(attr, scriptDef.attributes[attr]);
          }
        }
        script.setAttribute("name", scriptDef.name);
      });
    }

    for (const scriptDef of DEV_SCRIPT_DEFINITIONS) {
      if (
        isFunction(scriptDef.condition) &&
        !scriptDef.condition(projectSettings)
      )
        continue;

      await appendScript([scriptDef.localUrl], 0, (script, lib) => {
        script.src = lib;
        if (isPlainObject(scriptDef.attributes)) {
          for (const attr in scriptDef.attributes) {
            script.setAttribute(attr, scriptDef.attributes[attr]);
          }
        }
        script.setAttribute("name", scriptDef.name);
      });
    }

    await appendScript(
      [
        `${currentPageName === "index" ? `./js/` : `../js/`}${currentPageName}.js`,
      ],
      0,
      (script, lib) => {
        script.src = lib;
      },
    );

    editor.off("canvas:frame:load:body", loadFooterScriptsCallback);
    loadFooterScriptsCallback = null;
    loadHeadScriptsCallback = null;
    loadMainScriptsCallback = null;
  };

  loadHeadScriptsCallback();
  editor.on("canvas:frame:load:body", loadFooterScriptsCallback);
};
