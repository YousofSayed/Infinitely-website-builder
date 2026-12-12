import {
  wp_get,
  wp_get_header_footer,
  wp_get_posts,
  wp_get_single,
  wp_inf_render_components,
  wp_inf_render_template,
  wp_update_option,
  wp_update_single,
} from "@/Apps/wordpress/functions";
import { wp_get_post_id } from "@/Apps/wordpress/functions_ui";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { editorStorageInstance } from "@/constants/InfinitelyInstances";
import {
  current_page_id,
  current_project_id,
  current_symbol_id,
  DEV_SCRIPT_DEFINITIONS,
  DEV_SCRIPT_DEFINITIONS_BEFORE,
  DEV_STYLE_DEFINITIONS,
  inf_symbol_Id_attribute,
  mainScriptsForEditor,
  SCRIPT_DEFINITIONS,
  wp_page_config,
  wp_rest_base_edite,
  wp_token_vars,
} from "@/constants/shared";
import {
  cleanUrl,
  defineRoot,
  fileNameToMediaSlug,
  html,
  mediaSlugToFileName,
  objToAttributes,
  rewriteFontUrlsInCss,
} from "@/helpers/bridge";
import {
  CANVAS_ASSET_KEY_ATTRIBUTE,
  collectAssetKeys,
  existingCanvasScriptKeys,
  existingCanvasStyleKeys,
  getCanvasAssetKey,
  inlineScriptKey,
  inlineStyleKey,
  isExecutableScriptType,
} from "@/helpers/canvasAssets";
import { wp_preview_bc } from "@/helpers/channels";
import { navigateFromAnyWhere } from "@/helpers/customEvents";
import { db } from "@/helpers/db";
import { getActiveEditorProjectId } from "@/helpers/editorLeave";
import { isPageSwitchLoad, waitForStoreEnd } from "@/helpers/editorLoad";
import {
  getShortcodeScriptKeys,
  resetShortcodePreflight,
  waitForShortcodePreflight,
  waitForShortcodePreflightStart,
  waitForShortcodeScripts,
} from "@/helpers/shortcodePreflight";
import { createRecoverySnapshot } from "@/helpers/recovery";
import {
  fetcherWorker,
  offlineInstallerWorker,
  pageBuilderWorker,
} from "@/helpers/defineWorkers";
import {
  callWorkerCommand,
  cssToDataURL,
  decodeAttributes,
  encodeAttributes,
  getComponentRules,
  getInfinitelySymbolInfo,
  getProjectData,
  getProjectId,
  getProjectSettings,
  getWpEditeMode,
  getWpPageConfig,
  gjsComponentsToJSON,
  initSymbolTimout,
  isTemplate,
  screenshotTimout,
  workerCallbackMaker,
  wpWorkerCallbackMaker,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { updateThumbnailTimeout } from "@/plugins/updateProjectThumbnail";
import { queryClient } from "@/utils/queryClient";
import { minify } from "csso";
import {
  cloneDeep,
  isArray,
  isBoolean,
  isFunction,
  isPlainObject,
  uniqueId,
} from "lodash";
import { toast } from "react-toastify";
import {
  generateTailwindCSS,
  getTailwindClasses,
} from "tailwindcss-iso/browser";

let loadFooterScriptsCallback, loadHeadScriptsCallback, loadMainScriptsCallback;
let storeTimeout;
let pageBuilderTimeout;
let loadTimeout, appenderTimeout;
let currentPageName = localStorage.getItem(current_page_id);

function addCacheBusterToAllAssets(doc = document) {
  const cacheBuster = Date.now();

  doc.querySelectorAll("script[src]").forEach((el) => {
    if (!el.src.includes("ver=")) {
      el.src = `${el.src}${el.src.includes("?") ? "&" : "?"}ver=${cacheBuster}`;
    }
  });

  doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((el) => {
    if (!el.href.includes("ver=")) {
      el.href = `${el.href}${el.href.includes("?") ? "&" : "?"}ver=${cacheBuster}`;
    }
  });
}

async function isInternetConnected() {
  try {
    const response = await fetch("https://www.gstatic.com/generate_204", {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    return response.status === 204;
  } catch {
    return false;
  }
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
export const wp_remote_storage = (editor) => {
  console.log("wp_remote_storage.js Fired");

  const projectID = getProjectId();
  let tId;

  editor.infDirty = 0;

  // Remember the project/page this editor belongs to: when the user leaves,
  // the deferred save has to write into THIS project and not into the
  // project that is opened next.
  editor.infProjectId = projectID;
  editor.infPageName = currentPageName;

  /*
   * Keep references to assets injected by this storage instance.
   * This lets us remove only our own assets on the next load,
   * without touching the assets originally configured in GrapesJS.
   */
  const injectedCanvasStyles = new Set();
  const injectedCanvasScripts = new Set();

  /*
   * Keys prevent duplicate assets from being added during one load.
   */
  let canvasStyleKeys = new Set();
  let canvasScriptKeys = new Set();

  /*
   * Remove only the styles/scripts previously injected by this file.
   * splice() preserves the original GrapesJS array references.
   */
  const removePreviousCanvasAssets = () => {
    const styles = editor.config.canvas.styles;
    const scripts = editor.config.canvas.scripts;

    if (Array.isArray(styles) && injectedCanvasStyles.size) {
      for (let i = styles.length - 1; i >= 0; i--) {
        if (injectedCanvasStyles.has(styles[i])) {
          styles.splice(i, 1);
        }
      }
    }

    if (Array.isArray(scripts) && injectedCanvasScripts.size) {
      for (let i = scripts.length - 1; i >= 0; i--) {
        if (injectedCanvasScripts.has(scripts[i])) {
          scripts.splice(i, 1);
        }
      }
    }

    injectedCanvasStyles.clear();
    injectedCanvasScripts.clear();

    canvasStyleKeys = new Set();
    canvasScriptKeys = new Set();

    /*
     * Register the assets that were already configured by GrapesJS.
     * They are preserved and will not be added a second time.
     */
    for (const style of styles || []) {
      const key = getCanvasAssetKey("styles", style);
      if (key) canvasStyleKeys.add(key);
    }

    for (const script of scripts || []) {
      const key = getCanvasAssetKey("scripts", script);
      if (key) canvasScriptKeys.add(key);
    }
  };

  /*
   * Add a canvas stylesheet only once.
   * The optional customKey is used for inline assets because each
   * generated Blob URL is different even when its CSS is identical.
   */
  const addCanvasStyle = (style, customKey = "") => {
    if (!Array.isArray(editor.config.canvas.styles)) {
      editor.config.canvas.styles = [];
    }

    const key = customKey || getCanvasAssetKey("styles", style);

    if (key && canvasStyleKeys.has(key)) {
      return false;
    }

    if (key) canvasStyleKeys.add(key);

    editor.config.canvas.styles.push(style);
    injectedCanvasStyles.add(style);

    return true;
  };

  /*
   * Add a canvas script only once.
   * The optional customKey handles inline scripts.
   */
  const addCanvasScript = (script, customKey = "") => {
    if (!Array.isArray(editor.config.canvas.scripts)) {
      editor.config.canvas.scripts = [];
    }

    const key = customKey || getCanvasAssetKey("scripts", script);

    if (key && canvasScriptKeys.has(key)) {
      return false;
    }

    if (key) canvasScriptKeys.add(key);

    editor.config.canvas.scripts.push(script);
    injectedCanvasScripts.add(script);

    return true;
  };

  const clearTimeouts = () => {
    infinitelyWorker.postMessage({ command: "clearTimeouts" });
    initSymbolTimout && clearTimeout(initSymbolTimout);
    loadTimeout && clearTimeout(loadTimeout);
    storeTimeout && clearTimeout(storeTimeout);
    screenshotTimout && clearTimeout(screenshotTimout);
    updateThumbnailTimeout && clearTimeout(updateThumbnailTimeout);
  };

  editor.on("component:drag", clearTimeouts);

  if (!projectID) return;

  editor.on("update", () => {
    if (editor.infLoading) editor.clearDirtyCount();
  });

  editor.Storage.add("wp_remote_storage", {
    async load(options = {}) {
      if (!navigator.onLine) {
        toast.error(<ToastMsgInfo msg={`You are offline`} />, {
          autoClose: false,
        });
        // `showLoader` starts true; without this the editor would be stuck
        // behind the loader with no explanation.
        editorStorageInstance.emit(
          InfinitelyEvents.storage.loadFail,
          "You are offline",
        );
        editor.trigger(InfinitelyEvents.storage.loadFail, "You are offline");
        return;
      }
      // Cancel pending autosaves from TraitsAside.
      editor.trigger(InfinitelyEvents.storage.clearSaveTimeout);

      // Wait for an active save to finish, but never keep the loader forever.
      if (editor.infStore) {
        toast.warn(<ToastMsgInfo msg={`Waiting for save to complete...`} />, {
          toastId: "infinitely-waiting-for-save",
        });

        const waited = await waitForStoreEnd(editor, { timeoutMs: 10000 });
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
      const pageSwitch = isPageSwitchLoad(options);
      editor.infLoading = true;

      editorStorageInstance.emit(InfinitelyEvents.storage.loadStart);
      editor.trigger(InfinitelyEvents.storage.loadStart);

      // Only a successful load may hide the loader. Otherwise the bottom
      // element bar appears over an empty canvas and the real error is lost.
      let loadSucceeded = false;
      let loadError = null;

      try {
        // PagesSelector/select:page already asked about unsaved work. Skip the
        // second save dialog here; its forced store could skip storeEnd and
        // leave the editor stuck behind the loader forever.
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

              const waited = await waitForStoreEnd(editor, { timeoutMs: 10000 });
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

        editor.select(null);
        editor.clearDirtyCount();
        clearTimeouts();

        /*
         * IMPORTANT:
         * Clean the previous canvas assets before injecting assets
         * for the page being loaded now.
         */
        removePreviousCanvasAssets();

        const pageSlug = localStorage.getItem(current_page_id);
        const projectId = parseFloat(localStorage.getItem(current_project_id));

        if (!projectId) {
          navigateFromAnyWhere("/workspace");
          throw new Error("No project ID");
        }

        const projectData = await getProjectData();
        const { projectSettings } = getProjectSettings();
        const edito_mode = getWpEditeMode();
        const rest_base = localStorage.getItem(wp_rest_base_edite);
        const post_config = getWpPageConfig();

        !window.blobUrls && (window.blobUrls = []);

        if (!edito_mode) {
          navigateFromAnyWhere("/wordpress/select");

          setTimeout(() => {
            toast.error(<ToastMsgInfo msg={`No edite mode founded 🤨`} />);
          }, 10);

          throw new Error("No edit mode");
        }

        currentPageName = pageSlug;
        editor.infPageName = pageSlug;

        if (!pageSlug) {
          toast.warn(<ToastMsgInfo msg={`No selected page founded 🤨`} />);

          throw new Error("No page slug");
        }

        if (isNaN(projectId)) {
          toast.error(<ToastMsgInfo msg={`No project id founded 💔`} />);

          throw new Error("Invalid project ID");
        }

        const pageRes = await wp_get_posts({
          post_type: post_config.post_type,
          projectId: projectId,
          post_id: post_config.id,
        });

        const page = pageRes?.data;

        console.log("page : ", page, rest_base, post_config.id);

        if (!page || (!pageRes.ok && pageRes.error)) {
          toast.error(
            <ToastMsgInfo
              msg={`Page ${pageSlug} not founded in wordpress 💔`}
            />,
          );

          navigateFromAnyWhere("/wordpress/select");
          throw new Error("Page not found in WP");
        }

        if (!isPlainObject(page)) {
          toast.error(
            <ToastMsgInfo
              msg={`Page ${pageSlug} not founded in wordpress 💔`}
            />,
          );

          navigateFromAnyWhere("/wordpress/select");
          throw new Error("Invalid page object");
        }

        let inf_meta = page?.inf_meta;

        if (!isPlainObject(inf_meta)) {
          page.inf_meta = {};
          inf_meta = {};
        }

        const { before_save, saved } = inf_meta;

        const init_meta = {
          css: "",
          html: [],
          js: "",
          motions: "",
          tailwind_css: "",
          bodyAttributes: {},
          helmet: {},
        };

        const data =
          isPlainObject(before_save) &&
          Boolean(Object.keys(before_save || {}).length)
            ? before_save
            : saved || init_meta;

        let pageClone = cloneDeep(page);

        const save_state =
          isPlainObject(before_save) &&
          Boolean(Object.keys(before_save || {}).length)
            ? "before_save"
            : "saved";

        if (data) {
          await db.projects.update(projectId, {
            current_inf_meta: { ...(inf_meta || {}) },
            save_state,
            currentEditingPage: {
              ...data,
              id: page.id,
              type: page.type,
              slug: page.slug,
              rest_base,
              save_state,
              need_publish_to_wp: save_state == "before_save",
            },
          });
        }

        delete pageClone["inf_meta"];
        delete pageClone["meta"];

        localStorage.setItem(wp_page_config, JSON.stringify(pageClone));

        pageClone = null;

        const header_footer = await wp_get_header_footer({
          post_id: page.id,
          post_type: page.type,
          save_state,
          projectId,
        });

        if (!header_footer.head || !header_footer.footer) {
          toast.error(
            <ToastMsgInfo msg={`Head or Footer content not founded 🤨`} />,
          );

          throw new Error(`Head or Footer content not founded 🤨`);
        }

        let headContent = "",
          inline_scripts = "",
          inline_styles = "",
          head_styles = [],
          footer_scripts = [],
          files = [],
          dev_scripts = [];

        const headInlineBeforeScriptIds = new Set();
        const footerInlineBeforeScriptIds = new Set();

        const getAttributesAsObj = (el) =>
          !el
            ? {}
            : Object.fromEntries(
                [...el.attributes].map((attr) => [attr.name, attr.value]),
              );

        files.push({
          path: defineRoot("local.js"),
          content: data?.["js"] ?? "",
        });

        const isGlobalCss =
          isPlainObject(projectData.globalCss) &&
          Boolean(Object.keys(projectData.globalCss).length);

        const isGlobalJs =
          isPlainObject(projectData.globalJs) &&
          Boolean(Object.keys(projectData.globalJs).length);

        const cleanAllUrlsFromElement = (el = null) => {
          if (!el) return;

          el.querySelectorAll(
            "script[src],link[rel='stylesheet'][href]",
          ).forEach((asset) => {
            if (asset.src) {
              asset.src = cleanUrl(asset.src);
            } else if (asset.href) {
              asset.href = cleanUrl(asset.href);
            }
          });
        };

        // ============== Start dev Head ==============
        if (header_footer.head) {
          const parsedHeadDom = new DOMParser().parseFromString(
            header_footer.head,
            "text/html",
          );

          cleanAllUrlsFromElement(parsedHeadDom);
          addCacheBusterToAllAssets(parsedHeadDom);

          parsedHeadDom
            .querySelectorAll("script[id$='-js-before']")
            .forEach((el) =>
              headInlineBeforeScriptIds.add(el.getAttribute("id")),
            );

          const symbols_styles_el =
            parsedHeadDom.querySelector("#inf-symbol-styles");

          const symbolsStyles = symbols_styles_el
            ? symbols_styles_el.innerHTML
            : "";

          data.css = await callWorkerCommand(fetcherWorker, "minifyCss", {
            css: `${data.css || ""} ${symbolsStyles}`,
            options: { restructure: true },
          });

          parsedHeadDom
            .querySelectorAll("#inf-css, #inf-motions, #inf-tailwind")
            .forEach((el) => el.remove());

          parsedHeadDom.querySelectorAll("link,script,style").forEach((el) => {
            if (
              el.tagName === "LINK" &&
              el.getAttribute("rel") === "stylesheet"
            ) {
              const style = getAttributesAsObj(el);

              console.log("LINK : ", el, style);

              addCanvasStyle(style);
            } else if (el.tagName === "STYLE") {
              const cssContent = rewriteFontUrlsInCss(
                el.innerHTML,
                projectData?.wp_meta,
              );

              const url = URL.createObjectURL(
                new Blob([cssContent], {
                  type: "text/css",
                }),
              );

              window.blobUrls.push(url);

              const key = inlineStyleKey(cssContent);

              addCanvasStyle(
                {
                  href: url,
                  rel: "stylesheet",
                  ...getAttributesAsObj(el),
                  [CANVAS_ASSET_KEY_ATTRIBUTE]: key,
                },
                key,
              );
            } else if (
              el.tagName === "SCRIPT" &&
              isExecutableScriptType(el.type)
            ) {
              if (el.getAttribute("src")) {
                const script = getAttributesAsObj(el);

                addCanvasScript(script);
              } else if (el.innerHTML) {
                const scriptContent = el.innerHTML;

                const url = URL.createObjectURL(
                  new Blob([scriptContent], {
                    type: "application/javascript",
                  }),
                );

                window.blobUrls.push(url);

                const key = inlineScriptKey(scriptContent);

                addCanvasScript(
                  {
                    ...getAttributesAsObj(el),
                    src: url,
                    [CANVAS_ASSET_KEY_ATTRIBUTE]: key,
                  },
                  key,
                );
              }
            }
          });

          /*
           * Tailwind is also injected through the same deduplication
           * mechanism. It will not accumulate on repeated loads.
           */
          if (projectSettings.enable_tailwind) {
            addCanvasScript({
              src: "/scripts/tailwindcss.v4.js",
              type: "text/javascript",
            });
          }

          /*
           * Development CSS definitions also use addCanvasStyle().
           */
          for (const styleDef of DEV_STYLE_DEFINITIONS) {
            if (
              isFunction(styleDef.condition) &&
              !styleDef.condition(projectSettings)
            ) {
              continue;
            }

            addCanvasStyle({
              href: styleDef.localUrl,
              rel: "stylesheet",
              name: styleDef.name,
            });
          }

          headContent = parsedHeadDom.body.innerHTML;
        }
        // ============== End dev Head ==============

        const content = [
          ...(data?.html || []),
          `<style id="inf-css">${data.css || ""}</style>`,
        ];

        editor.UndoManager.stop();
        editor.Css.clear();
        editor.setStyle("");

        localStorage.removeItem(wp_token_vars);
        editor.clearDirtyCount();

        const wrapper = editor.getWrapper();

        wrapper.setClass("");
        wrapper.setAttributes(data.bodyAttributes || {});

        /*
         * Create this before setComponents(): GrapesJS renders component views
         * before emitting canvas:frame:load:body, so a shortcode component must
         * already be able to wait for the footer asset pass.
         */
        let resolveFooterReady;
        editor.infCanvasFooterReady = new Promise((resolve) => {
          resolveFooterReady = resolve;
        });
        resetShortcodePreflight(editor);

        const bodyLoad = async (ev) => {
          const body = ev.window.document.body;

          const parsedFooterDom = new DOMParser().parseFromString(
            `${header_footer.footer}\n`,
            "text/html",
          );

          cleanAllUrlsFromElement(parsedFooterDom);

          parsedFooterDom
            .querySelectorAll("script[id$='-js-before']")
            .forEach((el) =>
              footerInlineBeforeScriptIds.add(el.getAttribute("id")),
            );

          let pVueId;

          const mainScripts = projectData.mainEditorScripts.footer
            .map((lib) => {
              lib.slug.toLowerCase() == fileNameToMediaSlug("p-vue.js") &&
                (pVueId = lib.id);

              return `script[src="${cleanUrl(lib.source_url || lib.url)}"]`;
            })
            .join(",");

          const removalSelector = `${mainScripts} ${
            pVueId ? `,#inf-footer-${pVueId}-js-before` : ""
          } ${
            isGlobalJs
              ? `,script[src="${cleanUrl(
                  projectData.globalJs.source_url ||
                    projectData.globalJs.url,
                )}"]`
              : ""
          }`.trim();

          const removedScriptIds = new Set();

          if (removalSelector) {
            parsedFooterDom.querySelectorAll("script[src]").forEach((script) => {
              if (script.matches(removalSelector)) {
                removedScriptIds.add(script.getAttribute("id"));
              }
            });

            parsedFooterDom
              .querySelectorAll(removalSelector)
              .forEach((el) => el.remove());

            /*
             * WordPress pairs inline config with an external script. If the
             * external script was removed above, remove its inline half too so
             * it cannot initialize against a missing dependency later.
             */
            removedScriptIds.forEach((id) => {
              if (!id?.endsWith("-js")) return;

              const beforeId = `${id}-before`;

              parsedFooterDom.querySelectorAll("script").forEach((el) => {
                if (el.getAttribute("id") === beforeId) el.remove();
              });

              footerInlineBeforeScriptIds.delete(beforeId);
            });
          }

          dev_scripts = cloneDeep(
            DEV_SCRIPT_DEFINITIONS_BEFORE.concat(SCRIPT_DEFINITIONS)
              .concat(DEV_SCRIPT_DEFINITIONS)
              .map((scriptDef) => {
                if (
                  isFunction(scriptDef.condition) &&
                  !scriptDef.condition(projectSettings)
                ) {
                  return null;
                }

                if (isBoolean(scriptDef.is_dev) && !scriptDef.is_dev) {
                  return null;
                }

                const attrs = objToAttributes(scriptDef.attributes || {});

                return `<script src="${scriptDef.localUrl}" name="${scriptDef.name}" ${attrs}></script>`;
              }),
          ).filter(Boolean);

          parsedFooterDom.body.insertAdjacentHTML(
            "beforeend",
            dev_scripts.join("\n"),
          );

          addCacheBusterToAllAssets(parsedFooterDom);

          /*
           * A shortcode response carries the complete WordPress render, with
           * every script in its original order. The footer endpoint is only a
           * partial copy, so defer any script the full render also contains
           * and let the renderer run that set once, in order. No script handle
           * or framework is hard-coded here.
           */
          const hasShortcodeComponent = () => {
            try {
              return JSON.stringify(editor.getComponents().toJSON()).includes(
                '"inf-shortcode"',
              );
            } catch {
              return false;
            }
          };

          if (hasShortcodeComponent()) {
            await waitForShortcodePreflightStart(editor);
          }

          await waitForShortcodePreflight(editor);
          await waitForShortcodeScripts(editor);

          const shortcodeScriptKeys = getShortcodeScriptKeys(editor);

          const shouldDeferScriptForShortcode = (el) => {
            if (!shortcodeScriptKeys.size) return false;
            if (el.tagName !== "SCRIPT") return false;

            return collectAssetKeys("scripts", el).some((key) =>
              shortcodeScriptKeys.has(key),
            );
          };

          const els = [
            ...parsedFooterDom.querySelectorAll("link,script,style"),
          ].filter((el) => !shouldDeferScriptForShortcode(el));

          const canvasDoc = ev.window.document;
          const appendedAssetKeys = new Set([
            ...canvasScriptKeys,
            ...canvasStyleKeys,
            ...existingCanvasScriptKeys(canvasDoc),
            ...existingCanvasStyleKeys(canvasDoc),
          ]);

          const appendScript = async (index = 0) => {
            if (!els[index]) {
              editor.refresh();
              return;
            }

            const el = els[index];

            const assetKeys = collectAssetKeys(
              el.tagName === "SCRIPT" ? "scripts" : "styles",
              el,
            ).filter(Boolean);

            if (assetKeys.some((key) => appendedAssetKeys.has(key))) {
              return appendScript(index + 1);
            }

            const newEl = canvasDoc.createElement(el.tagName.toLowerCase());

            [...el.attributes].forEach((attr) =>
              newEl.setAttribute(attr.name, attr.value),
            );

            newEl.innerHTML = el.innerHTML;

            const assetKey =
              el.tagName === "SCRIPT"
                ? el.getAttribute("src")
                  ? getCanvasAssetKey("scripts", el)
                  : inlineScriptKey(el.innerHTML)
                : el.tagName === "STYLE"
                  ? inlineStyleKey(el.innerHTML)
                  : getCanvasAssetKey("styles", el);

            if (assetKey) {
              newEl.setAttribute(CANVAS_ASSET_KEY_ATTRIBUTE, assetKey);
            }

            for (const key of assetKeys.length ? assetKeys : assetKey ? [assetKey] : []) {
              appendedAssetKeys.add(key);
            }

            const addedNode = body.appendChild(newEl);

            return new Promise((res) => {
              if (el.tagName !== "SCRIPT") {
                return res(appendScript(index + 1));
              }

              if (!addedNode.src) {
                return res(appendScript(index + 1));
              }

              const loadCb = () => {
                addedNode.removeEventListener("load", loadCb);
                res(appendScript(index + 1));
              };

              const errCb = () => {
                addedNode.removeEventListener("error", errCb);
                res(appendScript(index + 1));
              };

              addedNode.addEventListener("load", loadCb);
              addedNode.addEventListener("error", errCb);
            });
          };

          try {
            await appendScript();
          } finally {
            resolveFooterReady?.();
          }

          editor.clearDirtyCount();
          editor.UndoManager.clear();
          editor.UndoManager.start();

          editor.off("canvas:frame:load:body", bodyLoad);
        };

        editor.on("canvas:frame:load:body", bodyLoad);

        editor.clearDirtyCount();
        editor.setComponents(content);
        editor.render();
        loadSucceeded = true;

        const slugs = [projectData.globalJs.slug, projectData.globalCss.slug];

        wpWorkerCallbackMaker(
          pageBuilderWorker,
          "wp_get_media_files_by_slugs",
          { projectId, slugs },
          (props) => {
            if (props.done && isPlainObject(props.res)) {
              for (const [slug, data] of Object.entries(props.res)) {
                if (data.error) continue;

                files.push({
                  path: defineRoot(mediaSlugToFileName(slug)),
                  content: data.content,
                });
              }

              wpWorkerCallbackMaker(
                pageBuilderWorker,
                "writeFilesToOPFS",
                { files },
                (props) => {},
              );
            } else {
              toast.error(
                <ToastMsgInfo
                  msg={`Failed to get & set global and local scripts and styles 😪`}
                />,
              );
            }
          },
        );
      } catch (err) {
        console.error("WP Load failed:", err);
        if (!loadSucceeded) loadError = err?.message || "Unknown error";
      } finally {
        editor.infLoading = false;
        editor.infForceStore = false;
        editor.trigger("storage:end:load");

        if (loadSucceeded) {
          // Match normal storage: both channels must be notified so the
          // canvas, layers and element info refresh after a WP load.
          editorStorageInstance.emit(InfinitelyEvents.storage.loadEnd);
          editor.trigger(InfinitelyEvents.storage.loadEnd);
        } else {
          const message = `Failed to load page: ${loadError || "Unknown error"}`;
          toast.error(<ToastMsgInfo msg={message} />, { autoClose: false });
          editorStorageInstance.emit(InfinitelyEvents.storage.loadFail, message);
          editor.trigger(InfinitelyEvents.storage.loadFail, message);
        }
      }
    },

    store(storeProps = {}) {
      if (storeTimeout) clearTimeout(storeTimeout);
      if (pageBuilderTimeout) clearTimeout(pageBuilderTimeout);

      if (editor.getDirtyCount() < 0) return;

      if (editor.infLoading && !editor.infForceStore) return;

      editor.infStore = true;

      storeTimeout = setTimeout(
        () => {
          // The user is leaving the project: serializing the canvas here
          // would block the navigation. The deferred leave save (scheduled
          // after the next route was painted) performs this work instead.
          if (editor.leaving && !editor.infLeaveStoreActive) {
            editor.infStore = false;
            editor.needToStore = true;
            return;
          }

          editor.infStoreRunning = true;

          const runStore = async () => {
            let saveTimeoutId;

            try {
              editor.trigger(InfinitelyEvents.storage.storeStart);

              editorStorageInstance.emit(InfinitelyEvents.storage.storeStart);

              // While leaving, the ids captured before the navigation are
              // used: localStorage may already point to another project (or
              // to nothing at all) and the save must stay inside its own
              // project.
              const projectId =
                editor.infLeaveSave && editor.infLeaveProjectId
                  ? editor.infLeaveProjectId
                  : +localStorage.getItem(current_project_id);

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

              // WordPress saves do not go through the local updateDB worker,
              // so capture the local recovery point here before any remote or
              // OPFS write happens.
              try {
                await createRecoverySnapshot({
                  projectId,
                  reason: "wordpress-save",
                });
              } catch (error) {
                console.warn("WordPress recovery snapshot skipped:", error);
              }

              const currentPageId =
                editor.infLeaveSave && editor.infLeavePageName
                  ? editor.infLeavePageName
                  : currentPageName;

              const currentSymbolId = sessionStorage.getItem(current_symbol_id);

              const projectData =
                editor.infLeaveSave && editor.infLeaveProjectId
                  ? await db.projects.get(editor.infLeaveProjectId)
                  : await getProjectData();

              const { projectSettings } = getProjectSettings();

              const wp_post = getWpPageConfig();

              const rest_base = localStorage.getItem(wp_rest_base_edite);

              const edito_mode = getWpEditeMode();

              const files = {};

              let steps = 0;
              let max_steps = Number(Boolean(currentSymbolId)) + 1;
              let tailwindcssStyle;
              let savedSymbolData = null;

              const wrapper = editor.getWrapper();

              tId && toast.done(tId);

              if (!projectSettings.enable_auto_save) {
                tId = toast.loading(<ToastMsgInfo msg={"Saving..."} />);
              }

              const beforeunload = (e) => {
                e.preventDefault();
                e.returnValue = "";
              };

              if (projectSettings.enable_auto_save) {
                window.addEventListener("beforeunload", beforeunload);
              }

              currentSymbolId &&
                editor.trigger(InfinitelyEvents.blocks.remove_wp_symbols, {
                  symbolId: currentSymbolId,
                });

              const handleGlobalSymbol = async () => {
                if (!currentSymbolId) return;

                const symbolEl = editor
                  .getWrapper()
                  .find(`[${inf_symbol_Id_attribute}="${currentSymbolId}"]`)[0];

                const cmp =
                  editor.getSelected() ||
                  editor
                    .getWrapper()
                    .find(
                      `[${inf_symbol_Id_attribute}="${currentSymbolId}"]`,
                    )[0];

                const symbolInf = getInfinitelySymbolInfo(cmp);

                const symbol = symbolInf?.symbol || symbolEl;

                if (!symbol) return;

                const content = gjsComponentsToJSON(symbol, true);

                const style = getComponentRules({
                  editor,
                  cmp: symbol,
                  nested: true,
                }).stringRules;

                return {
                  id: symbolInf.mainId,
                  symbolCmp: symbol,
                  content,
                  style,
                };
              };

              let components = gjsComponentsToJSON(editor.getWrapper());

              console.log("components : ", components);

              let cssCode = editor.getCss({
                avoidProtected: true,
                keepUnusedStyles: true,
              });

              if (projectSettings?.enable_tailwind) {
                const content =
                  editor.Canvas.getDocument().documentElement.outerHTML;

                // console.log("[Tailwind] Starting generation...");
                // console.log("[Tailwind] Content ", content);
                // console.log("[Tailwind] Content length:", content.length);

                // const classes = await getTailwindClasses({ content });

                // console.log("[Tailwind] Scanner successful:", classes);

                tailwindcssStyle = await callWorkerCommand(
                  infinitelyWorker,
                  "generateTailwindCSSFromWorker",
                  {
                    html: content,
                    css: cssCode,
                  },
                );

                console.log("tailwindcssStyle , ", tailwindcssStyle);
              }

              if (!wp_post) {
                navigateFromAnyWhere("/workspace");
                throw new Error("No wp_post");
              }

              if (!rest_base) {
                navigateFromAnyWhere("/wordpress/select");
                throw new Error("No rest_base");
              }

              const bodyAttributes = {
                ...
                  wrapper.getAttributes({
                    noClass: false,
                    noStyle: false,
                  }),

              };

              console.log("bodyAttributes", bodyAttributes);

              const newMeta = {
                ...projectData.currentEditingPage,
                html: components,
                css: cssCode,
                tailwind_css: tailwindcssStyle,
                bodyAttributes: bodyAttributes,
              };

              const afterSave = async (success = true) => {
                try {
                  steps++;

                  if (steps >= (storeProps?.steps || max_steps)) {
                    clearTimeout(saveTimeoutId);

                    const wp_post = getWpPageConfig();

                    await db.projects.update(projectId, {
                      current_inf_meta: {
                        ...(projectData.current_inf_meta || {}),
                        before_save: { ...newMeta },
                      },
                      save_state: "before_save",
                      currentEditingPage: {
                        ...projectData.currentEditingPage,
                        save_state: "before_save",
                        need_publish_to_wp: true,
                      },
                    });

                    if (projectSettings.enable_auto_save) {
                      window.removeEventListener("beforeunload", beforeunload);
                    }

                    wp_preview_bc.postMessage({
                      props: {
                        url: wp_post.link,
                        mode: "preview",
                        save_state: "before_save",
                      },
                    });

                    if (currentSymbolId && savedSymbolData) {
                      queryClient.setQueryData(["inf_symbols"], (oldData) => {
                        if (!oldData || !oldData.data) {
                          return oldData;
                        }

                        return {
                          ...oldData,
                          data: oldData.data.map((sym) => {
                            const symId =
                              sym?.meta?.["inf-symbol-id"] || sym.id;

                            if (
                              symId == savedSymbolData.id ||
                              symId == currentSymbolId
                            ) {
                              return {
                                ...sym,
                                meta: {
                                  ...(sym.meta || {}),
                                  inf_meta: {
                                    ...(sym.meta?.inf_meta || {}),
                                    before_save: {
                                      html: savedSymbolData.content,
                                      css: savedSymbolData.style,
                                      media:
                                        savedSymbolData.symbolCmp.getIcon(),
                                    },
                                  },
                                },
                              };
                            }

                            return sym;
                          }),
                        };
                      });

                      await queryClient.invalidateQueries({
                        queryKey: ["inf_symbols"],
                        refetchType: "all",
                      });
                    }

                    sessionStorage.removeItem(current_symbol_id);

                    editor.trigger(InfinitelyEvents.storage.storeEnd);

                    editorStorageInstance.emit(
                      InfinitelyEvents.storage.storeEnd,
                    );

                    editor.trigger("storage:end:store");

                    if (!projectSettings.enable_auto_save) {
                      tId && toast.done(tId);

                      toast[success ? "success" : "error"](
                        <ToastMsgInfo
                          msg={`Saved ${
                            success ? "successfully" : "with errors"
                          } ${success ? "✅" : "❌"}`}
                        />,
                      );
                    }

                    editor.infStore = false;
                    editor.infStoreRunning = false;
                  }
                } catch (error) {
                  console.error("Error in afterSave:", error);

                  clearTimeout(saveTimeoutId);
                  editor.infStore = false;
                  editor.infStoreRunning = false;

                  toast.error(
                    <ToastMsgInfo
                      msg={`Error during save: ${error.message}`}
                    />,
                  );
                }
              };

              wpWorkerCallbackMaker(
                infinitelyWorker,
                "wp_update_meta",
                {
                  projectId,
                  post_type: wp_post.post_type,
                  post_id: wp_get_post_id(),
                  meta_key: "inf_meta",
                  merge: true,
                  meta_value: {
                    saved: {
                      ...(projectData?.current_inf_meta?.saved || {}),
                    },
                    before_save: { ...newMeta },
                  },
                },
                async (res) => {
                  if (res.done) afterSave(true);
                  else afterSave(false);
                },
              );

              if (Boolean(currentSymbolId)) {
                const symbol_data = await handleGlobalSymbol();

                if (!symbol_data) {
                  console.warn(
                    "Symbol data not found, skipping symbol update.",
                  );

                  afterSave(false);
                  return;
                }

                savedSymbolData = symbol_data;

                wpWorkerCallbackMaker(
                  pageBuilderWorker,
                  "wp_update_symbol",
                  {
                    projectId,
                    symbol_id: symbol_data.id,
                    symbol_meta: {
                      inf_meta: {
                        before_save: {
                          html: symbol_data.content,
                          css: symbol_data.style,
                          media: symbol_data.symbolCmp.getIcon(),
                        },
                      },
                    },
                  },
                  (props) => {
                    if (props.done) afterSave(true);
                    else afterSave(false);
                  },
                );
              }
            } catch (err) {
              console.error("Storage failed:", err);

              clearTimeout(saveTimeoutId);
              editor.infStore = false;
              editor.infStoreRunning = false;

              tId && toast.dismiss(tId);

              toast.error(<ToastMsgInfo msg={`Failed to save project 🙁`} />);
            }
          };

          runStore();
        },
        // The deferred leave save must not wait for the autosave debounce.
        editor.infLeaveStoreActive
          ? 0
          : getProjectSettings().projectSettings?.enable_auto_save
            ? 300
            : 0,
      );

      return storeTimeout;
    },
  });

  editor.on(InfinitelyEvents.storage.clearSaveTimeout, () => {
    clearTimeout(storeTimeout);
    editor.infStore = false;
  });
};
