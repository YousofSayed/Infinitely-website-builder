import { Icons } from "@/components/Icons/Icons";
import { dynamic_container, dynamic_text } from "@/constants/cmpsTypes";
import { filterUnits } from "@/constants/cssProps";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import {
  editorStorageInstance,
  reloadRequiredInstance,
} from "@/constants/InfinitelyInstances";
import { jsURLRgx, LETTER, RTL_SCRIPTS } from "@/constants/rgxs";
import {
  app_type,
  current_page_id,
  current_project_id,
  current_symbol_rule,
  editorComponentProps,
  global_settings,
  gsap_animation_state,
  inf_bridge_id,
  inf_class_name,
  inf_symbol_Id_attribute,
  inf_template_id,
  interactionId,
  interactionInstanceId,
  mainInteractionId,
  mainMotionId,
  motionId,
  motionInstanceId,
  project_settings,
  wp_edite_mode,
  wp_meta,
  wp_page_config,
  wp_rest_base_edite,
  wp_token_vars,
} from "@/constants/shared";
import { loadElements } from "@/plugins/IDB";
import { createReusableCmpTool } from "@/plugins/tools/createReusableCmpTool";
import { createSymbolTool } from "@/plugins/tools/createSymbolTool";
import { killGsapMotionTool } from "@/plugins/tools/killGsapMotion";
import { mountAppTool } from "@/plugins/tools/mountAppTool";
import { runGsapMotionTool } from "@/plugins/tools/runGsapMotionTool";
import { symbolCodeEditor } from "@/plugins/tools/symbolCodeEditor";
import { unMountAppTool } from "@/plugins/tools/unMountAppTool";
import {
  buildInteractionsAttributes,
  cleanMotions,
  cloneMotion,
  decodeHtmlAttribute,
  decodeObjectHtmlEntities,
  defineRoot,
  escapeHtmlAttribute,
  filterMotionsByPage,
} from "@/helpers/bridge";
import {
  addClickClass,
  css,
  hash,
  html,
  parse,
  random,
  uniqueID,
} from "@/helpers/cocktail";
import {
  killAllGsapMotions,
  pvMount,
  pvUnMount,
  runAllGsapMotions,
} from "@/helpers/customEvents";
import { db } from "@/helpers/db";
import {
  fetcherWorker,
  keyframesGetterWorker,
  offlineInstallerWorker,
  pageBuilderWorker,
} from "@/helpers/defineWorkers";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import {
  projectDataType,
  projectSettingsType,
  refType,
  restModelType,
} from "@/helpers/jsDocs";
import { minify } from "csso";
import html2canvas from "html2canvas-pro";
import {
  isFunction,
  isPlainObject,
  uniqueId,
  random as _random,
  cloneDeep,
  isBoolean,
  isString,
  isArray,
} from "lodash";
import serializeJavascript from "serialize-javascript";
import { toast } from "react-toastify";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { queryClient } from "@/utils/queryClient";
import { titleTool } from "@/plugins/tools/titleTool";
import { componentIconTool } from "@/plugins/tools/componentIconTool";
import { jsonrepair } from "jsonrepair";
import { toJSON } from "linkedom";
import Fuse from "fuse.js";
import { cloneComponentTool } from "@/plugins/tools/cloneComponent";
import { checkFeaturesLimit } from "@/helpers/projectPlanLimit";
import { electronApi } from "@/utils/electronApi";
import { decode, encode } from "he";
import * as csstree from "css-tree";

export {
  replaceBlobs,
  base64ToBlob,
  blobToBase64,
  restoreBlobs,
  buildGsapMotionsScript,
  getScripts,
  getStyles,
} from "@/helpers/bridge";

export const isValidCssUnit = (value) => {
  // Updated regex to match valid CSS units, calc(), or var(), but not single numbers
  const cssUnitRegex =
    /^\s*(-?\d+(\.\d+)?\s*(px|em|rem|%|vh|vw|vmin|vmax|ch|ex|cm|mm|in|pt|pc|fr|deg|grad|rad|turn|s|ms|hz|khz)|calc\([^()]*\)|var\(--[a-zA-Z0-9-]+\))\s*$/i;
  return cssUnitRegex.test(value);
};

/**
 *
 * @param {string} prop
 */
export function getValFormMultiProp(prop) {
  return prop.replace(/\w+(\s+)?:/gi, "").replace(";", "") || "";
}

/**
 *
 * @param {string} prop
 */
export function toJsProp(prop) {
  return (
    prop
      .replace(/\w+(\s+)?:/gi, "")
      .replace(/-([a-z])/gi, (match, letter) => letter.toUpperCase()) || ""
  );
}

/**
 *
 * @param {string} prop
 */
export function toKebabCase(prop = "") {
  return prop.startsWith("--")
    ? prop
    : prop
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2") // insert - before capital letters
        .replace(/^-/, "") // remove leading dash if any
        .toLowerCase();
}

/**
 * @param {HTMLElement} el
 * @param {string} prop
 * @returns {{props : string[] , names:string[] , vals:string[] , namesAndVals:{[key : string]:string}}}
 */
export function getAllValsFromMultiProp(el, prop) {
  const props = getPropVal(el, prop)?.split(" ") || "";

  if (!props[0]) {
    return {
      props: [],
      names: [],
      vals: [],
      namesAndVals: {},
    };
  }

  const names = props.map((prop) => prop.replace(/\(.+\)/gi, ""));
  const vals = props.map((prop) =>
    prop
      .match(/\(.+\)/gi)
      .join("")
      .replace(/\(|\)/gi, ""),
  );
  const namesAndVals = {};
  for (let i = 0; i < names.length; i++) {
    namesAndVals[names[i]] = +vals[i].match(/\d+/gi).join("");
  }

  // console.log(namesAndVals, vals);

  return {
    props,
    names,
    vals,
    namesAndVals,
  };
}

/**
 *
 * @param {{prevObjVals:{[key:string]:string} ,cssProp:string, propVal:string , propName:string}} param0
 */
export function setMultiValInProp({ prevObjVals, cssProp, propVal, propName }) {
  const vals = {
    ...prevObjVals,
    [propName]: +propVal <= 0 ? propVal * 100 : propVal,
  };
  !propName && delete vals[propName];

  let finalVlaue = ``;
  Object.keys(vals).forEach((val) => {
    finalVlaue += `${val}(${vals[val]}${filterUnits[val]})`;
  });

  currentEl.style[toJsProp(cssProp)] = finalVlaue;
}

export function hexToRgbA(hex) {
  // Remove the '#' if it exists
  let cleanedHex = hex.replace("#", "");

  // Handle 3 or 4 character HEX codes (shorthand versions)
  if (cleanedHex.length === 3 || cleanedHex.length === 4) {
    cleanedHex = cleanedHex
      .split("")
      .map((char) => char + char)
      .join("");
  }

  const r = parseInt(cleanedHex.substring(0, 2), 16);
  const g = parseInt(cleanedHex.substring(2, 4), 16);
  const b = parseInt(cleanedHex.substring(4, 6), 16);

  // If HEX contains alpha (opacity) information
  let a = 1; // Default to fully opaque
  if (cleanedHex.length === 8) {
    a = parseInt(cleanedHex.substring(6, 8), 16) / 255;
  }

  return {
    rgb: `rgb(${r}, ${g}, ${b})`,
    rgba: `rgba(${r}, ${g}, ${b}, ${a})`,
    opacity: Math.round(a * 100),
  };
}

export function rgbStringToHex(rgbString) {
  // Extract the numbers from the string
  if (!rgbString) return "";
  if (rgbString?.startsWith("#")) return rgbString;
  const result = rgbString.match(/\d+(\.\d+)?/g) || "";

  // Convert the extracted numbers to hexadecimal
  const r = parseInt(result[0], 10);
  const g = parseInt(result[1], 10);
  const b = parseInt(result[2], 10);

  const toHex = (component) => {
    const hex = component.toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  };

  let hexColor = `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();

  // If the input includes an alpha channel, handle it
  if (result.length === 4) {
    const a = Math.round(parseFloat(result[3]) * 255);
    const hexAlpha = toHex(a).toUpperCase();
    hexColor += hexAlpha;
  }
  return result ? hexColor : "";
}

export const getIconForMultiChoice = (iconName) => {
  return (strokeColor) =>
    Icons[iconName]({
      strokeColor: strokeColor,
      width: 16.5,
      height: 16.5,
    });
};

/**
 *
 * @param {import('grapesjs').Block[]} blocks
 * @param {import('grapesjs').Editor} editor
 * @returns {{[categoryName : string] : HTMLElement | undefined}}
 */
export function handleCustomBlock(blocks, editor) {
  /**
   * @type {{[categoryName : string] : HTMLElement | undefined}}
   */
  const ctgs = {};

  blocks.forEach((block) => {
    const id = block?.category?.id || block.category;

    if (Array.isArray(ctgs[id])) {
      ctgs[id].push(editor.Blocks.render(block, { external: true }));
    } else {
      ctgs[id] = [];
      ctgs[id].push(editor.Blocks.render(block, { external: true }));
    }
    console.log(id);
  });

  console.log("ctgs : ", ctgs);

  return ctgs;
}

export function isValidAttribute(key = "", value = "") {
  if (!key) {
    // throw Error(`key is undefined`);
    return;
  }
  try {
    const el = document.createElement("div");
    el.setAttribute(key, value);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 *
 * @param {{commandName:string , cond:boolean, editor : import('grapesjs').Editor , forAll:boolean, showInDynamic:boolean ,  commandCallback:(editor:import('grapesjs').Editor)=>void , label:string , cmpType:string}} param0
 */
export function addItemInToolBarForEditor({
  commandName,
  editor,
  cmpType = "",
  commandCallback = (_) => {},
  showInDynamic = false,
  label,
  cond = true,
  toolId = "",
  forAll = true,
  id,
}) {
  const selectedEl = editor.getSelected();
  const sleType = selectedEl.get("type");
  const toolbar = selectedEl.get("toolbar").map((tb) => {
    tb.id = tb.id || hash(tb.label);
    return tb;
  });
  // const isExist = toolbar.find((item) => item.command == commandName);
  if (selectedEl.tagName == "body") return;

  const setToolbar = () => {
    !editor.Commands.has(commandName) &&
      editor.Commands.add(commandName, commandCallback);
    // console.log('tool label : ' , label);
    const labelWillRender =
      label ||
      `<svg fill="#fff" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" stroke="#fff"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"><path d="m3.553 18.895 4 2a1.001 1.001 0 0 0 .894 0L12 19.118l3.553 1.776a.99.99 0 0 0 .894.001l4-2c.339-.17.553-.516.553-.895v-5c0-.379-.214-.725-.553-.895L17 10.382V6c0-.379-.214-.725-.553-.895l-4-2a1 1 0 0 0-.895 0l-4 2C7.214 5.275 7 5.621 7 6v4.382l-3.447 1.724A.998.998 0 0 0 3 13v5c0 .379.214.725.553.895zM8 12.118l2.264 1.132-2.913 1.457-2.264-1.132L8 12.118zm4-2.5 3-1.5v2.264l-3 1.5V9.618zm6.264 3.632-2.882 1.441-2.264-1.132L16 12.118l2.264 1.132zM8 18.882l-.062-.031V16.65L11 15.118v2.264l-3 1.5zm8 0v-2.264l3-1.5v2.264l-3 1.5zM12 5.118l2.264 1.132-2.882 1.441-2.264-1.132L12 5.118z"></path></g></svg>`;
    const newTool = {
      label: labelWillRender,
      category: "custom",
      command: commandName,
      id: id || hash(labelWillRender),
    };

    selectedEl.set({
      ...selectedEl.props(),
      toolbar: [
        (isFunction(cond) ? cond() : cond) ? newTool : null,
        ...toolbar.filter((tb) => tb.id && !tb.id.includes(newTool.id)),
        // .filter(
        //   (tlb) =>
        //     tlb.command !== "tlb-delete" && tlb.command !== "tlb-clone",
        // ),
      ].filter(Boolean),
    });

    // console.log("cond for add new tools : ", newTool, cond, selectedEl.toolbar);

    // selectedEl.initToolbar();
    // }

    return newTool.command;
    //  selectedEl.set({
    //     toolbar: (newTool ? [cond ? newTool : null, ...toolbar] : toolbar).filter(Boolean),
    //   });
  };

  // NOTE: the old code logged the whole toolbar here. This function is
  // called once per tool per selection (10 times), and logging on the
  // selection path is a real cost in the editor - so it is gone.

  // if (!showInDynamic) return;
  return setToolbar();
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 */
/**
 * @param {import('grapesjs').Editor} editor
 */
/**
 * Low-overhead custom GrapesJS toolbar.
 *
 * Optimized for rapid component selection:
 * - No animation-frame delay for selection changes.
 * - Reuses toolbar DOM whenever the labels remain unchanged.
 * - Uses delegated events instead of per-item event handlers.
 * - Keeps one ResizeObserver and one set of window listeners.
 * - Updates current tool references without stale commands.
 *
 * @param {import('grapesjs').Editor} editor
 */

// let activeEditor = null;
// let activeSelected = null;
// let activeSelectedEl = null;
// let activeCanvasWindow = null;
// let activeToolbarEl = null;

// let toolbarMenu = null;
// let toolbarSignature = "";
// let toolbarReady = false;

// let resizeObserver = null;
// let positionRaf = 0;
// let retryRaf = 0;
// let generation = 0;

// let editorCleanup = null;
// let menuCleanup = null;

// const MOVE_COMMAND = "tlb-move";

// export function renderToolbar(editor) {
//   if (!editor) return;

//   if (activeEditor !== editor) {
//     destroyToolbar();

//     activeEditor = editor;
//     activeToolbarEl = editor.Canvas.getToolbarEl();
//     activeCanvasWindow = editor.Canvas.getWindow();

//     setupToolbarEvents(editor);
//   }

//   // Render synchronously: do not wait an extra frame to switch selection.
//   executeRenderToolbar(editor);
// }

// function executeRenderToolbar(editor) {
//   const toolbarEl = activeToolbarEl;
//   const selected = editor.getSelected();

//   if (!toolbarEl) return;

//   if (!selected) {
//     activeSelected = null;
//     activeSelectedEl = null;

//     if (positionRaf) {
//       cancelAnimationFrame(positionRaf);
//       positionRaf = 0;
//     }

//     resizeObserver?.disconnect();

//     toolbarReady = false;
//     toolbarEl.classList.remove("toolbar-ready");
//     toolbarEl.replaceChildren();

//     toolbarMenu = null;
//     toolbarSignature = "";

//     return;
//   }

//   const selectedEl = selected.getEl();

//   if (!selectedEl) {
//     scheduleRetry(editor);
//     return;
//   }

//   if (retryRaf) {
//     cancelAnimationFrame(retryRaf);
//     retryRaf = 0;
//   }

//   // Ignore duplicate calls for the current selection.
//   if (
//     selected === activeSelected &&
//     selectedEl === activeSelectedEl
//   ) {
//     updateToolbarPosition();
//     return;
//   }

//   ++generation;

//   activeSelected = selected;
//   activeSelectedEl = selectedEl;

//   const tools = selected.toolbar || [];

//   // Labels and item types determine whether the DOM needs rebuilding.
//   const signature = tools
//     .map((tool) => {
//       const label = tool.label || "";
//       const isMove = tool.command === MOVE_COMMAND;

//       return `${isMove ? "m" : "b"}:${label}`;
//     })
//     .join("\u0000");

//   if (!toolbarMenu || signature !== toolbarSignature) {
//     toolbarMenu = buildToolbarMenu();

//     toolbarSignature = signature;
//     toolbarEl.replaceChildren(toolbarMenu);
//   }

//   // Always refresh references, even when the DOM is reused.
//   const items = toolbarMenu.children;

//   for (let i = 0; i < tools.length; i++) {
//     items[i]._toolbarTool = tools[i];
//   }

//   const symbolInfo = getInfinitelySymbolInfo(selected);

//   toolbarEl.classList.toggle(
//     "symbol-bg",
//     Boolean(symbolInfo?.isSymbol)
//   );

//   // Keep an already-visible toolbar visible during component switches.
//   // This avoids triggering the opacity transition on every selection.
//   updateToolbarPosition();
// }

// function buildToolbarMenu() {
//   const menu = document.createElement("menu");
//   menu.className = "gjs-toolbar-items";

//   const fragment = document.createDocumentFragment();
//   const tools = activeSelected?.toolbar || [];

//   for (const tool of tools) {
//     const item = document.createElement("li");

//     item.className = "gjs-toolbar-item";
//     item._toolbarTool = tool;

//     if (tool.command === MOVE_COMMAND) {
//       item.draggable = true;
//       item.classList.add("gjs-no-touch-actions");
//     }

//     item.insertAdjacentHTML("beforeend", tool.label || "");

//     fragment.appendChild(item);
//   }

//   menu.appendChild(fragment);

//   // One delegated handler for all toolbar buttons.
//   const onClick = (event) => {
//     const item = event.target.closest(".gjs-toolbar-item");

//     if (!item || !menu.contains(item)) return;
//     if (item._toolbarTool?.command === MOVE_COMMAND) return;

//     const tool = item._toolbarTool;

//     addClickClass(item, "click");
//     executeToolCommand(activeEditor, tool);
//   };

//   const onMouseDown = (event) => {
//     const item = event.target.closest(".gjs-toolbar-item");

//     if (!item || !menu.contains(item)) return;
//     if (item._toolbarTool?.command !== MOVE_COMMAND) return;

//     event.preventDefault();
//     event.stopPropagation();

//     executeToolCommand(activeEditor, item._toolbarTool);
//   };

//   menu.addEventListener("click", onClick);
//   menu.addEventListener("mousedown", onMouseDown);

//   menuCleanup = () => {
//     menu.removeEventListener("click", onClick);
//     menu.removeEventListener("mousedown", onMouseDown);
//     menuCleanup = null;
//   };

//   return menu;
// }

// function executeToolCommand(editor, tool) {
//   if (!editor || !tool) return;

//   if (typeof tool.command === "string") {
//     editor.runCommand(tool.command);
//   } else if (typeof tool.command === "function") {
//     tool.command(editor);
//   }
// }

// function setupToolbarEvents(editor) {
//   const canvasWindow = activeCanvasWindow;

//   const onViewportChange = () => {
//     schedulePositionUpdate();
//   };

//   canvasWindow.addEventListener("resize", onViewportChange);
//   canvasWindow.addEventListener("scroll", onViewportChange, {
//     passive: true,
//     capture: true,
//   });

//   const ResizeObserverClass =
//     canvasWindow.ResizeObserver ||
//     (typeof ResizeObserver !== "undefined"
//       ? ResizeObserver
//       : null);

//   if (ResizeObserverClass) {
//     resizeObserver = new ResizeObserverClass(() => {
//       schedulePositionUpdate();
//     });
//   }

//   editorCleanup = () => {
//     canvasWindow.removeEventListener("resize", onViewportChange);
//     canvasWindow.removeEventListener(
//       "scroll",
//       onViewportChange,
//       true
//     );

//     resizeObserver?.disconnect();
//     resizeObserver = null;

//     editorCleanup = null;
//   };
// }

// function updateToolbarPosition() {
//   const editor = activeEditor;
//   const toolbarEl = activeToolbarEl;
//   const selected = activeSelected;
//   const selectedEl = activeSelectedEl;
//   const canvasWindow = activeCanvasWindow;

//   if (
//     !editor ||
//     !toolbarEl ||
//     !selected ||
//     !selectedEl ||
//     !canvasWindow ||
//     !selectedEl.isConnected
//   ) {
//     return;
//   }

//   // Read geometry after updating the toolbar's contents.
//   const rect = selectedEl.getBoundingClientRect();
//   const toolbarRect = toolbarEl.getBoundingClientRect();

//   const realRight = canvasWindow.innerWidth - rect.right;

//   const targetClass =
//     realRight <= toolbarRect.width + 100
//       ? "forceRight"
//       : "forceLeft";

//   if (!toolbarEl.classList.contains(targetClass)) {
//     toolbarEl.classList.remove("forceLeft", "forceRight");
//     toolbarEl.classList.add(targetClass);
//   }

//   if (!toolbarReady) {
//     toolbarReady = true;
//     toolbarEl.classList.add("toolbar-ready");
//   }

//   // Reuse the same observer, changing only its target.
//   if (resizeObserver) {
//     resizeObserver.disconnect();
//     resizeObserver.observe(selectedEl);
//     resizeObserver.observe(toolbarEl);
//   }
// }

// function schedulePositionUpdate() {
//   if (positionRaf) return;

//   positionRaf = requestAnimationFrame(() => {
//     positionRaf = 0;
//     updateToolbarPosition();
//   });
// }

// function scheduleRetry(editor) {
//   if (retryRaf) return;

//   const currentGeneration = generation;

//   retryRaf = requestAnimationFrame(() => {
//     retryRaf = 0;

//     if (
//       activeEditor !== editor ||
//       currentGeneration !== generation
//     ) {
//       return;
//     }

//     executeRenderToolbar(editor);
//   });
// }

// function destroyToolbar() {
//   ++generation;

//   if (positionRaf) {
//     cancelAnimationFrame(positionRaf);
//     positionRaf = 0;
//   }

//   if (retryRaf) {
//     cancelAnimationFrame(retryRaf);
//     retryRaf = 0;
//   }

//   editorCleanup?.();
//   menuCleanup?.();

//   resizeObserver?.disconnect();
//   resizeObserver = null;

//   activeToolbarEl?.classList.remove("toolbar-ready");

//   activeEditor = null;
//   activeSelected = null;
//   activeSelectedEl = null;
//   activeCanvasWindow = null;
//   activeToolbarEl = null;

//   toolbarMenu = null;
//   toolbarSignature = "";
//   toolbarReady = false;
// }

/**
 * @param {import('grapesjs').Editor} editor
 */
let renderToolbarTimer = null;

// Stable UI ids for the same fixed command allowlist exposed by
// inf_component_toolbar_run. Toolbar <li> elements are generated, so they need
// explicit data-mcp-control attributes instead of label-derived ids.
const MCP_TOOLBAR_CONTROL_IDS = Object.freeze({
  "inf:clone-component": "componentToolbar.clone",
  "run:pv-mount": "componentToolbar.mount",
  "run:pv-unmount": "componentToolbar.unmount",
  "run:play-gsap-motion": "componentToolbar.runMotion",
  "run:kill-gsap-motion": "componentToolbar.killMotion",
  "open:symbol-code-editor:modal": "componentToolbar.symbolCode",
  "open:symbols:modal": "componentToolbar.createSymbol",
  "open:reusable-creator:modal": "componentToolbar.createTemplate",
  "open:dynamic-templates-creator:modal":
    "componentToolbar.createDynamicTemplate",
});

export function renderToolbar(editor) {
  if (renderToolbarTimer) clearTimeout(renderToolbarTimer);

  renderToolbarTimer = setTimeout(() => {
    renderToolbarTimer = null;
    executeRenderToolbar(editor);
  }, 16);
}

function executeRenderToolbar(editor) {
  const toolbarEl = editor.Canvas.getToolbarEl();
  const sle = editor.getSelected();

  if (!sle) {
    return;
  }

  if (!sle.getEl()) {
    setTimeout(() => executeRenderToolbar(editor), 50);
    return;
  }

  toolbarEl.classList.remove("toolbar-ready");

  const symbolInfo = getInfinitelySymbolInfo(sle);
  const cmpTools = sle.toolbar;
  const moveCommand = "tlb-move";

  toolbarEl.innerHTML = "";

  const menu = document.createElement("menu");
  menu.className = "gjs-toolbar-items";

  const fragment = document.createDocumentFragment();

  cmpTools.forEach((tool) => {
    const item = document.createElement("li");
    item.className = "gjs-toolbar-item";
    const mcpControlId = MCP_TOOLBAR_CONTROL_IDS[tool.command];
    if (mcpControlId) item.setAttribute("data-mcp-control", mcpControlId);

    if (tool.command === moveCommand) {
      item.draggable = true;
      item.classList.add("gjs-no-touch-actions");
    }

    item.insertAdjacentHTML("beforeend", tool.label);

    if (tool.command === moveCommand) {
      item.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();

        if (typeof tool.command === "string") {
          editor.runCommand(tool.command);
        } else if (typeof tool.command === "function") {
          tool.command(editor);
        }
      });
    } else {
      item.addEventListener("click", (ev) => {
        addClickClass(ev.currentTarget, "click");

        if (typeof tool.command === "string") {
          editor.runCommand(tool.command);
        } else if (typeof tool.command === "function") {
          tool.command(editor);
        }
      });
    }

    fragment.appendChild(item);
  });

  menu.appendChild(fragment);
  toolbarEl.appendChild(menu);

  toolbarEl.classList.toggle("symbol-bg", Boolean(symbolInfo?.isSymbol));

  // IMPORTANT: do NOT use editor.Canvas.refresh({ all: true })
  editor.refresh({ tools: true });

  let updateRaf = 0;

  const updatePosition = () => {
    if (updateRaf) cancelAnimationFrame(updateRaf);

    updateRaf = requestAnimationFrame(() => {
      updateRaf = 0;

      const selectedEl = sle.getEl();
      if (!selectedEl) return;

      const rect = selectedEl.getBoundingClientRect();
      const toolbarRect = toolbarEl.getBoundingClientRect();
      const canvasWindow = editor.Canvas.getWindow();

      const realRight = Math.round(canvasWindow.innerWidth - rect.right);
      const targetClass =
        realRight <= toolbarRect.width + 100 ? "forceRight" : "forceLeft";

      if (!toolbarEl.classList.contains(targetClass)) {
        toolbarEl.classList.remove("forceLeft", "forceRight");
        toolbarEl.classList.add(targetClass);
      }

      requestAnimationFrame(() => {
        toolbarEl.classList.add("toolbar-ready");
      });
    });
  };

  updatePosition();

  const el = sle.getEl();

  const cleanup = () => {
    if (updateRaf) {
      cancelAnimationFrame(updateRaf);
      updateRaf = 0;
    }

    el.removeEventListener("resize", updatePosition);
    editor.off("component:remove", cleanup);
    editor.off("component:deselected", cleanup);

    toolbarEl.classList.remove("toolbar-ready");
  };

  el.addEventListener("resize", updatePosition);
  editor.on("component:remove", cleanup);
  editor.on("component:deselected", cleanup);
}

// export function renderToolbar(editor) {
//   const toolbarEl = editor.Canvas.getToolbarEl();
//   const sle = editor.getSelected();

//   if (!sle || !sle.getEl()) {
//     console.warn("Not selected element to render toolbar!");
//     return;
//   }

//   // Hide toolbar immediately
//   toolbarEl.classList.remove("toolbar-ready");

//   const symbolInfo = getInfinitelySymbolInfo(sle);
//   const toolbarItemsClass = `gjs-toolbar-items`;
//   const toolbarItemClass = `gjs-toolbar-item`;
//   const cmpTools = sle.toolbar;
//   const moveCommand = `tlb-move`;
//   const noTouchClass = `gjs-no-touch-actions`;

//   // Build toolbar DOM
//   toolbarEl.innerHTML = "";
//   const newToolbarItemsEl = document.createElement("menu");
//   newToolbarItemsEl.className = toolbarItemsClass;

//   const fragment = document.createDocumentFragment();
//   cmpTools.forEach((tool) => {
//     const toolEl = document.createElement("li");
//     toolEl.className = toolbarItemClass;

//     if (tool.command === moveCommand) {
//       toolEl.draggable = "true";
//       toolEl.classList.add(noTouchClass);
//     }

//     toolEl.insertAdjacentHTML("beforeend", tool.label);

//     if (tool.command === moveCommand) {
//       toolEl.addEventListener("mousedown", (ev) => {
//         ev.preventDefault();
//         ev.stopPropagation();
//         if (typeof tool.command === "string") {
//           editor.runCommand(tool.command);
//         } else if (typeof tool.command === "function") {
//           tool.command(editor);
//         }
//       });
//     } else {
//       toolEl.addEventListener("click", (ev) => {
//         addClickClass(ev.currentTarget, "click");
//         if (typeof tool.command === "string") {
//           editor.runCommand(tool.command);
//         } else if (typeof tool.command === "function") {
//           tool.command(editor);
//         }
//       });
//     }

//     fragment.appendChild(toolEl);
//   });

//   newToolbarItemsEl.appendChild(fragment);
//   toolbarEl.appendChild(newToolbarItemsEl);

//   toolbarEl.classList.toggle("symbol-bg", Boolean(symbolInfo.isSymbol));

//   // Let GrapesJS calculate position
//   editor.refresh({ tools: true });
//   editor.Canvas.refresh({ all: true, spots: true });

//   // Optimized position update - single rAF, no setTimeout
//   let updateRaf = 0;
//   let lastRect = null;

//   const updatePosition = () => {
//     if (updateRaf) cancelAnimationFrame(updateRaf);

//     updateRaf = requestAnimationFrame(() => {
//       updateRaf = 0;

//       const selectedEl = sle.getEl();
//       if (!selectedEl) return;

//       // Batch all DOM reads
//       const rect = selectedEl.getBoundingClientRect();
//       const toolElRect = toolbarEl.getBoundingClientRect();
//       const canvasWindow = editor.Canvas.getWindow();

//       // Check if position changed significantly (avoid unnecessary updates)
//       const rectChanged = !lastRect ||
//         Math.abs(rect.left - lastRect.left) > 1 ||
//         Math.abs(rect.top - lastRect.top) > 1;

//       if (!rectChanged) {
//         toolbarEl.classList.add("toolbar-ready");
//         return;
//       }

//       lastRect = { left: rect.left, top: rect.top };

//       const realRight = Math.round(canvasWindow.innerWidth - rect.right);
//       const targetClass = realRight <= toolElRect.width + 100 ? "forceRight" : "forceLeft";

//       // Only update class if changed
//       if (!toolbarEl.classList.contains(targetClass)) {
//         toolbarEl.classList.remove("forceLeft", "forceRight");
//         toolbarEl.classList.add(targetClass);
//       }

//       // Reveal toolbar after one frame
//       requestAnimationFrame(() => {
//         toolbarEl.classList.add("toolbar-ready");
//       });
//     });
//   };

//   // Initial reveal - no delay
//   updatePosition();

//   // Cleanup function
//   const el = sle.getEl();
//   const cleanup = () => {
//     if (updateRaf) {
//       cancelAnimationFrame(updateRaf);
//       updateRaf = 0;
//     }
//     el.removeEventListener("resize", updatePosition);
//     editor.off("component:remove", cleanup);
//     editor.off("component:deselected", cleanup);
//     toolbarEl.classList.remove("toolbar-ready");
//   };

//   // Only listen to resize (removed animation/transition listeners)
//   el.addEventListener("resize", updatePosition);
//   editor.on("component:remove", cleanup);
//   editor.on("component:deselected", cleanup);
// }
// export function renderToolbar(editor) {
//   const toolbarEl = editor.Canvas.getToolbarEl();
//   const sle = editor.getSelected();

//   if (!sle) {
//     console.warn("Not selected element to render toolbar!");
//     return;
//   }

//   if (!sle.getEl()) {
//     return;
//   }

//   // ==========================================
//   // 1. HIDE TOOLBAR BEFORE ANYTHING
//   // ==========================================
//   toolbarEl.classList.remove("toolbar-ready");

//   const symbolInfo = getInfinitelySymbolInfo(sle);
//   const toolbarItemsClass = `gjs-toolbar-items`;
//   const toolbarItemClass = `gjs-toolbar-item`;
//   const cmpTools = sle.toolbar;
//   const moveCommand = `tlb-move`;
//   const noTouchClass = `gjs-no-touch-actions`;

//   // ==========================================
//   // 2. BUILD TOOLBAR DOM
//   // ==========================================
//   toolbarEl.innerHTML = "";

//   const newToolbarItemsEl = document.createElement("menu");
//   newToolbarItemsEl.className = toolbarItemsClass;

//   cmpTools.forEach((tool) => {
//     const toolEl = document.createElement("li");
//     toolEl.className = toolbarItemClass;

//     if (tool.command === moveCommand) {
//       toolEl.draggable = "true";
//       toolEl.classList.add(noTouchClass);
//     }

//     toolEl.insertAdjacentHTML("beforeend", tool.label);

//     if (tool.command === moveCommand) {
//       toolEl.addEventListener("mousedown", (ev) => {
//         ev.preventDefault();
//         ev.stopPropagation();

//         if (typeof tool.command === "string") {
//           editor.runCommand(tool.command);
//         } else if (typeof tool.command === "function") {
//           tool.command(editor);
//         }
//       });
//     } else {
//       toolEl.addEventListener("click", (ev) => {
//         addClickClass(ev.currentTarget, "click");

//         if (typeof tool.command === "string") {
//           editor.runCommand(tool.command);
//         } else if (typeof tool.command === "function") {
//           tool.command(editor);
//         }
//       });
//     }

//     newToolbarItemsEl.appendChild(toolEl);
//   });

//   toolbarEl.appendChild(newToolbarItemsEl);

//   if (symbolInfo.isSymbol) {
//     toolbarEl.classList.add("symbol-bg");
//   } else {
//     toolbarEl.classList.remove("symbol-bg");
//   }

//   // ==========================================
//   // 3. LET GRAPESJS CALCULATE TOP/LEFT
//   // ==========================================
//   editor.refresh({ tools: true });
//   editor.Canvas.refresh({ all: true, spots: true });

//   // ==========================================
//   // 4. DEBOUNCED POSITION UPDATE
//   // ==========================================
//   let updateTimeout;

//   const updatePosition = () => {
//     clearTimeout(updateTimeout);

//     updateTimeout = setTimeout(() => {
//       requestAnimationFrame(() => {
//         const selectedEl = sle.getEl();

//         if (!selectedEl) return;

//         const rect = selectedEl.getBoundingClientRect();
//         const canvasWindow = editor.Canvas.getWindow();

//         const realRight = Math.round(
//           canvasWindow.innerWidth - rect.right
//         );

//         const toolElRect = toolbarEl.getBoundingClientRect();

//         const targetClass =
//           realRight <= toolElRect.width + 100
//             ? "forceRight"
//             : "forceLeft";

//         // Only change class if needed
//         if (!toolbarEl.classList.contains(targetClass)) {
//           toolbarEl.classList.remove("forceLeft", "forceRight");
//           toolbarEl.classList.add(targetClass);
//         }

//         // Wait one more frame so GrapesJS inline top/left are applied
//         requestAnimationFrame(() => {
//           toolbarEl.classList.add("toolbar-ready");
//         });
//       });
//     }, 50);
//   };

//   // Initial reveal
//   setTimeout(updatePosition, 30);

//   // ==========================================
//   // 5. LISTENERS
//   // ==========================================
//   const el = sle.getEl();

//   el.addEventListener("resize", updatePosition);
//   el.addEventListener("animationstart", updatePosition);
//   el.addEventListener("animationend", updatePosition);
//   el.addEventListener("transitionstart", updatePosition);
//   el.addEventListener("transitionend", updatePosition);

//   const removeEls = () => {
//     el.removeEventListener("resize", updatePosition);
//     el.removeEventListener("animationstart", updatePosition);
//     el.removeEventListener("animationend", updatePosition);
//     el.removeEventListener("transitionstart", updatePosition);
//     el.removeEventListener("transitionend", updatePosition);

//     editor.off("component:remove", removeEls);
//     editor.off("component:deselected", removeEls);

//     // Hide toolbar when deselected/removed
//     toolbarEl.classList.remove("toolbar-ready");
//   };

//   editor.on("component:remove", removeEls);
//   editor.on("component:deselected", removeEls);
// }

/**
 * The signature of a toolbar: the tools it contains, in order.
 *
 * Used to know whether the toolbar of a component was ALREADY built. The
 * toolbar used to be rebuilt from scratch on EVERY selection: ten tool tasks
 * (each one a `get` + a `set` on the component) and two full toolbar renders.
 */
const toolbarSignature = (tools) =>
  (Array.isArray(tools) ? tools : [])
    .map((tool) => `${tool?.command || ""}|${tool?.id || ""}`)
    .join(",");

/**
 * The components whose toolbar is already built, with the signature of the
 * toolbar they ended up with.
 *
 * Selecting the same component again (switching back and forth between two
 * elements is the most common interaction) then costs ONE toolbar render
 * instead of ten tool tasks and two renders.
 */
const builtToolbars = new WeakMap();

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('grapesjs').Component} cmp
 * @returns
 */
export function initToolbar(editor, cmp) {
  const safe = (fn, fallback) => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };

  const sle = cmp || editor.getSelected();

  if (!sle) {
    console.error(`No element selected to init toolbar`);
    return;
  }

  if (safe(() => sle.is?.("wrapper"), false)) {
    return;
  }

  if (sle.__infToolbarInitializing) {
    return;
  }

  // 🚀 The toolbar of this component was already built and did not change
  // since: there is nothing to rebuild. Only the toolbar has to be rendered
  // for the new selection.
  const currentTools = safe(() => sle.get("toolbar") || [], []);
  const currentSignature = toolbarSignature(currentTools);

  if (builtToolbars.get(sle) === currentSignature) {
    if (editor.getSelected() === sle) {
      renderToolbar(editor);
    }
    return;
  }

  sle.__infToolbarInitializing = true;

  const moveTool = {
    id: "MTU0NDc=",
    command: "tlb-move",
    label: `<svg viewBox="0 0 24 24">
            <path fill="currentColor" d="M13,6V11H18V7.75L22.25,12L18,16.25V13H13V18H16.25L12,22.25L7.75,18H11V13H6V16.25L1.75,12L6,7.75V11H11V6H7.75L12,1.75L16.25,6H13Z"/>
          </svg>`,
    attributes: {
      class: "gjs-no-touch-actions",
      draggable: true,
    },
  };

  const props = safe(() => sle.props(), {});

  const currentToolbar = Array.isArray(sle.toolbar) ? [...sle.toolbar] : [];

  const baseTools = currentToolbar
    .map((tool) => {
      if (props.draggable && tool.command == "tlb-move") return tool;
      if (!props.draggable && tool.command == "tlb-move") return null;
      return tool;
    })
    .filter(Boolean);

  if (props.draggable && !baseTools.find((tb) => tb.command == "tlb-move")) {
    baseTools.unshift(moveTool);
  }

  const originalSet = sle.set;

  const setToolbarSilently = (toolbarValue) => {
    return originalSet.call(sle, { toolbar: toolbarValue }, { silent: true });
  };

  setToolbarSilently(baseTools);

  // ---------------------------------------------------------------------------
  // FAST TOOLBAR
  // ---------------------------------------------------------------------------
  // The extra tools (symbol editor, mount, motion, templates...) used to be
  // built in chunks of three per animation frame, and the toolbar was only
  // rendered AFTER all of them - so the toolbar was invisible for ~4 frames
  // (and the whole work was on the critical path of the selection).
  //
  // Now the toolbar is rendered IMMEDIATELY with the tools the component
  // already has, and it is rendered again when the extra tools are ready.
  // The user sees a toolbar right away, the extra buttons appear a tick
  // later.
  if (editor.getSelected() === sle) {
    renderToolbar(editor);
  }

  sle.set = function (key, value, opts) {
    try {
      if (typeof key === "string" && key === "toolbar") {
        return setToolbarSilently(value);
      }

      if (key && typeof key === "object" && "toolbar" in key) {
        return setToolbarSilently(key.toolbar);
      }
    } catch (error) {
      return originalSet.call(this, key, value, opts);
    }

    return originalSet.call(this, key, value, opts);
  };

  const tasks = [
    // cloneComponentTool,
    symbolCodeEditor,
    mountAppTool,
    unMountAppTool,
    runGsapMotionTool,
    killGsapMotionTool,
    createReusableCmpTool,
    createSymbolTool,
    titleTool,
    componentIconTool,
  ];

  let taskIndex = 0;
  let finished = false;

  const finish = (shouldRender) => {
    if (finished) return;
    finished = true;

    sle.set = originalSet;
    delete sle.__infToolbarInitializing;

    const finalTools = safe(
      () => (sle.get("toolbar") || []).filter(Boolean),
      baseTools,
    );

    safe(() => {
      // 🚀 SILENT WRITE: the toolbar is an editor UI property, not page
      // content. The old (loud) write fired "component:update" on EVERY
      // selection, and that event
      //   - dropped the whole component rules cache, so every property input
      //     of the style panel had to rebuild the rules of the component
      //     again (a full subtree walk + a CSS parse per attribute),
      //   - re-ran the notifier checks, which is what made the blue dot on
      //     the device icon blink.
      originalSet.call(sle, { toolbar: [...finalTools] }, { silent: true });
    });

    builtToolbars.set(sle, toolbarSignature(finalTools));

    if (shouldRender && editor.getSelected() === sle) {
      renderToolbar(editor);
    }
  };

  const runChunk = () => {
    if (editor.getSelected() !== sle) {
      finish(false);
      return;
    }

    if (taskIndex >= tasks.length) {
      finish(true);
      return;
    }

    const chunkSize = 3;

    for (let i = 0; i < chunkSize && taskIndex < tasks.length; i += 1) {
      const task = tasks[taskIndex];
      taskIndex += 1;

      safe(() => task(editor), undefined);
    }

    if (taskIndex < tasks.length) {
      requestAnimationFrame(runChunk);
    } else {
      finish(true);
    }
  };

  requestAnimationFrame(runChunk);
}

// export function initToolbar(editor, cmp) {
//   const sle = cmp || editor.getSelected();

//   if (!sle) {
//     console.error(`No element selected to init toolbar`);
//     return;
//   }

//   const moveTool = {
//     id: "MTU0NDc=",
//     command: "tlb-move",
//     label: `<svg viewBox="0 0 24 24">
//             <path fill="currentColor" d="M13,6V11H18V7.75L22.25,12L18,16.25V13H13V18H16.25L12,22.25L7.75,18H11V13H6V16.25L1.75,12L6,7.75V11H11V6H7.75L12,1.75L16.25,6H13Z"/>
//           </svg>`,
//     attributes: {
//       class: "gjs-no-touch-actions",
//       draggable: true,
//     },
//   };

//   const props = sle.props();

//   const currentToolbar = Array.isArray(sle.toolbar) ? [...sle.toolbar] : [];

//   const newTools = currentToolbar
//     .map((tool) => {
//       if (props.draggable && tool.command == "tlb-move") return tool;
//       if (!props.draggable && tool.command == "tlb-move") return null;
//       return tool;
//     })
//     .filter(Boolean);

//   if (
//     props.draggable &&
//     !newTools.find((tb) => tb.command == "tlb-move")
//   ) {
//     newTools.unshift(moveTool);
//   }

//   const originalSet = sle.set;

//   const setToolbarSilently = (toolbarValue) => {
//     try {
//       return originalSet.call(
//         sle,
//         { toolbar: toolbarValue },
//         { silent: true }
//       );
//     } catch (error) {
//       return originalSet.call(sle, { toolbar: toolbarValue });
//     }
//   };

//   // Apply base toolbar silently so the next tool helpers can read it.
//   setToolbarSilently(newTools);

//   // Temporarily patch set so every addItemInToolBarForEditor updates
//   // the model state without triggering 8 heavy toolbar rebuilds.
//   sle.set = function (key, value, opts) {
//     try {
//       if (typeof key === "string" && key === "toolbar") {
//         return setToolbarSilently(value);
//       }

//       if (key && typeof key === "object" && "toolbar" in key) {
//         return setToolbarSilently(key.toolbar);
//       }
//     } catch (error) {
//       return originalSet.call(this, key, value, opts);
//     }

//     return originalSet.call(this, key, value, opts);
//   };

//   try {
//     symbolCodeEditor(editor);

//     mountAppTool(editor);
//     unMountAppTool(editor);

//     runGsapMotionTool(editor);
//     killGsapMotionTool(editor);

//     createReusableCmpTool(editor);
//     createSymbolTool(editor);

//     titleTool(editor);
//     componentIconTool(editor);
//   } finally {
//     sle.set = originalSet;
//   }

//   let finalTools = newTools;

//   try {
//     finalTools = (sle.get("toolbar") || []).filter(Boolean);
//   } catch (error) {
//     finalTools = newTools;
//   }

//   // One real update at the end.
//   try {
//     originalSet.call(sle, { toolbar: [...finalTools] });
//   } catch (error) {
//     originalSet.call(sle, { toolbar: finalTools });
//   }

//   renderToolbar(editor);
// }

// export function initToolbar(editor, cmp) {
//   const sle = cmp || editor.getSelected();
//   if (!sle) {
//     console.error(`No element selected to init toolbar`);
//     return;
//   }

//   const moveTool = {
//     id: "MTU0NDc=",
//     command: "tlb-move",
//     label: `<svg viewBox="0 0 24 24">
//             <path fill="currentColor" d="M13,6V11H18V7.75L22.25,12L18,16.25V13H13V18H16.25L12,22.25L7.75,18H11V13H6V16.25L1.75,12L6,7.75V11H11V6H7.75L12,1.75L16.25,6H13Z"/>
//           </svg>`,
//     attributes: {
//       class: "gjs-toolbar-item gjs-no-touch-actions",
//       draggable: true,
//     },
//   };

//   const props = sle.props();

//   // Optimize toolbar filtering
//   const newTools = [];
//   const hasMoveTool = props.draggable;

//   sle.toolbar.forEach((tool) => {
//     if (tool.command === "tlb-move") {
//       if (hasMoveTool) newTools.push(tool);
//     } else {
//       newTools.push(tool);
//     }
//   });

//   if (hasMoveTool && !newTools.some((tb) => tb.command === "tlb-move")) {
//     newTools.unshift(moveTool);
//   }

//   sle.set({ toolbar: newTools });

//   // Batch tool initialization
//   symbolCodeEditor(editor);
//   mountAppTool(editor);
//   unMountAppTool(editor);
//   runGsapMotionTool(editor);
//   killGsapMotionTool(editor);
//   createReusableCmpTool(editor);
//   createSymbolTool(editor);
//   titleTool(editor);
//   componentIconTool(editor);

//   // Render toolbar
//   renderToolbar(editor);
// }

// export function initToolbar(editor, cmp) {
//   const sle = cmp || editor.getSelected();
//   if (!sle) {
//     console.error(`No element selected to init toolbar`);
//     return;
//   }
//   const moveTool = {
//     id: "MTU0NDc=",
//     command: "tlb-move",
//     label: `<svg viewBox="0 0 24 24">
//             <path fill="currentColor" d="M13,6V11H18V7.75L22.25,12L18,16.25V13H13V18H16.25L12,22.25L7.75,18H11V13H6V16.25L1.75,12L6,7.75V11H11V6H7.75L12,1.75L16.25,6H13Z"/>
//           </svg>`,
//     attributes: {
//       class: "gjs-no-touch-actions",
//       draggable: true,
//     },
//   };

//   const props = sle.props();
//   const newTools = sle.toolbar
//     .map((tool) => {
//       if (props.draggable && tool.command == "tlb-move") return tool;
//       if (!props.draggable && tool.command == "tlb-move") return null;

//       return tool;
//     })
//     .filter(Boolean);

//   if (props.draggable && !newTools.find((tb) => tb.command == "tlb-move")) {
//     newTools.unshift(moveTool);
//   }

//   // --- NEW: ADD ICON AND TITLE AS TOOLBAR ITEMS ---
//   // const iconTool = {
//   //   id: "icon-toolbar-item",
//   //   attributes: { class: "gjs-toolbar-item gjs-toolbar-title-icon" },
//   //   label: sle.getIcon() || "", // GrapesJS natively renders this HTML
//   //   command: "", // Empty command makes it display-only
//   // };

//   // const titleTool = {
//   //   id: "title-toolbar-item",
//   //   attributes: { class: "gjs-toolbar-item gjs-toolbar-title-text" },
//   //   label: `<span style="pointer-events: none; font-weight: bold;">${sle.getName() || "Component"}</span>`,
//   //   command: "",
//   // };

//   // const toolsAfterUpdate = newTools;

//   // const toolsAfterUpdateWithNews = [iconTool, titleTool, ...toolsAfterUpdate];

//   // const toolsAfterUpdateFilterd = [
//   //   ...new Map(
//   //     toolsAfterUpdateWithNews.map((tool) => [tool.id, tool]),
//   //   ).values(),
//   // ];

//   // sle.set({
//   //   toolbar: toolsAfterUpdateFilterd,
//   // });

//   sle.set({
//     toolbar: newTools,
//   });

//   symbolCodeEditor(editor);

//   mountAppTool(editor);
//   unMountAppTool(editor);

//   runGsapMotionTool(editor);
//   killGsapMotionTool(editor);

//   createReusableCmpTool(editor);
//   createSymbolTool(editor);

//   titleTool(editor);
//   componentIconTool(editor);

//   // requestAnimationFrame(() => {
//   // });
//   renderToolbar(editor);
// }

//==================start toolbar handler=========================

//==================end toolbar handler===========================

export function getCloneArray(array = []) {
  return [...array];
}

/**
 *
 * @param {string} str
 * @returns {object | null}
 */
export function evalObject(str) {
  try {
    const rgx = /\w+(\s+)?\:|\{|\}/gi;
    // str=str.replaceAll(rgx)
    const splited = str.replaceAll(rgx, "").split(",");
    splited.forEach((val) => {
      // console.log(`"${val}"`, val);

      str = str.replaceAll(val.trim(), `"${val}"`.trim());
    });
    // console.log("3agaby : ", str, splited);
    return new Function(`
      return ${str}`)();
  } catch (error) {
    console.warn("Error evaluating the string to object:", error.message);
    return null;
  }
}

// console.log("evooooo : ", evalObject(`{ me: 'hello' + me }`));

export function objectToString(obj) {
  const stringify = (value) => {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "string") return `${value}`; // Wrap strings in quotes
    if (typeof value === "number" || typeof value === "boolean")
      return String(value); // Numbers and booleans
    if (Array.isArray(value)) {
      // Handle arrays
      return `[${value.map(stringify).join(", ")}]`;
    }
    if (typeof value === "object") {
      // Handle objects
      const entries = Object.entries(value)
        .map(([key, val]) => `${key}: ${stringify(val)}`)
        .join(", ");
      return `{ ${entries} }`;
    }
    if (typeof value === "function") {
      // Handle functions (convert to their string representation)
      return value.toString();
    }
    return `"${String(value)}"`; // Fallback for other types
  };

  return stringify(obj);
}

// /**
//  *
//  * @param {string[]} array
//  * @param {string} query
//  * @param {boolean} ignoreLastSpace
//  * @returns
//  */
// export function advancedSearchSuggestions(array, query = "", ignoreLastSpace) {
//   // if (ignoreLastSpace && (!query || query.endsWith(" "))) return [];
//   if (!query) return array;
//   const lowerQuery = query.toLowerCase();

//   // Score a single item based on query
//   function score(item) {
//     const lowerItem = item.toLowerCase();
//     let queryIndex = 0;
//     let score = 0;

//     for (let i = 0; i < lowerItem.length; i++) {
//       if (lowerItem[i] === lowerQuery[queryIndex]) {
//         score += 10; // Matching characters get higher scores.
//         if (i === 0 || lowerItem[i - 1] === "_") {
//           score += 5; // Bonus for matching after a separator (e.g., `_`).
//         }
//         queryIndex++;
//         if (queryIndex >= lowerQuery.length) break;
//       } else {
//         score -= 1; // Penalize mismatched characters slightly.
//       }
//     }

//     return queryIndex === lowerQuery.length ? score : -Infinity; // Exclude items if query is not fully matched.
//   }

//   const suggestions = array
//     .map((item) => ({ item, score: score(item) })) // Score each item.
//     .filter(({ score }) => score > -Infinity) // Keep only items that matched the query.
//     .sort((a, b) => b.score - a.score) // Sort by descending score.
//     .map(({ item }) => item); // Return only the items.
//   // !suggestions.length && suggestions.push('No Items Founded...')
//   return suggestions;
// }

// /**
//  *
//  * @param {Array<string | object>} array - Array of strings or objects to search through
//  * @param {string} query - Search query
//  * @param {boolean} ignoreLastSpace - If true, ignore suggestions when query ends with a space
//  * @param {string|string[]} [targetKeys] - Optional keys to search in if array contains objects
//  * @returns {Array<string | object>} - Filtered and sorted suggestions
//  */
// export function advancedSearchSuggestions(
//   array,
//   query = "",
//   ignoreLastSpace,
//   targetKeys = null,
// ) {
//   if (!query) return array; // Return full array if no query
//   if (ignoreLastSpace && query.endsWith(" ")) return []; // Bail if ignoring trailing space
//   console.log("query : ", query);

//   const lowerQuery = query.toLowerCase();

//   // Score a single item based on query
//   function score(value) {
//     const lowerValue = value.toLowerCase();
//     let queryIndex = 0;
//     let score = 0;

//     for (let i = 0; i < lowerValue.length; i++) {
//       if (lowerValue[i] === lowerQuery[queryIndex]) {
//         score += 10; // Match bonus
//         if (i === 0 || lowerValue[i - 1] === "_") {
//           score += 5; // Start or separator bonus
//         }
//         queryIndex++;
//         if (queryIndex >= lowerQuery.length) break;
//       } else {
//         score -= 1; // Mismatch penalty
//       }
//     }

//     return queryIndex === lowerQuery.length ? score : -Infinity; // Must fully match query
//   }

//   // Handle both strings and objects
//   const scoredItems = array.map((item) => {
//     if (typeof item === "string") {
//       // String case: score directly
//       return { item, score: score(item) };
//     } else if (typeof item === "object" && targetKeys) {
//       // Object case: score based on targetKeys
//       const keys = Array.isArray(targetKeys) ? targetKeys : [targetKeys];
//       const scores = keys
//         .filter((key) => item[key] && typeof item[key] === "string") // Only valid string keys
//         .map((key) => score(item[key]));
//       const maxScore = Math.max(...scores, -Infinity); // Best score across keys
//       return { item, score: maxScore };
//     }
//     return { item, score: -Infinity }; // Invalid item type or no keys
//   });

//   const suggestions = scoredItems
//     .filter(({ score }) => score > -Infinity) // Keep matches
//     .sort((a, b) => b.score - a.score) // Sort by score
//     .map(({ item }) => item); // Extract items

//   return suggestions.length ? suggestions : array; // Return array if no matches
// }

const fuseCache = new WeakMap();

export function advancedSearchSuggestions(
  array,
  query = "",
  ignoreLastSpace,
  targetKeys = null,
) {
  if (!query) return array;
  if (ignoreLastSpace && query.endsWith(" ")) return [];

  const lowerQuery = query.toLowerCase();
  const queryLen = lowerQuery.length;
  const results = [];

  // V8 Optimization: Standard for-loop is faster than .map/.filter for large arrays
  for (let i = 0; i < array.length; i++) {
    const item = array[i];
    let values = [];

    if (typeof item === "string") {
      values.push(item);
    } else if (typeof item === "object" && item !== null && targetKeys) {
      const keys = Array.isArray(targetKeys) ? targetKeys : [targetKeys];
      for (let k = 0; k < keys.length; k++) {
        const val = item[keys[k]];
        if (typeof val === "string") values.push(val);
      }
    }

    let bestScore = -Infinity;

    for (let v = 0; v < values.length; v++) {
      const lowerValue = values[v].toLowerCase();
      let qIdx = 0;
      let score = 0;

      for (let j = 0; j < lowerValue.length; j++) {
        if (lowerValue[j] === lowerQuery[qIdx]) {
          score += 10; // Match bonus
          // ✅ CRITICAL FIX: Added Hyphen (-) bonus!
          // Your original code only checked for underscores (_).
          // "gap-2" has a hyphen, so "2" wasn't getting the separator bonus!
          if (
            j === 0 ||
            lowerValue[j - 1] === "_" ||
            lowerValue[j - 1] === "-"
          ) {
            score += 5;
          }
          qIdx++;
          if (qIdx >= queryLen) break;
        } else {
          score -= 1; // Mismatch penalty
        }
      }

      if (qIdx === queryLen && score > bestScore) {
        bestScore = score;
      }
    }

    if (bestScore > -Infinity) {
      results.push({ item, score: bestScore });
    }
  }

  if (results.length === 0) return array;

  results.sort((a, b) => b.score - a.score);
  return results.map((r) => r.item);
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
export function getCurrentMediaDevice(editor) {
  if (!editor) return;

  const desktopDevices = ["desktop", "DESKTOP", "Desktop"];
  // console.log(desktopDevices.findIndex((value) => value == editor.getDevice()));

  const targetWidth = editor.Devices.get(editor.getDevice()).attributes
    .widthMedia;

  const Media =
    desktopDevices.findIndex((value) => value == editor.getDevice()) == -1
      ? {
          atRuleType: "media",
          atRuleParams: `(${editor.getConfig().mediaCondition}: ${
            isPlainObject(targetWidth) ? targetWidth.widthMedia : targetWidth
          })`,
        }
      : {};

  // const Media = {

  // }

  return Media;
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
// `reorderCss` re-serializes, minifies, re-parses and resets the whole
// CssComposer. It is also called on every device switch, even though
// switching a device does not change the CSS. Remember the last input and
// skip the expensive work when the stylesheet did not change. This removes
// the big synchronous hitch on device switches (and while the CSS is being
// re-serialized/parsed the click/hover/outline cannot paint).
let __lastReorderCssKey = null;

export function reorderCss(editor, _css = "", restructure = false) {
  const css = editor.CssComposer;
  const sourceCss =
    _css ||
    editor.getCss({
      avoidProtected: true,
      keepUnusedStyles: true,
    });

  const cacheKey = `${restructure ? 1 : 0}|${sourceCss}`;
  if (cacheKey === __lastReorderCssKey) return;
  __lastReorderCssKey = cacheKey;

  const cssCode = minify(
    `
        ${sourceCss}
          `,
    { restructure },
  ).css;

  const rules = editor.Parser.parserCss.parse(cssCode);
  const seen = new Set();
  const unique = [];
  // const rulesCp = css.getAll().toArray();

  for (const item of rules) {
    const key = JSON.stringify(item); // unique signature

    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  // const media = [];
  // const othersRules = [];

  // rules
  //   .sort((a, b) => {
  //     const aAt = a.getAtRule?.() || "";
  //     const bAt = b.getAtRule?.() || "";
  //     console.log("aAt", aAt, "bAt", bAt);

  //     const aNum = parseFloat(aAt.match(/\d+/)?.[0]) ?? Infinity;
  //     const bNum = parseFloat(bAt.match(/\d+/)?.[0]) ?? Infinity;
  //     // return bNum - aNum; // desktop first
  //     return aNum - bNum; // desktop first
  //   })
  //   .filter((rule) =>
  //     Boolean(Object.keys(rule?.attributes?.style || {}).length)
  //   )
  //   .forEach((rule) => {
  //     if (
  //       rule?.attributes?.atRuleType &&
  //       rule?.attributes?.atRuleType == "media"
  //     ) {
  //       media.push(rule);
  //     } else {
  //       othersRules.push(rule);
  //     }
  //   });

  // // .reverse()
  // const newRules = [...othersRules, ...media.reverse()];
  // console.log("new rules : ", newRules);

  // css.getAll().reset(newRules);
  css.getAll().reset(unique);
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
export function getMediaBreakpoint(editor) {
  const currentDeviceName = editor.getDevice();
  if (currentDeviceName == "desktop") return "";
  const currentDevice = editor.Devices.get(currentDeviceName);
  return parseFloat(currentDevice.attributes.widthMedia) || "";
}

export const replaceLastWord = (
  string = "",
  newValue = "",
  ignoreCurlyBrackets = false,
) => {
  const arrOfString = string.split(" ");
  const lastIndex = arrOfString.length - 1;

  arrOfString[lastIndex] = ignoreCurlyBrackets ? newValue : `\$\{${newValue}\}`;

  return arrOfString.join(" ");

  // if (arrOfString.length == 1) {
  //   console.log(
  //     "lenfthooo : ",
  //     arrOfString.length,
  //     string.replace(string, newValue)
  //   );

  //   return string.replace(string, newValue);
  // }

  // const mappedArrOfString = arrOfString
  //   .map((str, i) => {
  //     if (i + 1 == arrOfString.length) {
  //       return str.replace(str, newValue);
  //     } else {
  //       return str;
  //     }
  //   })
  //   .join(" ");
  // return mappedArrOfString;
};

export function extractRulesById(cssText, selector) {
  // Regex specifically to find rules containing the ID selector
  const idRegex = new RegExp(`(${selector}[^{}]*{[^{}]*})`, "g");
  const matches = cssText.match(idRegex) || [];
  return matches.map((rule) => rule.trim());
}

export function extractRulesBySelector(cssText, selector) {
  // Escape special characters in the selector for regex
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Create a regex based on the type of selector
  const regex = new RegExp(`(${escapedSelector}\\s*{[^{}]*})`, "g");

  // Match and return the results
  const matches = cssText.match(regex) || [];
  return matches.map((rule) => rule.trim());
}

// export function extractRulesByIdWithDetails(cssText, selector) {
//   // Escape the selector for use in a regex
//   const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

//   // Regex to match rules containing the ID selector or attribute selector with optional states
//   const selectorRegex = new RegExp(
//     `(${escapedSelector}|\\[${escapedSelector}\\s*=\\s*"[^"]*"\\])` +
//       `(:{1,2}[a-zA-Z-]+)*\\s*{[^{}]*}`,
//     "g",
//   );

//   const atRuleRegex =
//     /@(media|supports|keyframes|font-face|import|page|namespace|charset|document|viewport|counter-style|property)\s*([^{]*)/gi;

//   const details = [];

//   let match;
//   while ((match = selectorRegex.exec(cssText)) !== null) {
//     const rule = match[0];
//     const ruleStart = match.index;

//     // Extract states (e.g., :hover, ::before)
//     const stateMatches = rule.match(
//       new RegExp(
//         `(${escapedSelector}|\\[${escapedSelector}\\s*=\\s*"[^"]*"\\])` +
//           `((:{1,2}[a-zA-Z-]+)+)`,
//       ),
//     );
//     const states = stateMatches ? stateMatches[2] : null;

//     // Create states as an array
//     const statesAsArray = states ? states.match(/:{1,2}[a-zA-Z-]+/g) : [];

//     // Look backwards to find the nearest @rule before this rule
//     const beforeText = cssText.substring(0, ruleStart);
//     let atRuleMatch;
//     let atRuleType = null;
//     let atRuleParams = null;

//     while ((atRuleMatch = atRuleRegex.exec(beforeText)) !== null) {
//       atRuleType = atRuleMatch[1];
//       atRuleParams = atRuleMatch[2]?.trim();
//     }

//     const styles = {};
//     const matching = rule
//       .trim()
//       .split(/\n|\n+|\s|\s+/gi)
//       .join("")
//       .match(/\{.+\}/gi)
//       .join("")
//       .replaceAll(/\{|\}/gi, "")
//       .split(";")
//       .filter((mt) => mt)
//       .map((style) => {
//         return style.split(":").filter((st) => st);
//       })
//       .forEach(([key, value]) => {
//         styles[key] = value;
//       });
//     matching;

//     const fullRule = atRuleType
//       ? css`
//           @${atRuleType} ${atRuleParams} {
//             ${rule}
//           }
//         `
//       : null;

//     details.push({
//       id: uniqueID() + random(10),
//       rule: rule.trim(),
//       fullRule,
//       styles: styles,
//       states: states || null,
//       statesAsArray,
//       atRuleType: atRuleType || null,
//       atRuleParams: atRuleParams || null,
//     });
//   }

//   return details;
// }

export function generateBeautifulHexColor(includeOpacity = false, opacity = 1) {
  // Ensure opacity is between 0 and 1
  opacity = Math.max(0, Math.min(opacity, 1));

  // Generate a random hue (0 - 360 degrees)
  const hue = Math.floor(Math.random() * 360);

  // Fixed saturation and lightness for vibrant and beautiful colors
  const saturation = 70; // 70%
  const lightness = 50; // 50%

  // Helper function to convert HSL to Hex
  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;

    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) =>
      Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));

    return `#${f(0).toString(16).padStart(2, "0")}${f(8)
      .toString(16)
      .padStart(2, "0")}${f(4).toString(16).padStart(2, "0")}`;
  }

  // Helper function to convert HSL to RGBA
  function hslToRgba(h, s, l, alpha) {
    s /= 100;
    l /= 100;

    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) =>
      Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));

    return `rgba(${f(0)}, ${f(8)}, ${f(4)}, ${alpha})`;
  }

  // Generate and return the color
  return includeOpacity
    ? hslToRgba(hue, saturation, lightness, opacity)
    : hslToHex(hue, saturation, lightness);
}

/**
 *
 * @param {string} css
 * @param {import('grapesjs').Component} parentEl
 * @returns
 */
export const extractChildsRules = (css = "", parentEl) => {
  const elRules = {};
  parentEl.find("*").forEach((el) => {
    const elClassName = el.getAttributes()[inf_class_name];
    if (!elClassName) return;
    elRules[elClassName] = extractRulesById(css, `.${elClassName}`);
  });
  return elRules;
};

/**
 *
 * @param {string} css
 * @param {import('grapesjs').Component} parentEl
 * @returns
 */
export function extractAllRulesWithChildRules(css = "", parentEl) {
  const parentClassName = parentEl.getAttributes()[inf_class_name];
  const parentRules = extractRulesById(css, `.${parentClassName}`);
  const childRules = extractChildsRules(css, parentEl);

  return {
    asObject: {
      parent: parentRules,
      childs: childRules,
    },
    asString: `${parentRules.join("\n")}\n${Object.values(childRules)
      .map((rules) => rules.join("\n"))
      .join("\n")}}`,
  };
}

/**
 *
 * @param {import('grapesjs').Component} cmp
 */
export function isDynamicComponent(cmp) {
  let isDynamic = false;
  const type = cmp.get("type").toLowerCase();
  if (type == dynamic_container) {
    isDynamic = true;
    return isDynamic;
  }

  cmp.parents().forEach((parent) => {
    if (parent.get("type").toLowerCase() == dynamic_container) {
      isDynamic = true;
    }
  });
  return isDynamic;
}

export function stringifyKeyframes(keyframe) {
  // Start with the @keyframes name
  let css = `@keyframes ${keyframe.name} {\n`;

  // Loop through each keyframe step
  keyframe.values.forEach(({ percentage, styles }) => {
    // Add percentage and start a new block
    css += `  ${percentage}% { `;

    // Add each style rule
    for (const [property, value] of Object.entries(styles)) {
      css += `${property}: ${value}; `;
    }

    // Close the block
    css += `}\n`;
  });

  // Close the @keyframes
  css += `}`;
  return css;
}

export function extractKeyframesAsCSSString(keyframesString) {
  const keyframePattern = /(\d+%)\s*\{([^\}]*)\}/g;
  let result = "";

  let match;
  while ((match = keyframePattern.exec(keyframesString)) !== null) {
    const percentage = match[1].trim();
    const styles = match[2].trim().replace(/\s+/g, " ");
    result += `${percentage} { ${styles} } `;
  }

  return result.trim();
}

export const getWindowBuiltInClasses = () => {
  const builtInClasses = Object.getOwnPropertyNames(window).filter((key) => {
    try {
      const item = window[key];
      return (
        typeof item === "function" &&
        item.prototype &&
        key[0].toUpperCase() === key[0]
      );
    } catch (e) {
      // Ignore properties we don't have access to
      return false;
    }
  });

  return builtInClasses;
};

export const getDocumentBuiltInClasses = () => {
  const documentKeys = [];

  for (let key in document) {
    documentKeys.push(key);
  }
  return documentKeys;
};

export const getArrayProps = () => {
  const arrayFunctions = Object.getOwnPropertyNames(Array.prototype).filter(
    (key) => {
      return typeof Array.prototype[key] === "function";
    },
  );

  return arrayFunctions;
};

export function getAllStandardCSSProperties() {
  // Create a temporary element
  const tempElement = document.createElement("div");

  // Collect all properties
  const supportedProperties = [];
  for (let property in tempElement.style) {
    // Include only non-prefixed properties
    if (
      !property.startsWith("webkit") &&
      !property.startsWith("moz") &&
      !property.startsWith("ms") &&
      !property.startsWith("o")
    ) {
      supportedProperties.push(property);
    }
  }

  // Sort and return
  return supportedProperties.sort();
}

export function getAllCssProperties() {
  // Create a dummy element to retrieve the styles
  const element = document.createElement("div");
  document.body.appendChild(element); // Append it to the DOM to access computed styles

  // Get the computed styles for the element
  const computedStyles = window.getComputedStyle(element);

  // Create an array of all properties
  const cssProperties = [];

  // Iterate over all the computed style properties
  for (let i = 0; i < computedStyles.length; i++) {
    const prop = computedStyles[i];
    // Convert from kebab-case to camelCase
    const camelCaseProp = prop.replace(/-([a-z])/g, (match, letter) =>
      letter.toUpperCase(),
    );
    cssProperties.push(camelCaseProp);
  }

  // Clean up by removing the dummy element
  document.body.removeChild(element);

  return cssProperties;
}

function transformJSONObjToHSObject(
  object = "{}",
  removeCurlyBrackets = false,
) {
  let hsObject = ``;
  const buildParams = JSON.parse(object || "{}");
  const keys = Object.keys(buildParams);
  keys.forEach((key, i) => {
    hsObject += `${key} : ${buildParams[key]} ${
      i == keys.length - 1 ? "" : ","
    }`;
  });
  return removeCurlyBrackets ? hsObject : `{${hsObject}}`;
}

/**
 *
 * @param {import('@/helpers/types').CMD[]} cmds
 */
export function buildScriptFromCmds(cmds) {
  const clone = structuredClone(cmds);

  let script = `init `;

  clone.forEach((key, i) => {
    clone[i].params.forEach((param) => {
      if (!clone[i].params.length) return;

      if (!param.value && !param.required) {
        clone[i].cmd = clone[i].cmd.replaceAll(`{${param.name}}`, "");
        return;
      }

      if (param.type == "object" && !param.removeCurlyBrackets) {
        const hsObject = transformJSONObjToHSObject(param.value);
        // let params = ``;
        // const buildParams = JSON.parse(param.value || '{}');
        // Object.keys(buildParams).forEach(key=>{
        //   params+= `${key} : ${buildParams[key]},`
        // })
        clone[i].cmd = clone[i].cmd.replaceAll(`{${param.name}}`, hsObject);
        // .replaceAll(/\{|\}/gi,'');
        return;
      }

      if (param.type == "object" && param.removeCurlyBrackets) {
        const hsObject = transformJSONObjToHSObject(param.value, true);

        // let params = ``;
        // const buildParams = JSON.parse(param.value || '{}');
        // Object.keys(buildParams).forEach(key=>{
        //   params+= `${key} : ${buildParams[key]},`
        // })
        clone[i].cmd = clone[i].cmd.replaceAll(`{${param.name}}`, hsObject);
        // .replaceAll(/\{|\}/gi,'');
        return;
      }

      clone[i].cmd = clone[i].cmd.replaceAll(
        `{${param.name}}`,
        param.value || "",
      );
    });

    clone[i].cmd = clone[i].cmd
      .replace(`{option}`, clone[i].optionValue)
      .replaceAll("[object Object]", "{}");

    script +=
      clone[i].cmd +
      (!clone[i].starter && i != clone.length - 1 ? " then \n " : " "); //+ (i == clone.length - 1 ? "" : "\n then \n");
  });

  return script;
}

/**
 *
 * @param {import('@/helpers/types').CMD[]} cmds
 */
export function parseCmds(cmds) {
  const script = buildScriptFromCmds(cmds);
  const vars = {};
  script
    .match(/set(\s+)?(\$|\:)\w+(\s+)?to(\s+)?(\'|\`|\")?\w+(\'|\`|\")?|/gi)
    .filter((item) => item)
    .forEach((item) => {
      const keyV = item.split(" ").filter((item2) => {
        if (item2.toLowerCase() == "set" || item2.toLowerCase() == "to") return;
        else return item;
      });

      vars[keyV[0].trim()] = keyV[1].trim();
    });

  const params = script
    .match(/\w+\((\w+(,)?)+\)|/gi)
    .filter((item) => item)
    .map((item) =>
      item
        .split(/\w+(\s+)?\(|\)/gi)
        .join("")
        .split(","),
    );

  const objectskeys = {};

  (script || "")
    .match(
      /set(\s+)?(\$|\:)\w+(\s+)?to(\s+)?\{(?:[^{}]|{(?:[^{}]|{[^{}]*})*})*}|/g,
    )
    .map((val) => val.replaceAll(/set/gi, ""))
    .filter((item) => item)
    .forEach((obj) => {
      if (!obj) return;
      // const vObj = [];
      // const evaluatedObj = evalObject(obj) | {};
      // Object.keys(evaluatedObj).forEach((key) => vObj.push(key));
      // return vObj;
      const keyV = obj.split("to").filter((txt) => txt);
      objectskeys[keyV[0].trim()] = keyV[1].trim();
    });
  const objectsRgx = /set(\s+)?(\$|\:)\w+(\s+)?to(\s+)?\{.+\}|/gi;
  const val = (script || "")
    .split("\n")
    .join(" ")
    .match(objectsRgx)
    .filter((item) => item);

  Object.keys(objectskeys).forEach((key) => {
    objectskeys[key] = evalObject(objectskeys[key]);
  });

  const forIndexes =
    script
      ?.match?.(/index\s+\w+(\s+)?/gi)
      ?.map((item) => item.replace("index", ""))
      .filter(Boolean) || [];
  console.log(
    "for indexes",
    forIndexes,
    script,
    script?.match(/index\s+\w+(\s+)?/gi),
  );

  // script?.match?.(/index\s+\w+(\s+)?/ig)?.map(item=>item.replace('index'))

  return {
    vars,
    params,
    objectskeys,
    forIndexes,
  };
}

/**
 *
 * @param {import('@/helpers/types').RestAPIModel[]} restModels
 * @param {string} valueToView
 * @returns
 */
export function viewDynamicContent(restModels = [], valueToView = "") {
  try {
    const restModelsContext = restModels
      .map((model) => `var \$${model.varName} = ${model.response}`)
      .join("\n\n");

    valueToView = valueToView.replaceAll(/\[\w+\]/gi, (value) => {
      return value.replaceAll(/\w+/gi, "0");
    });
    valueToView =
      valueToView.startsWith("`") && valueToView.endsWith("`")
        ? valueToView
        : `\`${valueToView}\``;

    if (!restModelsContext) return "";
    const view = new Function(
      `${restModelsContext}\n\n return ${valueToView}`,
    )();
    return view;
  } catch (error) {
    console.error(error);
    return "";
  }
}

/**
 *
 * @param {import('@/helpers/types').CMD[]} cmds
 */
export function parseCmdsFromCMDS(cmds) {
  const vars = {},
    params = [],
    classes = {},
    forVars = {},
    forIndexes = [];

  cmds.forEach((cmd, i) => {
    cmd.params.forEach((param, x) => {
      if (param.role == "varName") {
        vars[param.value] = null;
      }
    });
  });
}

export function flattenObject(arr, prefixVar = "", separator = ".") {
  const schema = {};

  function traverse(obj, prefix = "") {
    if (obj === null || obj === undefined) {
      schema[prefix || prefixVar] = obj;
      return;
    }

    if (typeof obj === "object" && !Array.isArray(obj)) {
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          const fullPath = prefix
            ? `${prefix}${separator}${key}`
            : `${prefixVar}${separator}${key}`;
          if (
            typeof obj[key] === "object" &&
            obj[key] !== null &&
            !Array.isArray(obj[key])
          ) {
            traverse(obj[key], fullPath);
          } else {
            schema[fullPath] = obj[key]; // Last value overwrites previous
          }
        }
      }
    }
  }

  if (Array.isArray(arr)) {
    arr.forEach((obj) => traverse(obj));
  } else if (typeof arr === "object") {
    traverse(arr);
  }

  return schema;
}

// export function flatResponse(response, varName) {
//   return flatten(
//     { [varName]: response },
//     {
//       transformKey(key) {
//         return typeof +key == "number" && !Number.isNaN(+key) ? `[index]` : key;
//       },
//       maxDepth: Infinity,
//     }
//   );
// }

export function parseDynamicContent(content = "", dKeyV = {}) {
  let newContent = content;
  for (const key in dKeyV) {
    newContent = newContent.replaceAll(`\${${key}}`, dKeyV[key]);
  }
  return newContent;
}

export const getModelResAndKeys = (models = restModelType) => {
  let keys = [];
  let res = {};
  // modelsName.forEach((model) => {
  //   const currentModel = restModels.filter((md) => md.name == model)[0];
  //   const modelRes = flattenObject(
  //     JSON.parse(currentModel.response),
  //     currentModel.varName
  //   );
  //   keys = keys.concat(Object.keys(modelRes));
  //   res = { ...res, ...modelRes };
  // });
  models.forEach((model) => {
    // console.log();

    // const modelRes = flattenObject(
    //   model?.response ? JSON.parse(model.response) : {},
    //   model.varName
    // );

    const modelRes = flatResponse(
      JSON.parse(model?.response || "{}"),
      model.varName,
    );
    keys = keys.concat(Object.keys(modelRes));
    res = { ...res, ...modelRes };
  });
  return { keys, res };
};

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('@/helpers/types').ProjectData} currentprojectData
 * @param {(previousProjectData : import('@/helpers/types').ProjectData )=>import('@/helpers/types').ProjectData} projectData
 */
export function storeProjectData(
  editor,
  projectData = (previousProjectData) => {},
) {
  editor.Storage.store({
    ...editor.getProjectData(),
    ...projectData({
      ...editor.getProjectData(),
      ...structuredClone(projectDataType),
    }),
  });
}

export function jsToDataURL(jsCode) {
  // Encode the JavaScript code as a URI component
  const encodedJS = encodeURIComponent(jsCode);

  // Create a Data URL with the MIME type `application/javascript`
  const dataURL = `data:application/javascript;charset=utf-8,${encodedJS}`;

  return dataURL;
}

export function cssToDataURL(cssText) {
  const base64Css = btoa(unescape(encodeURIComponent(cssText)));
  return `data:text/css;base64,${base64Css}`;
}

export function transformToJSX(htmlString) {
  // Parse the input HTML string
  return (
    htmlString
      .replace(
        /<(\w+)/g,
        (_, tagName) => `<${tagName[0].toUpperCase()}${tagName.slice(1)}`,
      ) // Capitalize the tag name
      // .replace(/="([^"]*)"/g, (_, attrValue) => `=${attrValue}`) // Remove quotes around attribute values
      .replace(
        /<\/(\w+)/g,
        (_, tagName) => `</${tagName[0].toUpperCase()}${tagName.slice(1)}`,
      )
  ); // Close the tag with capitalized name
}

/**
 *
 * @param {import('grapesjs').Component} gjsCmp
 * @returns {{isSymbol:boolean , isChild:boolean , isMain : boolean, mainId:string, childId:string, symbol:import('grapesjs').Component , attrVal:string}}
 */
export function getInfinitelySymbolInfo(gjsCmp) {
  const output = {
    isSymbol: false,
    isChild: false,
    isMain: false,
    symbol: undefined,
    mainId: "",
    childId: "",
  };

  if (!gjsCmp) return output;
  const attrVal = gjsCmp.getAttributes()[inf_symbol_Id_attribute];
  const parentSymbol = gjsCmp
    .parents()
    .find((cmp) => cmp.getAttributes()[inf_symbol_Id_attribute]);
  if (attrVal) {
    output.isSymbol = true;
    output.symbol = gjsCmp;
    output.mainId = attrVal;
    output.isMain = true;
  } else if (parentSymbol) {
    output.isSymbol = true;
    output.isChild = true;
    output.symbol = parentSymbol;
    output.mainId = parentSymbol.getAttributes()[inf_symbol_Id_attribute];
    output.childId = gjsCmp.getAttributes()[inf_bridge_id];
    output.isMain = false;
  }
  return output;
}
export let initSymbolTimout;

/**
 *
 * @param {string} id
 * @param {import('grapesjs').Editor} editor
 */
export function initSymbol(id, editor) {
  /**
   *
   * @param {string} id
   * @param {import('grapesjs').Component} cmp
   * @param {string} newContent
   */
  const handler = (id = "", cmp, newContent = "") => {
    initSymbolTimout && clearTimeout(initSymbolTimout);
    initSymbolTimout = setTimeout(() => {
      if (!id || !newContent) return;
      const symbols = editor
        .getWrapper()
        .find(`[${inf_symbol_Id_attribute}="${id}"]`);
      const selectedCmp = editor.getSelected() || cmp;
      // selectedCmp.off("change:attributes", handler);
      const selectedSymbol = getInfinitelySymbolInfo(selectedCmp);
      const selectedProps = selectedCmp.props();

      if (!selectedSymbol.isSymbol) {
        console.log("not symbol : ");
        return;
      }
      symbols.forEach((symbol) => {
        if (
          symbol.toHTML({ withProps: true, keepInlineStyle: true }) ==
          selectedSymbol.symbol.toHTML({
            withProps: true,
            keepInlineStyle: true,
          })
        ) {
          console.log(
            "hhhhhaaaanddddlerrrr",
            // symbols,
            // symbol == selectedCmp.symbol,
            // symbol.getEl(),
            // selectedSymbol.symbol.getEl()
          );
          // return;
        } else {
          console.log(`replaaaaaaaaaaaaaaaaaaaaaaaaaace here`);
          const parsedNewContent = JSON.parse(newContent);

          const newSymbol = symbol.replaceWith(parsedNewContent, {})[0];
          // newSymbol.set({
          //   ...Object.fromEntries(
          //     editorComponentProps.map((prop) => [prop, selectedProps[prop]]),
          //   ),
          // });

          editorComponentProps.forEach((eProp) => {
            newSymbol.set(eProp, selectedProps[eProp]);
          });

          // editor
          //   .getWrapper()
          //   .find(`[${inf_symbol_Id_attribute}="${id}"]`)
          //   .forEach((cmp) => {
          //     cmp.set({ ...selectedProps });
          //   });

          console.log("Replaced");
          // symbol.replaceWith(regenerateSymbol(JSON.parse(newContent)));
          // symbol.set('content', regenerateSymbol(JSON.parse(newContent)));
        }
      });

      doInWordpress(() => {
        // wpWorkerCallbackMaker(
        //   offlineInstallerWorker,
        //   "writeFilesToOPFS",
        //   {
        //     files: [
        //       {
        //         path: defineRoot(`temp/symbols/${id}/html.json`),
        //         content: newContent,
        //       },
        //     ],
        //   },
        //   (props) => {
        //     console.log(
        //       "file writing response from functions.js symbols replacer (initSymbol) callback",
        //       props,
        //     );
        //     // editor.trigger("block:update");
        //   },
        // );
        if (!getProjectSettings().projectSettings.enable_auto_save) {
          queryClient.setQueryData(["inf_symbols"], (oldData) => {
            if (!oldData || !oldData.data) return oldData;
            return {
              ...oldData,
              data: oldData.data.map((sym) => {
                const symId = sym?.meta?.[inf_symbol_Id_attribute] || sym.id;
                if (symId == id) {
                  return {
                    ...sym,
                    meta: {
                      ...(sym.meta || {}),
                      inf_meta: {
                        ...(sym.meta?.inf_meta || {}),
                        before_save: {
                          ...(sym.meta?.inf_meta?.before_save || {}),
                          html: gjsComponentsToJSON(
                            selectedSymbol.symbol,
                            true,
                          ),
                        },
                      },
                    },
                  };
                }
                return sym;
              }),
            };
          });
          editor.trigger(InfinitelyEvents.blocks.restore_wp_symbols);
          // wpWorkerCallbackMaker(
          //   pageBuilderWorker,
          //   "wp_update_symbol",
          //   {
          //     projectId: getProjectId(),
          //     symbol_id: id,
          //     symbol_meta: {
          //       inf_meta: {
          //         before_save: {
          //           html: JSON.parse(newContent),
          //         },
          //       },
          //     },
          //   },
          //   (props) => {
          //     if (props.done) {
          //       editor.trigger(InfinitelyEvents.blocks.symbols_need_reload, {
          //         state: true,
          //       });
          //     }
          //   },
          // );
        }
        // editor.trigger(InfinitelyEvents.blocks.symbols_need_reload, {
        //   state: true,
        // });
      });
      // selectedCmp.on("change:attributes", (change)=>{
      //   console.log('change : ' , change);

      //   handler();
      // });

      window.propsTimeout && clearTimeout(window.propsTimeout);
      window.propsTimeout = null;
    }, 10);
  };

  window._symbol_handler &&
    editor.off(
      `${InfinitelyEvents.symbols.update}:${id}`,
      window._symbol_handler,
    );
  window._symbol_handler = handler;
  editor.on(`${InfinitelyEvents.symbols.update}:${id}`, window._symbol_handler);
}

/**
 *
 * @param {import('@/helpers/types').JSONComponent} cmp
 */
export function regenerateSymbol(cmp) {
  cmp.type != "textnode" && (cmp.attributes.id = uniqueID());
  if (cmp.components && Object.keys(cmp.components).length) {
    Object.keys(cmp.components).forEach((key) => {
      regenerateSymbol(cmp.components[key]);
    });
  }
  return cmp;
}
// {"background-image":{"fileName":"hero_endframe__cvklg0xk3w6e_large 2.png","media":{"atRuleType":"media","atRuleParams":"(max-width: 360px)"},"rule":".inf-MjgyOQ"}}
{
  /* <section
  data-gjs-highlightable="true"
  id="ixkz"
  data-gjs-type="default"
  draggable="true"
  inf-class-name="inf-MjgyOQ"
  inf-css-urls='{"background-image":{"fileName":"hero_endframe__cvklg0xk3w6e_large 2.png","media":{"atRuleType":"media","atRuleParams":"(max-width: 360px)"},"rule":".inf-MjgyOQ"}}'
  class="parent inf-MjgyOQ"
>
  <section
    data-gjs-highlightable="true"
    id="i421"
    data-gjs-type="dynamic container"
    draggable="true"
    x-data="{
posts : ['post-1' , 'post-2']

}"
    inf-class-name="inf-MjY4NA"
    class="dynamic-temp inf-MjY4NA"
  >
    <template
      data-gjs-highlightable="true"
      id="iuua"
      data-gjs-type="template"
      draggable="true"
      x-for="(post , i) in posts"
      x-text=""
      class="parent minh-60"
    ></template>
  </section>
</section>; */
}
/**
 *
 * @param {string} selector
 * @param {import('grapesjs').Component} cmp
 */
export function getCurrentSelector(selector, cmp) {
  if (!cmp) return "";
  const symbolInfo = getInfinitelySymbolInfo(cmp);
  let currentSelector;
  if (selector?.toString()) {
    console.log("selector", selector.toString());

    currentSelector = selector;
  }
  //  else if (symbolInfo.isSymbol && !symbolInfo.isChild) {
  //   currentSelector = `[${inf_symbol_Id_attribute}="${symbolInfo.mainId}"]`;
  // }
  // else if (symbolInfo.isSymbol && symbolInfo.isChild) {
  //   // const childId =
  //   //   cmp.getAttributes()[
  //   //     `[${inf_symbol_instance_Id_attribute}-${symbolInfo.mainId}]`
  //   //   ];
  //   // const uuid = uniqueID();
  //   // if (!childId) {
  //   //   cmp.addAttributes({
  //   //     [`${inf_symbol_instance_Id_attribute}-${symbolInfo.mainId}`]: uuid,
  //   //     [inf_bridge_id]: uuid,
  //   //   });
  //   // }
  //   currentSelector = `[${inf_symbol_instance_Id_attribute}-${symbolInfo.mainId.toLowerCase()}="${
  //     symbolInfo.childId
  //   }"]`;
  // }
  else {
    const newClassName = `inf-${uniqueID()}`;
    const infClassName = cmp.getAttributes()[inf_class_name];
    const classes = [...cmp.getClasses()];
    if (!infClassName) {
      // cmp.addAttributes({
      //   [inf_class_name]: newClassName,
      // });
      currentSelector = "";
      return currentSelector;
    }
    // !classes.some(cls=>cls.toLowerCase() == infClassName.toLowerCase()) && cmp.addClass(infClassName ? infClassName : newClassName);
    currentSelector = `.${infClassName}`;
    // currentSelector = `#${cmp.getId()}`;
    // console.log("else");
  }

  return currentSelector;
}

/**
 *
 * @returns {Promise<(import("@/helpers/types").Project & import("@/helpers/types").WpProject)}
 */
export async function getProjectData() {
  const projectId = +localStorage.getItem(current_project_id);
  return await db.projects.get(projectId);
}

/**
 *
 * @param {import('grapesjs').Component} component
 */
export function getDynamicComponent(component) {
  if (!component) return null;
  if (component.get("type").toLowerCase() == dynamic_container)
    return component;
  //==== Else
  return component
    .parents()
    .find((cmp) => cmp.get("type").toLowerCase() == dynamic_container);
}

/**
 *
 * @param {import('grapesjs').Component} component
 */
export function getDynamicComponentInfo(component) {
  /**
   * @type {{isDynamic:boolean , isChild:boolean , component:import('grapesjs').Component|null , id:string|null}}
   */
  const info = {
    isDynamic: false,
    isChild: false,
    component: null,
    id: null,
  };
  // const attr = component.getAttributes()[inf_dy ]
  if (component.get("type").toLowerCase() == dynamic_container)
    return component;
  //==== Else
  return component
    .parents()
    .find((cmp) => cmp.get("type").toLowerCase() == dynamic_container);
}

/**
 *
 */
export function getGlobalSettings() {
  /**
   * @type {import('@/helpers/types').GlobalSettings}
   */
  const globalSettings = JSON.parse(
    localStorage.getItem(global_settings) ||
      JSON.stringify({
        autoSave: true,
        saveDelay: 1000,
      }),
  );

  return {
    globalSettings,
    /**
     *
     * @param {import('@/helpers/types').GlobalSettings} newData
     */
    set(newData) {
      localStorage.setItem(
        global_settings,
        JSON.stringify({
          ...globalSettings,
          ...newData,
        }),
      );
    },
  };
}

export function setProjectSettings(settings, usePreviousValue = true) {
  const projectSettingsLS = settings || localStorage.getItem(project_settings);
  // if (
  //   Object.values(JSON.parse(projectSettingsLS || "{}")).toString() ==
  //   Object.values(projectSettingsType).toString()
  // )
  //   return;
  const news = {};
  let isChange = false;
  for (const key in projectSettingsType) {
    // if (!(key in news)) {
    // }
    const value = usePreviousValue
      ? isBoolean(JSON.parse(projectSettingsLS || "{}")?.[key])
        ? JSON.parse(projectSettingsLS || "{}")?.[key]
        : projectSettingsType[key]
      : false;

    news[key] = value;
    console.log(
      `storage setted key`,
      isBoolean(JSON.parse(projectSettingsLS || "{}")?.[key]),
      JSON.parse(projectSettingsLS || "{}")?.[key],
      key,
      news[key],
      projectSettingsType[key],
      value,
    );
    isChange = true;
  }

  if (isChange) {
    console.log(
      "No storage setted yet!",
      news,
      "settings passed is : ",
      settings,
    );
    localStorage.setItem(project_settings, JSON.stringify(news));
  }
}

/**
 *
 */
export function getProjectSettings() {
  // setProjectSettings();
  /**
   * @type {import('@/helpers/types').ProjectSetting}
   */
  const projectSettings = JSON.parse(
    localStorage.getItem(project_settings) ||
      JSON.stringify({
        ...projectSettingsType,
      }),
  );

  // console.log("project sttings , :", projectSettings);

  return {
    projectSettings,
    /**
     *
     * @param {import('@/helpers/types').ProjectSetting} newData
     */
    set(newData) {
      localStorage.setItem(
        project_settings,
        JSON.stringify({
          ...projectSettings,
          ...newData,
        }),
      );
    },
  };
}

/**
 *
 * @param {keyof import('@/helpers/types').ProjectSetting} prop
 * @param {(projectSettings :import('@/helpers/types').ProjectSetting, set:(newData : import('@/helpers/types').ProjectSetting))=>void} resolve
 * @param {(projectSettings :import('@/helpers/types').ProjectSetting, set:(newData : import('@/helpers/types').ProjectSetting))=>void} reject
 */
export function isProjectSettingPropTrue(
  prop,
  resolve = () => {},
  reject = () => {},
) {
  const projectSettings = getProjectSettings();
  if (projectSettings.projectSettings[prop]) {
    resolve(projectSettings.projectSettings, projectSettings.set);
  } else {
    reject(projectSettings.projectSettings, projectSettings.set);
  }
}

export function debounce(callback, delay) {
  let timer = null; // Explicitly set to null initially
  return function (...args) {
    if (timer) clearTimeout(timer); // Clear the existing timeout
    timer = setTimeout(() => {
      callback.apply(this, args); // Preserve `this` and pass arguments
    }, delay);
  };
}

export function getGlobalSymbolRuleInfo() {
  /**
   * @type {import('@/helpers/types').GlobalSymbolRule}
   */
  const globalSymbolRuleInfo = JSON.parse(
    sessionStorage.getItem(current_symbol_rule) || "{}",
  );

  return globalSymbolRuleInfo;
}

export function jsonToHtml(components) {
  if (!components) return "";

  // Ensure components is an array
  const componentArray = Array.isArray(components) ? components : [components];

  return componentArray
    .map((comp) => {
      const {
        tagName = "div",
        attributes = {},
        components = [],
        content = "",
        type,
      } = comp;

      // Convert attributes object to a string
      const attrString = Object.entries(attributes)
        .map(([key, value]) => `${key}="${value}"`)
        .join(" ");

      // Recursively process child components
      const childrenHtml = jsonToHtml(components);

      return type == "textnode"
        ? content
        : `<${tagName} ${attrString}>${content}${childrenHtml}</${tagName}>`;
    })
    .join("");
}

/**
 *
 * @param {import('@/helpers/types').TraitCallback} callback
 */
export function traitCallback(
  callback = ({ editor, newValue, oldValue, trait }) => {},
) {
  return callback;
}

/**
 *
 * @param {import('@/helpers/types').InfinitelyTrait[]} traits
 */
export function defineTraits(traits) {
  return traits;
}

export function defineFontFace({
  family,
  url,
  weight,
  style,
  display = "swap",
}) {
  const escapeCssString = (value = "") =>
    String(value)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\r/g, "\\A ")
      .replace(/\n/g, "\\A ");

  const families = Array.isArray(family) ? family : [family];
  return families
    .map((name) => {
      if (!name) return "";
      return css`
        @font-face {
          font-family: "${escapeCssString(name)}";
          src: ${url};
          font-display: ${display};
          ${weight ? `font-weight: ${weight};` : ""}
          ${style ? `font-style: ${style};` : ""}
        }
      `;
    })
    .filter(Boolean)
    .join("\n");
}

export function createFileURL(fileName = "", specificFolder) {
  return `infinitely/${specificFolder ? specificFolder : "assets"}/${fileName}`;
}

export async function parseInfinitelyURL(url = "", specificFolder) {
  const isValidUrl = jsURLRgx.test(url.trim()); //url.trim().toLowerCase().startsWith("infinitely/");
  const outPut = {
    isValidUrl,
    folder: "",
    fileName: "",
    blobUrl: "",
  };
  console.log(
    url,
    isValidUrl,
    url.trim().toLowerCase().startsWith("infinitely/"),
  );

  if (!isValidUrl) return outPut;
  const parsedUrl = url.split("/").slice(1);
  // .filter((item) => item.toLowerCase() != "infinitely");
  const folderName = parsedUrl[0];
  const fileName = parsedUrl[1];
  const projectData = await await getProjectData();
  const assets =
    projectData[
      // `${specificFolder ? specificFolder : "assets"}`
      `${folderName}`
    ];
  const fileFromDB = (
    folderName.toLowerCase() == "fonts" ? Object.values(assets) : assets
  ).find((asset) => {
    console.log("real file from db : ", asset.file.name.toLowerCase());

    return asset.file.name.toLowerCase() == fileName.toLowerCase();
  });
  console.log("assets : ", assets, fileFromDB, folderName, fileName);

  const blobUrl = fileFromDB ? URL.createObjectURL(fileFromDB.file) : "";
  outPut.blobUrl = blobUrl;
  outPut.fileName = fileName;
  outPut.folder = folderName;
  return outPut;
}

/**
 *
 * @param {string} url
 * @param {import('@/helpers/types').InfinitelyAsset[] & import('@/helpers/types').InfinitelyFonts} assets
 * @returns
 */
export function parseInfinitelyURLForWindow(url = "", assets) {
  // const isValidUrl = url.trim().toLowerCase().startsWith("infinitely/");
  const outPut = {
    folder: "",
    fileName: "",
    blobUrl: "",
  };
  // console.log(
  //   url,
  //   isValidUrl,
  //   url.trim().toLowerCase().startsWith("infinitely/")
  // );

  // if (!isValidUrl) return outPut;
  // const parsedUrl = url
  //   .split("/").slice(1)
  // .filter((item) => item.toLowerCase() != "infinitely");
  // const folderName = parsedUrl[0];
  // const fileName = parsedUrl[1];
  const fileName = url;

  const fileFromDB = assets.find((asset) => {
    return asset.file.name.toLowerCase() == fileName.toLowerCase();
  });
  console.log("assets : ", assets, fileFromDB, fileName);

  const blobUrl = fileFromDB ? URL.createObjectURL(fileFromDB.file) : "";
  outPut.blobUrl = blobUrl;
  outPut.fileName = fileName;
  return outPut;
}

export function executeAndExtractFunctions(jsCode) {
  const functionNames = [];

  // Match function declarations (function xyz() {})
  const functionMatches = jsCode.match(
    /function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g,
  );
  if (functionMatches) {
    functionMatches.forEach((match) => {
      const name = match.replace(/function\s+|\s*\(/g, "");
      functionNames.push(name);
    });
  }

  // Match function expressions (const xyz = function() {} or xyz = () => {})
  const variableMatches = jsCode.match(
    /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(function|\(\s*\)\s*=>)/g,
  );
  if (variableMatches) {
    variableMatches.forEach((match) => {
      const name = match.split("=")[0].trim();
      functionNames.push(name);
    });
  }

  return functionNames;
}

export let screenshotTimout;

/**
 *
 * @param {HTMLElement} el
 * @param {string} mimeType
 * @param {Partial<import('html2canvas-pro').Options>} options
 * @returns {Promise<Blob> | null}
 */
export async function getImgAsBlob(el, mimeType = "image/webp", options = {}) {
  if (!el) {
    throw new Error("No Elememt Founded...");
    // return null;
  }
  return await new Promise(async (res, rej) => {
    screenshotTimout && clearTimeout(screenshotTimout);
    screenshotTimout = setTimeout(async () => {
      await (
        await html2canvas(el, {
          // foreignObjectRendering: true,

          // allowTaint: true,
          useCORS: true,
          // imageTimeout: 200,
          // windowWidth: window.innerWidth,
          // windowHeight: window.innerHeight,
          ...options,
          // windowHeight: 300,
          // width:300,
          // height: 300,
          // allowTaint: true,
          // imageSmoothing:true,
          // iframeContainer
        })
      ).toBlob(
        (blob) => {
          res(blob);
        },
        mimeType,
        // 0.5
      );
    }, 10);
  });
  // return await toBlob(el)
}

/**
 *
 * @param {import('grapesjs').Component} cmp
 */
export function getTemplateInfo(cmp) {
  /**
   * @type {{isTemplate:boolean , isChild:boolean , template: import('grapesjs').Component | null, id:string | null}}
   */
  const info = {
    isTemplate: false,
    isChild: false,
    template: null,
    id: null,
  };
  if (!cmp) {
    return info;
  }

  const attr = cmp.getAttributes()[inf_template_id];
  const parent = cmp
    .parents()
    .find((cmp) => cmp.getAttributes()[inf_template_id]);
  if (attr) {
    info.isTemplate = true;
    info.template = cmp;
    info.id = attr;
  } else if (parent) {
    info.isTemplate = true;
    info.isChild = true;
    info.template = parent;
    info.id = parent.getAttributes()[inf_template_id];
  }

  return info;
}

export function getMatchedCSS(html, css) {
  const classesInHTML = new Set(
    html.match(/class="([^"]*)"/g).flatMap((m) =>
      m
        .replace(/class="/, "")
        .replace(/"/g, "")
        .split(" "),
    ),
  );
  const idsInHTML = new Set(
    html
      .match(/id="([^"]*)"/g)
      .map((m) => m.replace(/id="/, "").replace(/"/g, "")),
  );

  const matchedCSS = css
    .split("}")
    .filter((rule) => {
      const selector = rule.split("{")[0].trim();
      return selector.split(",").some((sel) => {
        const classMatch = sel.match(/\.([^\s{.:[>+~]+)/);
        const idMatch = sel.match(/#([^\s{.:[>+~]+)/);
        return (
          (classMatch && classesInHTML.has(classMatch[1])) ||
          (idMatch && idsInHTML.has(idMatch[1]))
        );
      });
    })
    .join("}");

  return matchedCSS;
}

// export function getGsapCssProperties() {
//  // Get all style properties from document.documentElement.style
//  const style = document.documentElement.style;
//  const rawProperties = [];

//  // Collect all valid CSS properties (camelCase, no vendor prefixes, no hyphens)
//  for (const prop in style) {
//    if (
//      typeof style[prop] === 'string' &&
//      /^[a-zA-Z]/.test(prop) &&
//      !prop.match(/^(webkit|moz|ms|o)/i) && // Exclude vendor prefixes
//      !prop.includes('-') // Exclude hyphenated properties
//      && !prop.startsWith('animation') // Exclude animations properties
//    ) {
//      rawProperties.push(prop);
//    }
//  }

//  // GSAP transform property mappings
//  const transformProps = {
//    translateX: 'x',
//    translateY: 'y',
//    translateZ: 'z',
//    scaleX: 'scaleX',
//    scaleY: 'scaleY',
//    scaleZ: 'scaleZ',
//    rotateX: 'rotateX',
//    rotateY: 'rotateY',
//    rotateZ: 'rotateZ',
//    skewX: 'skewX',
//    skewY: 'skewY'
//  };

//  // Normalize transform properties
//  const normalizedProperties = rawProperties.map(prop => transformProps[prop] || prop);

//  // Add all GSAP-specific transform properties (including rotateX, rotateY, etc.)
//  const gsapTransformProps = [
//    'transform',
//    'x', 'y', 'z',
//    'scale', 'scaleX', 'scaleY', 'scaleZ',
//    'rotate', 'rotateX', 'rotateY', 'rotateZ',
//    'skewX', 'skewY'
//  ];

//  // Combine and deduplicate
//  const finalProperties = [...new Set([...normalizedProperties, ...gsapTransformProps])];

//  // Sort for consistency
//  return finalProperties.sort();
// }

// Export function to get all CSS properties GSAP can animate
export function getGsapCssProperties() {
  // Grab the style object from the root element
  const style = document.documentElement.style;
  const rawProperties = [];

  // Loop through all properties in the style object
  for (const prop in style) {
    if (
      // Ensure the property value is a string (standard for CSS props in JS)
      typeof style[prop] === "string" &&
      // Must start with a letter (valid CSS prop names)
      /^[a-zA-Z]/.test(prop) &&
      // Exclude vendor-prefixed props like 'webkitTransform', but not 'opacity'
      !prop.match(/^(webkit|moz|ms|-o-)[A-Z]/i) &&
      // No hyphens, since JS uses camelCase (e.g., 'backgroundColor')
      !prop.includes("-") &&
      // Skip animation-related props, since GSAP handles those differently
      !prop.startsWith("animation")
    ) {
      rawProperties.push(prop);
    }
  }

  // GSAP-specific transform properties to always include
  const gsapTransformProps = [
    "transform", // Standard transform property
    "x",
    // "xPercent",
    // "yPercent ",
    "y",
    "z", // GSAP shorthand for translations
    "scale",
    "scaleX",
    "scaleY",
    "scaleZ", // Scaling properties
    "rotate",
    "rotateX",
    "rotateY",
    "rotateZ", // Rotation properties
    "skewX",
    "skewY", // Skewing properties
  ];

  // Combine raw properties with GSAP transform props and remove duplicates
  const finalProperties = [
    ...new Set([...rawProperties, ...gsapTransformProps]),
  ];

  // Return sorted list for consistency
  return finalProperties.sort();
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
export async function restartGSAPMotions(editor) {
  const currentGsapStateAnimation = Boolean(parse(editor.gsapRunning));

  if (!currentGsapStateAnimation) return;
  const projectData = await getProjectData();
  const motions = filterMotionsByPage(
    await cleanMotions(projectData.motions, projectData.pages),
    localStorage.getItem(current_page_id),
  );
  killAllGsapMotions(motions);
  runAllGsapMotions(motions);
}

export function toggleFastPreview(editor) {
  if (editor.Commands.isActive("preview")) {
    editor.stopCommand("preview");
  } else {
    editor.runCommand("preview");
  }
}

/**
 * Extract detailed CSS rules matching a selector from an already-parsed CSS AST.
 *
 * @param {object} ast
 * @param {string} selector
 * @returns {Array}
 */
function extractRulesFromAst(ast, selector) {
  const details = [];

  let target;

  try {
    const selectorAst = csstree.parse(selector, {
      context: "selector",
    });

    csstree.walk(selectorAst, (node) => {
      if (
        !target &&
        ["ClassSelector", "IdSelector", "AttributeSelector"].includes(node.type)
      ) {
        target = node;
      }
    });
  } catch {
    return details;
  }

  if (!target) return details;

  function getAttributeName(node) {
    return typeof node.name === "string"
      ? node.name
      : (node.name?.name ?? node.name?.value);
  }

  function getAttributeValue(node) {
    if (!node.value) return null;

    return typeof node.value === "string" ? node.value : node.value.value;
  }

  function matchesTarget(node) {
    if (target.type === "ClassSelector") {
      return node.type === "ClassSelector" && node.name === target.name;
    }

    if (target.type === "IdSelector") {
      return node.type === "IdSelector" && node.name === target.name;
    }

    if (target.type === "AttributeSelector") {
      if (
        node.type !== "AttributeSelector" ||
        getAttributeName(node) !== getAttributeName(target)
      ) {
        return false;
      }

      // [attribute]
      if (!target.matcher) return true;

      if (!node.matcher) return false;

      const expected = getAttributeValue(target);
      const actual = getAttributeValue(node);

      if (expected == null || actual == null) return false;

      const insensitive = target.flags?.toLowerCase() === "i";

      const a = insensitive ? actual.toLowerCase() : actual;
      const b = insensitive ? expected.toLowerCase() : expected;

      switch (target.matcher) {
        case "=":
          return a === b;
        case "~=":
          return a.split(/\s+/).includes(b);
        case "|=":
          return a === b || a.startsWith(`${b}-`);
        case "^=":
          return a.startsWith(b);
        case "$=":
          return a.endsWith(b);
        case "*=":
          return a.includes(b);
        default:
          return false;
      }
    }

    return false;
  }

  function getMatchingSelector(ruleNode) {
    let matchingSelector = null;

    ruleNode.prelude.children.forEach((selectorNode) => {
      if (matchingSelector) return;

      let matched = false;

      csstree.walk(selectorNode, (node) => {
        if (!matched && matchesTarget(node)) {
          matched = true;
        }
      });

      if (matched) {
        matchingSelector = selectorNode;
      }
    });

    return matchingSelector;
  }

  function getStyles(ruleNode) {
    const styles = {};

    ruleNode.block.children.forEach((node) => {
      if (node.type !== "Declaration") return;

      const value = csstree.generate(node.value);

      styles[node.property] = node.important ? `${value} !important` : value;
    });

    return styles;
  }

  function getStates(selectorNode) {
    const states = [];

    csstree.walk(selectorNode, (node) => {
      if (node.type === "PseudoClassSelector") {
        states.push(`:${node.name}`);
      } else if (node.type === "PseudoElementSelector") {
        states.push(`::${node.name}`);
      }
    });

    return states;
  }

  function buildFullRule(ruleNode, atRules) {
    if (!atRules.length) return null;

    let output = csstree.generate(ruleNode);

    for (let i = atRules.length - 1; i >= 0; i--) {
      const atRule = atRules[i];

      const params = atRule.prelude
        ? ` ${csstree.generate(atRule.prelude)}`
        : "";

      output = `@${atRule.name}${params} {\n${output}\n}`;
    }

    return output;
  }

  function walkRules(list, atRules = []) {
    if (!list) return;

    list.forEach((node) => {
      if (node.type === "Rule") {
        const matchingSelector = getMatchingSelector(node);

        if (!matchingSelector) return;

        const statesAsArray = getStates(matchingSelector);
        const states = statesAsArray.length ? statesAsArray.join("") : null;

        const nearestAtRule = atRules.at(-1);

        details.push({
          id: uniqueID() + random(10),
          rule: csstree.generate(node).trim(),
          fullRule: buildFullRule(node, atRules),
          styles: getStyles(node),
          states,
          statesAsArray,
          atRuleType: nearestAtRule?.name || null,
          atRuleParams: nearestAtRule?.prelude
            ? csstree.generate(nearestAtRule.prelude).trim()
            : null,
        });

        return;
      }

      if (node.type === "Atrule" && node.block?.children) {
        walkRules(node.block.children, [...atRules, node]);
      }
    });
  }

  walkRules(ast.children);

  return details;
}

/**
 * Extract detailed CSS rules associated with a selector.
 *
 * @param {string} cssText
 * @param {string} selector
 * @returns {Array}
 */
export function extractRulesByIdWithDetails(cssText, selector) {
  try {
    const ast = csstree.parse(cssText);
    return extractRulesFromAst(ast, selector);
  } catch {
    return [];
  }
}

/**
 * Represents a CSS rule with its associated styles, states, and at-rule context.
 *
 * @typedef {Object} CSSRuleData
 * @property {string|number} id - Unique identifier generated from `uniqueID()` and `random(10)`.
 * @property {string} rule - Generated and trimmed CSS rule.
 * @property {string} fullRule - Complete CSS rule, including its enclosing at-rules.
 * @property {Object} styles - Extracted styles from the CSS rule node.
 * @property {Object} states - States associated with the CSS rule.
 * @property {Array} statesAsArray - States represented as an array.
 * @property {string|null} atRuleType - Name of the nearest enclosing at-rule, or `null` if none exists.
 * @property {string|null} atRuleParams - Generated and trimmed parameters of the nearest at-rule, or `null` if no prelude exists.
 */

/**
 * Extract CSS rules associated with a GrapesJS component
 * (classes, ID, attributes), optionally recursively.
 *
 * @param {{
 *   editor: import('grapesjs').Editor,
 *   cmp: import('grapesjs').Component,
 *   nested?: boolean,
 *   cssCode?: string
 * }} param0
 * @returns {{
 *   rules: Array<CSSRuleData>,
 *   stringRules: string
 * }}
 */
/**
 * ---------------------------------------------------------------------------
 * CSS RULE INDEX (PERFORMANCE)
 * ---------------------------------------------------------------------------
 * The old implementation called `extractRulesFromAst(ast, selector)` for every
 * class / id / attribute of the component AND of every nested descendant, and
 * each call re-walked the WHOLE stylesheet AST. On a real page (hundreds of
 * rules, a component with dozens of descendants) that is hundreds of full AST
 * walks PER SELECTION - it froze the editor whenever the Classes panel was
 * open and it also ran once per style-panel property input.
 *
 * The index below walks the AST ONCE and buckets every rule by the class
 * names, ids and attribute names its selectors contain, so a lookup is O(1)
 * instead of O(rules). The OUTPUT is identical to the old implementation:
 * same rules, same order, same `states` (taken from the FIRST selector of the
 * rule that matches), same `styles`, same at-rule context.
 */

const getAttributeName = (node) =>
  typeof node.name === "string"
    ? node.name
    : (node.name?.name ?? node.name?.value);

const getAttributeValue = (node) => {
  if (!node.value) return null;

  return typeof node.value === "string" ? node.value : node.value.value;
};

const getAttributeSpec = (node) => ({
  name: getAttributeName(node),
  matcher: node.matcher || null,
  value: getAttributeValue(node),
  flags: node.flags || null,
});

/**
 * Same comparison semantics as the old `matchesTarget` for attributes.
 */
const attributeMatches = (target, ruleAttribute) => {
  if (!target.matcher) return true;

  if (!ruleAttribute.matcher) return false;

  const expected = target.value;
  const actual = getAttributeValue(ruleAttribute);

  if (expected == null || actual == null) return false;

  const insensitive = String(target.flags || "").toLowerCase() === "i";

  const a = insensitive ? String(actual).toLowerCase() : String(actual);
  const b = insensitive ? String(expected).toLowerCase() : String(expected);

  switch (target.matcher) {
    case "=":
      return a === b;
    case "~=":
      return a.split(/\s+/).includes(b);
    case "|=":
      return a === b || a.startsWith(`${b}-`);
    case "^=":
      return a.startsWith(b);
    case "$=":
      return a.endsWith(b);
    case "*=":
      return a.includes(b);
    default:
      return false;
  }
};

const getRuleStyles = (ruleNode) => {
  const styles = {};

  ruleNode.block?.children?.forEach((node) => {
    if (node.type !== "Declaration") return;

    const value = csstree.generate(node.value);

    styles[node.property] = node.important ? `${value} !important` : value;
  });

  return styles;
};

const getSelectorStates = (selectorNode) => {
  const states = [];

  csstree.walk(selectorNode, (node) => {
    if (node.type === "PseudoClassSelector") {
      states.push(`:${node.name}`);
    } else if (node.type === "PseudoElementSelector") {
      states.push(`::${node.name}`);
    }
  });

  return states;
};

const buildRuleFullText = (ruleNode, atRules) => {
  if (!atRules.length) return null;

  let output = csstree.generate(ruleNode);

  for (let i = atRules.length - 1; i >= 0; i--) {
    const atRule = atRules[i];

    const params = atRule.prelude ? ` ${csstree.generate(atRule.prelude)}` : "";

    output = `@${atRule.name}${params} {\n${output}\n}`;
  }

  return output;
};



/**
 * Read the target of a requested selector (`.cls`, `#id`, `[attr="value"]`).
 */
const getRequestedTarget = (selector) => {
  try {
    const selectorAst = csstree.parse(selector, { context: "selector" });

    let target = null;

    csstree.walk(selectorAst, (node) => {
      if (
        !target &&
        ["ClassSelector", "IdSelector", "AttributeSelector"].includes(node.type)
      ) {
        target = node;
      }
    });

    if (!target) return null;

    if (target.type === "ClassSelector") {
      return { type: "class", name: target.name };
    }

    if (target.type === "IdSelector") {
      return { type: "id", name: target.name };
    }

    return { type: "attribute", ...getAttributeSpec(target) };
  } catch {
    return null;
  }
};

/**
 * Extract CSS rules associated with a GrapesJS component
 * (classes, ID, attributes), optionally recursively.
 *
 * @param {{
 *   editor: import('grapesjs').Editor,
 *   cmp: import('grapesjs').Component,
 *   nested?: boolean,
 *   cssCode?: string,
 *   index?: any
 * }} param0
 * @returns {{
 *   rules: Array<CSSRuleData>,
 *   stringRules: string
 * }}
 */
export function getComponentRules({
  editor,
  cmp,
  nested = false,
  cssCode,
  index,
}) {
  const cssText = cssCode ?? editor.getCss();

  if (!cmp || !cssText?.trim()) {
    return {
      rules: [],
      stringRules: "",
    };
  }

  let ruleIndex = index;

  if (!ruleIndex) {
    let ast;

    try {
      ast = csstree.parse(cssText);
    } catch {
      return {
        rules: [],
        stringRules: "",
      };
    }

    ruleIndex = buildCssRuleIndex(ast);
  }

  const resultRules = [];
  const resultStrings = new Set();
  const seenTargets = new Set();
  const seenRules = new Set();

  const stack = [cmp];

  const collect = (records) => {
    for (const record of records) {
      // One entry per RULE: the first selector of that rule that matches is
      // the one that provides the states (same as the old implementation).
      if (seenRules.has(record.base)) continue;

      seenRules.add(record.base);

      const detail = {
        id: uniqueID() + random(10),
        rule: record.base.rule,
        fullRule: record.base.fullRule,
        styles: record.base.styles,
        states: record.states,
        statesAsArray: record.statesAsArray,
        atRuleType: record.base.atRuleType,
        atRuleParams: record.base.atRuleParams,
      };

      resultRules.push(detail);
      resultStrings.add(detail.fullRule || detail.rule);
    }
  };

  /**
   * PERFORMANCE: the old implementation turned every class / id / attribute
   * of every component of the subtree into a SELECTOR STRING and parsed it
   * with css-tree (`getRequestedTarget`). On a real page that is hundreds of
   * CSS parses for ONE selection - and the style panel asks for the rules of
   * the selected component once per property input.
   *
   * The target is already known, so it is built directly and the stylesheet
   * index is queried with it. Only names that are not valid CSS identifiers
   * (Tailwind variants like `hover:bg-red`, attribute values with quotes)
   * still go through the parser, so the RESULT stays exactly the same.
   */
  const PLAIN_NAME = /^[A-Za-z0-9_-]+$/;

  const addClassRules = (name) => {
    if (!name) return;

    const key = `c:${name}`;
    if (seenTargets.has(key)) return;
    seenTargets.add(key);

    if (PLAIN_NAME.test(name)) {
      collect(ruleIndex.byClass.get(name) || []);
      return;
    }

    const target = getRequestedTarget(`.${name}`);
    if (!target || target.type !== "class") return;
    collect(ruleIndex.byClass.get(target.name) || []);
  };

  const addIdRules = (name) => {
    if (!name) return;

    const key = `i:${name}`;
    if (seenTargets.has(key)) return;
    seenTargets.add(key);

    if (PLAIN_NAME.test(name)) {
      collect(ruleIndex.byId.get(name) || []);
      return;
    }

    const target = getRequestedTarget(`#${name}`);
    if (!target || target.type !== "id") return;
    collect(ruleIndex.byId.get(target.name) || []);
  };

  const addAttributeRules = (name, value) => {
    const key = `a:${name}=${value}`;
    if (seenTargets.has(key)) return;
    seenTargets.add(key);

    const candidates = ruleIndex.byAttribute.get(name) || [];
    if (!candidates.length) return;

    // A value that can not be written as `[name="value"]` keeps the old
    // (parsed) path, so a broken selector behaves exactly as before.
    const isSimpleValue = typeof value !== "string" || !/["\\\]]/.test(value);

    if (isSimpleValue) {
      const target = value
        ? { name, matcher: "=", value, flags: null }
        : { name, matcher: null, value: null, flags: null };

      collect(
        candidates.filter((record) =>
          attributeMatches(target, record.attribute),
        ),
      );
      return;
    }

    const target = getRequestedTarget(`[${name}${value ? `="${value}"` : ""}]`);
    if (!target || target.type !== "attribute") return;

    collect(
      candidates.filter((record) => attributeMatches(target, record.attribute)),
    );
  };

  while (stack.length) {
    const currentCmp = stack.pop();

    if (!currentCmp) continue;

    const classes = currentCmp.getClasses?.() || [];
    const id = currentCmp.getId?.() || "";
    const attrs = currentCmp.getAttributes?.() || {};

    // === CLASS RULES ===
    for (const cls of classes) {
      addClassRules(cls);
    }

    // === ID RULES ===
    if (id) {
      addIdRules(id);
    }

    // === ATTRIBUTE RULES ===
    for (const [key, value] of Object.entries(attrs)) {
      addAttributeRules(key, value);
    }

    // === NESTED ===
    if (nested) {
      const children = currentCmp.components?.()?.models || [];
      stack.push(...children);
    }
  }

  return {
    rules: resultRules,
    stringRules: [...resultStrings].join("\n"),
  };
}

/**
 * Build the lookup buckets for a parsed stylesheet.
 *
 * @param {any} ast
 * @returns {{byClass: Map<string, any[]>, byId: Map<string, any[]>, byAttribute: Map<string, any[]>}}
 */
export function buildCssRuleIndex(ast) {
  const byClass = new Map();
  const byId = new Map();
  const byAttribute = new Map();

  const push = (map, key, value) => {
    const list = map.get(key);

    if (list) {
      list.push(value);
    } else {
      map.set(key, [value]);
    }
  };

  const processRule = (ruleNode, atRules) => {
    const entries = ruleNode.prelude?.children || [];

    const base = {
      rule: csstree.generate(ruleNode).trim(),
      fullRule: buildRuleFullText(ruleNode, atRules),
      styles: getRuleStyles(ruleNode),
      atRuleType: atRules.at(-1)?.name || null,
      atRuleParams: atRules.at(-1)?.prelude
        ? csstree.generate(atRules.at(-1).prelude).trim()
        : null,
    };

    entries.forEach((entry) => {
      const classes = [];
      const ids = [];
      const attributes = [];

      csstree.walk(entry, (node) => {
        if (node.type === "ClassSelector") {
          classes.push(node.name);
        } else if (node.type === "IdSelector") {
          ids.push(node.name);
        } else if (node.type === "AttributeSelector") {
          attributes.push(node);
        }
      });

      const statesAsArray = getSelectorStates(entry);

      const record = {
        base,
        states: statesAsArray.length ? statesAsArray.join("") : null,
        statesAsArray,
      };

      classes.forEach((name) => push(byClass, name, record));
      ids.forEach((name) => push(byId, name, record));
      attributes.forEach((attribute) =>
        push(byAttribute, getAttributeName(attribute), {
          ...record,
          attribute,
        }),
      );
    });
  };

  const walk = (list, atRules = []) => {
    if (!list) return;

    list.forEach((node) => {
      if (node.type === "Rule") {
        processRule(node, atRules);
        return;
      }

      if (node.type === "Atrule" && node.block?.children) {
        walk(node.block.children, [...atRules, node]);
      }
    });
  };

  walk(ast?.children);

  return { byClass, byId, byAttribute };
}

/**
 * Cache the parsed stylesheet index per CSS text.
 *
 * `editor.getCss()` serializes the whole stylesheet (that part can not be
 * avoided without changing the builder), but PARSING it and walking it can:
 * the index is built once per distinct stylesheet and reused for every
 * component, every property input and every panel refresh.
 */
const cssIndexCache = new Map();

export function getCssRuleIndex(cssText) {
  if (!cssText || !cssText.trim()) return null;

  const cached = cssIndexCache.get(cssText);

  if (cached) return cached;

  let ast;

  try {
    ast = csstree.parse(cssText);
  } catch {
    return null;
  }

  const index = buildCssRuleIndex(ast);

  cssIndexCache.set(cssText, index);

  // Keep only the two most recent stylesheets.
  while (cssIndexCache.size > 2) {
    const oldest = cssIndexCache.keys().next().value;

    if (oldest === undefined) break;

    cssIndexCache.delete(oldest);
  }

  return index;
}


export function downloadFile({ filename, content, mimeType }) {
  const blob = new Blob([content], { type: mimeType });
  const link = document.createElement("a");
  link.style.display = "none";
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

export function downloadFileByLink(link = "") {
  const linkEl = document.createElement("a");
  linkEl.style.display = "none";
  linkEl.href = link;
  linkEl.download =
    link.split("/").pop() || link.replace(/https:\/\/|http:\/\//gi, "");
  document.body.appendChild(linkEl);
  linkEl.click();
  document.body.removeChild(linkEl);
}

export function doDocument(content = "") {
  return html`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Document</title>
      </head>
      <body>
        ${content}
      </body>
    </html>
  `;
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('grapesjs').Component} cmp
 */
export function preventSelectNavigation(editor, cmp = null) {
  const projectSettings = getProjectSettings();
  const navigation =
    projectSettings.projectSettings.navigate_to_style_when_Select;
  projectSettings.set({
    navigate_to_style_when_Select: false,
  });
  editor.select(null);
  editor.select(cmp, { scroll: true });
  projectSettings.set({
    navigate_to_style_when_Select: navigation,
  });
}

// let pVueApp = createApp()
let vComponents = [],
  vAttributes = {},
  vWrapperAttributes = {},
  originalComponents = {};
/**
 *
 * @param {{editor : import('grapesjs').Editor , all:boolean , specificCmp:import('grapesjs').Component}} param0
 */
export const mount = ({ editor, all, specificCmp }) => {
  const sle = editor?.getSelected?.();
  if (sle) {
    sle.addAttributes({ "mount-id": uniqueID() });
  }

  if (all) {
    const original = editor.getWrapper().find("*");
    const sle = editor.getSelected();
    // sle.addAttributes({ "mount-id": uniqueID() });
    // const original = editor
    //   .getWrapper()
    //   .find("*")
    //   .filter(
    //     (cmp) =>
    //       Object.keys(cmp.getAttributes() || {}).some((key) =>
    //         key.startsWith("v-")
    //       ) ||
    //       (cmp.parents().some((parent) => parent.getAttributes()["v-scope"]) &&
    //         /\{\{.+\}\}/gi.test(cmp.getInnerHTML()))
    //   )
    // .map(cmp=>{
    //   const attributes = cmp.getAttrToHTML();
    //   if(cmp['v-for.'] || attributes['v-if'])
    // });
    // editor.getWrapper().addAttributes({ "v-scope": "" });
    const wrapperAttrs = editor.getWrapper().getAttributes();
    vComponents = original;
    vAttributes = original.map((cmp) => cmp.getAttributes());
    vWrapperAttributes = wrapperAttrs;
    originalComponents = editor.getComponents().toJSON();
    // console.log("PetiteVue.reactiveEffect : ",  , );
    console.log("rogs : ", original, editor.getWrapper().getEl());

    // pVueApp.mount(editor.getWrapper().getEl());
    // editor.select(null);
    // preventSelectNavigation(editor)
    pvMount(editor.getWrapper().getEl());
    // setTimeout(() => {
    //   editor.getWrapper().addAttributes(wrapperAttrs);
    //   original.forEach((cmp) => cmp.addAttributes(cmp.getAttributes()));
    // }, 0);
  } else {
    const cmpAttrs = specificCmp.getAttributes();
    const sle = editor?.getSelected?.();
    // sle.addAttributes({ "mount-id": uniqueID() });
    // sle.removeClass('gjs-selected');
    // sle.getEl().classList.remove('gjs-selected')
    // console.log(sle,sle.getEl());

    // editor.select(null);
    // const removeSelectedClass = (el) => {
    //   el.classList.remove("gjs-selected");
    //   if (!el.children.length) return;
    //   [...el.children].forEach((el) => {
    //     removeSelectedClass(el);
    //   });
    // };
    const el = specificCmp.getEl();
    // removeSelectedClass(el);
    // console.log(sle.getEl() ,el.innerHTML);
    // editor.select(null);
    // preventSelectNavigation(editor)
    console.log("before mount : ", el);

    pvMount(el);
    renderToolbar(editor);
    // specificCmp.addAttributes(cmpAttrs);
    // sle && editor.select(sle);
  }
  // reCreatePvApp()
  // if (pVueApp) {
  //   pVueApp.unmount(); // Unmount previous instance to clear scopes
  // }
};

/**
 *
 * @param {{editor : import('grapesjs').Editor , all:boolean , specificCmp:import('grapesjs').Component , selectAfterUnMout:boolean}} param0
 */
export const unMount = ({ editor, all, specificCmp, selectAfterUnMout }) => {
  if (all) {
    // editor.render();

    // try {
    pvUnMount(editor.getWrapper().getEl());
    const wrapper = editor.getWrapper();
    /**
     *
     * @param {{starter:number , ender:number , components:import('grapesjs').Component[] , attributes : {}[], timeout:number}} param0
     */
    const render = ({
      starter = 0,
      ender,
      components = [],
      attributes,
      timeout = 15,
    }) => {
      setTimeout(
        () => {
          console.log("render start");
          if (!components.length) return;
          editor.Storage.setAutosave(false);

          const relEnder = starter + 41;
          const slices = components.slice(starter, relEnder);
          slices.forEach((cmp) => {
            // editor.getWrapper().get
            cmp.replaceWith(cmp.clone());
          });
          if (relEnder >= components.length) {
            console.log("render end");
            editor.Storage.setAutosave(true);
            editor.clearDirtyCount();
            vComponents = [];
            vAttributes = {};
            vWrapperAttributes = {};
            const targetSelect = editor.getWrapper().find(`[mount-id]`)[0];
            if (targetSelect) {
              console.log("targetSelect : ", targetSelect);
              preventSelectNavigation(editor, targetSelect);
              targetSelect.removeAttributes("mount-id");
            }
            return;
          }
          console.log("start new one");
          render({
            starter: relEnder,
            components,
          });
        },
        starter >= 101 ? 15 : 0,
      );
      // }
    };

    editor.Storage.setAutosave(false);
    console.log("vComponents", vComponents);

    render({
      components: vComponents,
    });

    editor.getWrapper().addAttributes(vWrapperAttributes, {
      avoidStore: true,
      addStyle: true,
    });
    const el = wrapper.getEl();
    for (const key in vWrapperAttributes) {
      if (!el) continue;
      console.log(key);

      el.setAttribute(key, vWrapperAttributes[key]);
    }
    console.log(vAttributes, vComponents, "warppaer", vWrapperAttributes);

    editor.Storage.setAutosave(false);
    editor.clearDirtyCount();
    editor.Storage.setAutosave(true);
  } else {
    const sle = editor?.getSelected?.();

    pvUnMount(specificCmp.getEl());
    vComponents = vComponents.filter((cmp) => {
      cmp != specificCmp;
    });

    const newCmp = specificCmp.replaceWith(specificCmp.clone())[0];
    // const targetSelect = editor.getWrapper().find(`[mount-id]`)[0];
    // targetSelect && preventSelectNavigation(editor , targetSelect);

    selectAfterUnMout && preventSelectNavigation(editor, newCmp);
    editor.refresh();
    renderToolbar(editor);
    // editor.Canvas.refresh({all:true,spots:true});
  }
};

export function getCurrentPageName() {
  const pageName = localStorage.getItem(current_page_id);

  const urlSrc =
    pageName.toLowerCase() == "index"
      ? "./index.html"
      : `../pages/${pageName}.html`;

  return urlSrc;
}

export function allowWorkerToBuildPagesForPreview({
  canvasCss = "",
  editorCss = "",
  allowToUpdate = false,
  pageUrl = "",
}) {
  pageBuilderWorker.postMessage({
    command: "sendPreviewPagesToServiceWorker",
    props: {
      projectId: +localStorage.getItem(current_project_id),
      allowToUpdate,
      pageUrl,
      editorData: {
        canvasCss: canvasCss,
        editorCss: editorCss,
      },
    },
  });
}

export function allowWorkerToBuildPageForPreview({
  canvasCss = "",
  editorCss = "",
  allowToUpdate = false,
  pageName = "",
  pageUrl = "",
}) {
  pageBuilderWorker.postMessage({
    command: "sendPreviewPageToServiceWorker",
    props: {
      projectId: +localStorage.getItem(current_project_id),
      // allowToUpdate,
      pageName,
      pageUrl,
      editorData: {
        canvasCss: canvasCss,
        editorCss: editorCss,
      },
    },
  });
}

/**
 *
 * @param {HTMLElement} el
 */
export function isOverflowedHiddenEl(el) {
  return Boolean(window.getComputedStyle(el).overflow == "hidden");
}

/**
 *
 * @param {HTMLElement} el
 */
export function isElementScrollable(el) {
  const hasVerticalScroll = el.scrollHeight > el.clientHeight;
  const hasHorizontalScroll = el.scrollWidth > el.clientWidth;
  const isOverflowEnabled = window.getComputedStyle(el).overflow !== "visible";

  return {
    vertical: hasVerticalScroll && isOverflowEnabled,
    horizontal: hasHorizontalScroll && isOverflowEnabled,
    any: (hasVerticalScroll || hasHorizontalScroll) && isOverflowEnabled,
  };
}

/**
 *
 * @param {(element:HTMLElement)=>boolean} condition
 * @param {HTMLElement | null} el
 * @returns
 */
export function getParentNode(condition = (el) => true, el = null) {
  if (!el || el === document.body) return null;
  if (condition(el)) return el;
  return getParentNode(condition, el.parentNode);
}

export async function exportProject(
  showPlanLimitDialog = () => {},
  projectId = null,
) {
  const features = await checkFeaturesLimit(projectId);
  console.log(`feature : `, features);
  if (features.some((f) => f.reached)) {
    showPlanLimitDialog();
    return;
  }
  // const projectId = getProjectId();

  infinitelyWorker.postMessage({
    command: "exportProject",
    props: {
      projectSetting: getProjectSettings().projectSettings,
      projectId: getProjectId() || projectId,
    },
  });
}

/**
 *
 * @returns {Promise<Blob>}
 */
export function getProject() {
  return new Promise((res, rej) => {
    const projectId = +localStorage.getItem(current_project_id);
    workerCallbackMakerWithProps(
      infinitelyWorker,
      "getProject",
      {
        projectId,
        projectSetting: getProjectSettings().projectSettings,
      },
      (response) => {
        if (!response.done) return rej(null);
        const { file } = response.res;
        if (!file) {
          rej(null);
          throw new Error(`Faild to build project`);
        }
        res(file);
      },
    );

    // workerCallbackMaker(infinitelyWorker, "getProject", ({ file }) => {
    //   if (!file) {
    //     rej(null);
    //     throw new Error(`Faild to build project`);
    //   }
    //   res(file);
    // });

    // infinitelyWorker.postMessage({
    //   command: "getProject",
    //   props: {
    //     projectSetting: getProjectSettings().projectSettings,
    //     projectId,
    //   },
    // });
  });
}

/**
 * Builds a static-only zip for deployment. The worker removes editor metadata
 * before returning the archive.
 *
 * @returns {Promise<{file: ArrayBuffer, name: string}>}
 */
export function getStaticSiteZip() {
  return callWorkerCommand(infinitelyWorker, "buildStaticSite", {
    projectId: getProjectId(),
    projectSetting: getProjectSettings().projectSettings,
  });
}

/**
 *
 * @param {Blob | File} file
 * @param {import('@/helpers/types').Project} data
 * @param {number} projectId
 * @param {boolean} isUpdate
 */
export function loadProject(file, data = {}, projectId, isUpdate, opfsRoot) {
  infinitelyWorker.postMessage({
    command: "loadProject",
    props: {
      file,
      data,
      projectId,
      isUpdate,
      opfsRoot,
    },
  });
}

export async function shareProject() {
  const projectId = +localStorage.getItem(current_project_id);

  fetcherWorker.postMessage({
    command: "shareProject",
    props: {
      projectSetting: getProjectSettings().projectSettings,
      projectId,
    },
  });
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {(editor:import('grapesjs').Editor)=>void} callback
 * @param {{clearDirtyCount:boolean , decreaseSteps:boolean}} handlers
 */
export function doActionAndPreventSaving(
  editor,
  callback = () => {},
  handlers = { clearDirtyCount: false, decreaseSteps: false },
) {
  const originalSave = editor.Storage.config.autosave;
  editor.Storage.setAutosave(false);
  callback(editor);
  // if(!clearDirtyCount)return;
  handlers.clearDirtyCount &&
    setTimeout(() => {
      handlers.clearDirtyCount && editor.clearDirtyCount();
      if (handlers.decreaseSteps) {
        const currentSteps = editor.Storage.getStepsBeforeSave();
        const steps = currentSteps - 1;
        editor.StorageManager.setStepsBeforeSave(steps >= 0 ? steps : 0);
      }
    }, 0);
  editor.Storage.setAutosave(originalSave);

  // editor.clearDirtyCount();
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export const triggerKeyFramesGetterWorker = (editor) => {
  keyframesGetterWorker.postMessage({
    command: "getKeyFrames",
    props: {
      projectId: +localStorage.getItem(current_project_id),
      pageName: localStorage.getItem(current_page_id),
      editorCss: editor.getCss({
        keepUnusedStyles: false,
        avoidProtected: true,
      }),
    },
  });
};

export async function detectGlobalsSandbox(url) {
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const before = new Set(Object.keys(win));

  await new Promise((resolve, reject) => {
    const script = win.document.createElement("script");
    script.src = url;
    script.onload = resolve;
    script.onerror = reject;
    win.document.body.appendChild(script);
  });

  const after = new Set(Object.keys(win));
  const newGlobals = [...after].filter((x) => !before.has(x));

  // Cleanup iframe if you want
  document.body.removeChild(iframe);
  console.log("news in window", newGlobals);

  return newGlobals;
}

/**
 *
 * @param {{
 * data : import('@/helpers/types').Project ,
 * projectSetting:import('@/helpers/types').ProjectSetting,
 * projectId : number ,
 * pageName:string,
 * editorData: { canvasCss:string , editorCss:string },
 * }} props
 */
export function updatePrevirePage(props) {
  pageBuilderWorker.postMessage({
    command: "writePreviewPage",
    props,
  });
}

/**
 *
 * @param {{
 *  data : import('@/helpers/types').Project,
 *  files : {},
 *  projectSetting : import('@/helpers/types').ProjectSetting,
 *  tailwindcssStyle : string,
 *  pageName:string,
 *  updatePreviewPages : boolean,
 *  editorData : {
 *    canvasCss: string
 *  },
 * }} props
 * @param {(props)=>void} onDone
 */
export function saveProjectByWorker(props, onDone) {
  infinitelyWorker.postMessage({
    command: "updateDB",
    props,
  });
  const projectID = +localStorage.getItem(current_project_id);

  const onWorkerMessage = (ev) => {
    const { command, props: resProps } = ev.data;
    const isMatch = resProps?.projectId === projectID;
    console.log(" isMatch from worker : ", isMatch, resProps);

    if (
      isMatch &&
      (command === "updateDB" || command === "storeGrapesjsDataIfSymbols")
    ) {
      onDone(props);
      infinitelyWorker.removeEventListener("message", onWorkerMessage);
    }
  };

  infinitelyWorker.addEventListener("message", onWorkerMessage);
}

/**
 *
 * @param {{
 *  data : import('@/helpers/types').Project,
 *  files : {},
 *  projectSetting : import('@/helpers/types').ProjectSetting,
 *  tailwindcssStyle : string,
 *  pageName:string,
 *  updatePreviewPages : boolean,
 *  editorData : {
 *    canvasCss: string
 *  },
 * }} props
 * @param {import('grapesjs').Editor} editor
 */
export function store(props, editor) {
  // (defualtProps) => {
  //   return {
  //     data: {
  //       ...(defualtProps?.data || {}),
  //       ...(props?.data || {}),
  //     },

  //     files: {
  //       ...(defualtProps?.files || {}),
  //       ...(props?.files || {}),
  //     },

  //     projectSetting: {
  //       ...(defualtProps?.projectSetting || {}),
  //       ...(props?.projectSetting || {}),
  //     },

  //     tailwindcssStyle: props.tailwindcssStyle || defualtProps.tailwindcssStyle,

  //     pageName: props.pageName || defualtProps.pageName,

  //     updatePreviewPages:
  //       props.updatePreviewPages || defualtProps.updatePreviewPages,

  //     editorData: {
  //       ...(defualtProps?.editorData || {}),
  //       ...(props?.editorData || {}),
  //     },

  //     ...(isFunction(props?.afterSave) ? { afterSave: props?.afterSave } : {}),
  //   };
  // }
  return editor.store({ ...props });
}

/**
 *
 * @param {import('grapesjs').Component} model
 */
export function getCloneConfimedCmp(model) {
  const isConfrimed = model.get("clone-confirmed");
  if (isConfrimed) {
    return model;
  } else {
    const isConfrimedCmp = model
      .parents()
      .find((parent) => parent.get("clone-confirmed"));
    if (isConfrimedCmp) return isConfrimedCmp;
  }
  return null;
}

/**
 *
 * @param {import('grapesjs').Component} model
 * @param {import('grapesjs').Editor} editor
 */
export async function handleCloneComponent(model, editor) {
  console.log("cloned model : ", model);
  if (editor.infLoading) return;
  const isDisabled = Boolean(parse(sessionStorage.getItem("clone-disabled")));
  console.log("isDisabled : ", isDisabled, model);

  if (isDisabled) {
    // sessionStorage.removeItem("clone-disabled")
    return;
  }
  const confirmedCmp = getCloneConfimedCmp(model);
  !confirmedCmp && model.set("clone-confirmed", true);
  const attributes = model.getAttributes();
  const projectData = await getProjectData();
  // 1- Handle Motions
  const mainId = attributes[motionId] || attributes[mainMotionId];
  const instanceId = attributes[motionInstanceId];
  const interactionsId =
    attributes[interactionId] || attributes[mainInteractionId];
  const msg =
    mainId && interactionsId
      ? `This element contains interactions and motions attributes , are you wanna clone them?`
      : mainId
        ? `This element contains motions attribute , are you wanna clone it?`
        : interactionsId
          ? `This element contains interactions attribute , are you wanna clone it?`
          : "";
  console.log("ids : ", mainId, instanceId, interactionId);

  const cnfrm = msg ? (confirmedCmp ? true : confirm(msg)) : false;
  if (cnfrm) {
    editor && editor.UndoManager.stop();
    if (mainId) {
      // const clone = await cloneMotion(mainId, projectData.id);
      // const uuid = uniqueId(`mt${_random(99, 9999)}${_random(99, 599)}`);
      // projectData.motions[uuid] = clone;
      // model.addAttributes({ [motionId]: uuid });
      // console.log('main motion');
      const uuid = uniqueId(`mt${_random(99, 9999)}${_random(99, 599)}`);
      projectData.motions[mainId].instances[uuid] = {
        id: uuid,
        page: localStorage.getItem(current_page_id),
      };
      model.removeAttributes([motionId]);
      model.addAttributes({ [motionInstanceId]: uuid, [mainMotionId]: mainId });
      console.log("main motion");
    }

    if (interactionsId) {
      const uuid = uniqueId(`iNN${_random(99, 9999)}${_random(99, 599)}`);
      model.removeAttributes([interactionId]);
      model.addAttributes({
        ...buildInteractionsAttributes(
          projectData.interactions[interactionsId],
          uuid,
          true,
        ),
        [interactionInstanceId]: uuid,
        [mainInteractionId]: interactionsId,
      });
    }

    if (confirmedCmp) {
      const props = confirmedCmp.props();
      const newProps = {
        motions: {
          ...(props.motions || {}),
          ...projectData.motions,
        },
        interactions: {
          ...(props.interactions || {}),
          ...projectData.interactions,
        },
      };
      confirmedCmp.set(newProps);
      await db.projects.update(
        +localStorage.getItem(current_project_id),
        newProps,
      );
    } else {
      const props = model.props();
      const newProps = {
        motions: {
          ...(props.motions || {}),
          ...projectData.motions,
        },
        interactions: {
          ...(props.interactions || {}),
          ...projectData.interactions,
        },
      };
      model.set(newProps);
      await db.projects.update(
        +localStorage.getItem(current_project_id),
        newProps,
      );
    }

    console.log(
      "project Data : ",
      projectData,
      +localStorage.getItem(current_project_id),
    );
    // await db.projects.update()

    // save &&
    //   saveProjectByWorker({
    //     data: {
    //       motions: projectData.motions,
    //     },
    //     updatePreviewPages: true,
    //     pageName: localStorage.getItem(current_page_id),
    //   });
  } else {
    model.removeAttributes([
      mainInteractionId,
      interactionId,
      interactionInstanceId,
      motionInstanceId,
      motionId,
      mainMotionId,
    ]);
  }

  editor && editor.UndoManager.start();

  return projectData;
}

/**
 *
 * @param {Worker} worker
 * @param {string} commandCallback
 * @param {(props : {})=>void} callback
 */
export function workerCallbackMaker(
  worker,
  commandCallback,
  callback = (props) => {},
  { timeout = 5000 } = {},
) {
  const callbackWorker = async (ev) => {
    const data = ev?.data ?? {};
    const { command, msg, props } = data;
    const identifier = command ?? msg;
    // const uuid = uniqueId(`_send_worker_id-${uniqueID()}-`);

    console.log("worker message received:", {
      command,
      msg,
      expected: commandCallback,
      identifier,
    });

    if (identifier === commandCallback) {
      console.log("matched, props:", props);
      // clearTimeout(timeoutId);
      try {
        await callback(props);
      } finally {
        worker.removeEventListener("message", callbackWorker);
      }
    }
  };

  worker.addEventListener("message", callbackWorker);

  // const timeoutId = setTimeout(() => {
  //   worker.removeEventListener("message", callbackWorker);
  //   console.warn(`workerCallbackMaker: timeout waiting for '${commandCallback}'`);
  // }, timeout);
}

/**
 * Source of truth: the exact object registered with the worker.
 * Adjust this import to wherever `export const wpCommands = {...}` actually lives.
 * @typedef {  typeof import('@/helpers/worker').commands  & typeof import('@/helpers/assetsWorker').commands &  typeof import('@/helpers/fetcherWorker').commands & typeof import('@/helpers/classesFinderWorker').commands & typeof import('@/helpers/keyframesGetterWorker').commands & typeof import('@/helpers/offlineInstallerWorker').commands & typeof import('@/helpers/pageBuilderWorker').commands & typeof import('@/helpers/refresherWorker').commands} AllCommands
 */

/**
 * @template {keyof AllCommands} K
 * @param {Worker} worker
 * @param {K} commandCallback
 * @param {Parameters<AllCommands[K]>[0]} props
 * @param {(props: Parameters<AllCommands[K]>[0]) => (any | Promise<any>)} [resCallback]
 * @returns {Promise<Awaited<ReturnType<AllCommands[K]>>>}
 */
export function workerCallbackMakerWithProps(
  worker,
  commandCallback,
  props,
  resCallback = (props) => {},
  { timeout = 5000 } = {},
) {
  const uuid = uniqueId(`_send_worker_id-${uniqueID()}-`);
  worker.postMessage({
    _send_worker_id: uuid,
    command: commandCallback,
    props,
  });
  console.log("worker should send", commandCallback, uuid);

  const callbackWorker = async (ev) => {
    const data = ev?.data ?? {};
    const { command, msg, props } = data;
    const identifier = command ?? msg;

    console.log("worker message received:", {
      command,
      msg,
      expected: commandCallback,
      identifier,
    });

    if (identifier === commandCallback && data._send_worker_id === uuid) {
      console.log("matched, props:", commandCallback, props);
      // clearTimeout(timeoutId);
      try {
        await resCallback(props);
      } finally {
        worker.removeEventListener("message", callbackWorker);
      }
    }
  };

  worker.addEventListener("message", callbackWorker);
}

/**
 * @template {keyof AllCommands} K
 * @param {Worker} worker
 * @param {K} commandCallback
 * @param {Parameters<AllCommands[K]>[0]} props
 * @param {(props: Parameters<AllCommands[K]>[0]) => (any | Promise<any>)} [resCallback]
 * @returns {Promise<Awaited<ReturnType<AllCommands[K]>>>}
 */
export function wpWorkerCallbackMaker(
  worker,
  commandCallback,
  props,
  resCallback = (props) => {},
  { timeout = 5000 } = {},
) {
  const uuid = uniqueId(`_send_worker_id-${uniqueID()}-`);
  worker.postMessage({
    _send_worker_id: uuid,
    command: commandCallback,
    props,
  });
  console.log("worker should send", commandCallback, uuid);

  const callbackWorker = async (ev) => {
    const data = ev?.data ?? {};
    const { command, msg, props } = data;
    const identifier = command ?? msg;

    console.log("worker message received:", {
      command,
      msg,
      expected: commandCallback,
      identifier,
    });

    if (identifier === commandCallback && data._send_worker_id === uuid) {
      console.log("matched, props:", commandCallback, props);
      // clearTimeout(timeoutId);
      try {
        await resCallback(props);
      } finally {
        worker.removeEventListener("message", callbackWorker);
      }
    }
  };

  worker.addEventListener("message", callbackWorker);
}

/**
 *
 * @param {Worker} worker
 * @param {import('@/helpers/types').WpCommands} commandCallback
 * @param {(props : {})=>void} callback
 */
export function wpWorkerCallbackListener(
  worker,
  commandCallback,
  resCallback = (props) => {},
  timeout = 5000,
) {
  // worker.postMessage({
  //   command: commandCallback,
  //   props,
  // });

  const callbackWorker = async (ev) => {
    const data = ev?.data ?? {};
    const { command, msg, props } = data;
    const identifier = command ?? msg;

    console.log("worker message received:", {
      command,
      msg,
      expected: commandCallback,
      identifier,
    });

    if (identifier === commandCallback) {
      console.log("matched, props:", props);
      // clearTimeout(timeoutId);
      try {
        await resCallback(props);
      } finally {
        worker.removeEventListener("message", callbackWorker);
      }
    }
  };

  worker.addEventListener("message", callbackWorker);
}

/**
 * Source of truth: the exact object registered with the worker.
 * Adjust this import to wherever `export const wpCommands = {...}` actually lives.
 * @typedef {AllCommands } Commands
 */

/**
 * @template {keyof Commands} K
 * @param {Worker} worker
 * @param {K} command
 * @param {Parameters<Commands[K]>[0]} props
 * @param {(props: Parameters<Commands[K]>[0]) => (any | Promise<any>)} [localFallback]
 * @returns {Promise<Awaited<ReturnType<Commands[K]>>>}
 */
export function callWorkerCommand(worker, command, props, localFallback) {
  if (isNormal()) {
    return new Promise((resolve, reject) => {
      workerCallbackMakerWithProps(worker, command, props, (resProps) => {
        if (resProps?.done) {
          resolve(resProps.res);
        } else {
          reject(
            resProps?.error
              ? Object.assign(new Error(resProps.error.message), resProps.error)
              : new Error(`${command} failed with no error payload`),
          );
        }
      });
    });
  }

  if (isWordpress()) {
    return new Promise((resolve, reject) => {
      wpWorkerCallbackMaker(worker, command, props, (resProps) => {
        if (resProps?.done) {
          resolve(resProps.res);
        } else {
          reject(
            resProps?.error
              ? Object.assign(new Error(resProps.error.message), resProps.error)
              : new Error(`${command} failed with no error payload`),
          );
        }
      });
    });
  }
}

/**
 * Tell Electron main that a confirmed normal-project save changed OPFS files.
 * This only refreshes the existing live-share files in place; it never creates
 * a tunnel, rotates the URL, or throws into the save path.
 */
export function notifyLiveShareRefresh(projectId) {
  if (!isNormal()) return false;
  if (!electronApi?.isDesktop) return false;
  if (typeof electronApi?.mcp?.shareRefresh !== "function") return false;

  const id = Number(projectId ?? getProjectId()) || 0;
  if (!id) return false;

  try {
    electronApi.mcp.shareRefresh({ id, app_type: "normal" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Copy the public MCP link without ever bringing the token into the renderer.
 * The dedicated IPC method works even when the server is stopped; the fallback
 * covers app windows opened before that method was added.
 */
export async function copyPermanentMcpLink() {
  const mcpApi = electronApi?.mcp;
  if (!electronApi?.isDesktop || !mcpApi) return false;

  if (typeof mcpApi.copyPermanentLink === "function") {
    try {
      await mcpApi.copyPermanentLink();
      return true;
    } catch (error) {
      const missingHandler =
        /No handler registered|mcp:copy-permanent-link/i.test(
          String(error?.message || error),
        );
      if (!missingHandler) throw error;
      // A renderer window can pick up a new preload while the main process is
      // still old. The existing public-copy handler already copies the exact
      // pinned dev-domain URL with its token, so use it instead of showing an
      // IPC error to the user.
    }
  }
  if (typeof mcpApi.copyPublicLink === "function") {
    await mcpApi.copyPublicLink();
    return true;
  }
  return false;
}

/**
 * @template {keyof Commands} K
 * @param {Worker} worker
 * @param {K} command
 * @returns {(props: Parameters<Commands[K]>[0]) => Promise<Awaited<ReturnType<Commands[K]>>>}
 */
export function createWpMutationFn(worker, command) {
  return (props) => callWorkerCommand(worker, command, props);
}

export function deleteAttributesInAllPages(
  attributes = {},
  onDone = () => {},
  selector,
) {
  if (!Object.keys(attributes).length) return;
  infinitelyWorker.postMessage({
    command: "deleteAttributesInAllPages",
    props: {
      projectId: +localStorage.getItem(current_project_id),
      attributes,
      selector,
    },
  });
  workerCallbackMaker(infinitelyWorker, "attributes-deleted", onDone);
}

export function setInteractionsAttributes(interactionsId, onDone = () => {}) {
  infinitelyWorker.postMessage({
    command: "setInteractionsAttributes",
    props: {
      projectId: +localStorage.getItem(current_project_id),
      interactionsId,
    },
  });

  workerCallbackMaker(infinitelyWorker, "interctions-setted", onDone);
}

export async function setAttributesInAllPages({ selectors = {} }) {
  return await new Promise((res, rej) => {
    workerCallbackMaker(infinitelyWorker, "attributes-setted", ({ done }) => {
      done ? res(done) : rej(false);
    });

    infinitelyWorker.postMessage({
      command: "setAttributesInAllPages",
      props: {
        projectId: +localStorage.getItem(current_project_id),
        selectors,
      },
    });
  });
}

export async function removeAttributesInAllPages({ selectors = {} }) {
  return await new Promise((res, rej) => {
    workerCallbackMaker(infinitelyWorker, "attributes-removed", ({ done }) => {
      done ? res(done) : rej(false);
    });

    infinitelyWorker.postMessage({
      command: "removeAttributesInAllPages",
      props: {
        projectId: +localStorage.getItem(current_project_id),
        selectors,
      },
    });
  });
}

/**
 * Create a GrapesJS component from an HTML string
 * without adding it to the editor's main wrapper.
 *
 * @param {import('grapesjs').Editor} editor
 * @param {string} html
 * @returns {import('grapesjs').Component}
 */
export function createGJSComponent(editor, html = "") {
  if (!editor) throw new Error("Editor instance is required");
  if (!html) throw new Error("HTML string is empty");

  // Parse HTML into GrapesJS internal JSON format
  const parsed = editor.Parser.parseHtml(html, {
    allowUnsafeAttr: true,
    allowUnsafeAttrValue: true,
    allowScripts: true,
    keepEmptyTextNodes: true,
    htmlType: "text/html",
  });

  // Create the component instance without attaching to wrapper
  const cmp = editor.Components.addComponent(parsed.html, {
    avoidUpdateStyle: true, // Do not update the canvas
    temporary: true, // Keep it out of the DOM
    at: null, // Do NOT insert anywhere
    avoidStore: true,
  });

  // Remove the link to the wrapper so it stays virtual
  cmp.remove({ silent: true });

  return cmp;
}

export function chunk(array, size) {
  const result = [];

  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size));
  }

  return result;
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {string[]} elements
 * @param {number} chunkSize
 * @returns
 */
export const lazyLoadComponents = (editor, elements, chunkSize = 1) => {
  editor.infLoadComponents = true;

  let index = 0;
  let cancelled = false;

  const nextFrame = () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    });

  const finish = async () => {
    // Let everything queued by the LAST addComponents finish rendering.
    await nextFrame();
    await nextFrame();

    editor.infLoadComponents = false;
    editor.infLoading = false;

    editorStorageInstance.emit(InfinitelyEvents.storage.loadEnd);
    editor.trigger(InfinitelyEvents.storage.loadEnd);
  };

  const load = async () => {
    while (!cancelled && index < elements.length) {
      const end = Math.min(index + chunkSize, elements.length);

      editor.addComponents(elements.slice(index, end), {
        avoidStore: true,
      });

      editor.clearDirtyCount();

      index = end;

      // DON'T start the next chunk until browser had a chance
      // to process/render this chunk.
      if (index < elements.length) {
        await nextFrame();
      }
    }

    await finish();
  };

  // Don't block the initial editor render.
  nextFrame().then(load);

  return {
    cancel() {
      cancelled = true;
    },
  };
};
export let reloaderTimeout;
/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export async function reloadEditor(editor) {
  if (!localStorage.getItem(current_page_id)) return;
  const { projectSettings } = getProjectSettings();
  editor.off("component:remove:before");
  editor.Storage.setAutosave(false);

  reloaderTimeout && clearTimeout(reloaderTimeout);
  const response = await loadElements(editor, {
    justSendToWorker: true,
    async onSend(elements, styles) {
      editorStorageInstance.emit(InfinitelyEvents.storage.loadStart);
      editor.trigger(
        InfinitelyEvents.storage.loadStart,
        editor.Canvas.getFrameEl().contentWindow,
      );
      const render = (index) => {
        if (index >= elements.length) {
          editor.UndoManager.start();
          editor.Storage.setAutosave(projectSettings.enable_auto_save);
          editorStorageInstance.emit(InfinitelyEvents.storage.loadEnd);
          editor.trigger(InfinitelyEvents.storage.loadEnd);
          return;
        }

        reloaderTimeout && clearTimeout(reloaderTimeout);
        editor.addComponents(elements[index], {
          avoidStore: true,
          at: index,
          // sort: true,
        });
        const newIndex = index + 1;
        reloaderTimeout = setTimeout(
          () => {
            render(newIndex);
          },
          index == 0 ? 0 : 100,
        );
      };
      // editor.setComponents(elements.join('') , { avoidStore:true});
      console.log("componentd setted", elements);

      if (projectSettings.enable_editor_lazy_loading) {
        editor.render();
        render(0);
      } else {
        // editor.render();

        // const loader = lazyLoadComponents(editor, elements, 1);

        editor.loadProjectData(
          {
            components: elements,
            // styles
          },
          { clear: true },
        );
        // editor.Css.addRules(styles)
        // Get the CSS Composer
      }

      updatePrevirePage({
        pageName: localStorage.getItem(current_page_id),
        projectId: +localStorage.getItem(current_project_id),
        projectSetting: projectSettings,
        data: {},
        editorData: {},
      });
      // editor.addComponents(elements, { sort: true, merge: true });
      // if (!editor.rendered) {
      //   editor.rendered = 0;
      //   editor.render();
      // }
      editor.rendered++;
      editor.clearDirtyCount();
      editor.UndoManager.start();
      editor.Storage.setAutosave(projectSettings.enable_auto_save);
      console.log("reloadin end here");

      editor.infLoading = false;
      editorStorageInstance.emit(InfinitelyEvents.storage.loadEnd);
      editor.trigger(InfinitelyEvents.storage.loadEnd);
    },
  });
  // workerCallbackMaker(infinitelyWorker , 'project-loaded' , (props)=>{
}

/**
 *
 * @param {{
 * condition : boolean | (...args)=>boolean,
 * callback : (...args)=>{} ,
 * delay : number ,
 * maximumCalls : number,
 * }} param0
 * @returns
 */
export function ifIntervale({
  condition,
  callback,
  delay = 500,
  maximumCalls = 500,
}) {
  let calls = 0;
  const interval = setInterval(async () => {
    if (calls > maximumCalls) {
      clearInterval(interval);
      calls = null;
      return;
    }
    calls++;
    const is = isFunction(condition) ? condition() : Boolean(condition);
    if (is) {
      clearInterval(interval);
      if (calls > maximumCalls) return;
      await callback();
      return;
    }
  }, delay);

  return {
    interval,
    clearInterval() {
      clearInterval(interval);
    },
  };
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export function arrangeDevicesPeriority(editor) {
  const deviceManager = editor.Devices;
  const devices = deviceManager.getAll().toArray();
  devices.sort((a, b) => {
    const wa = parseFloat(a.getWidthMedia?.()) || Infinity; // Desktop last
    const wb = parseFloat(b.getWidthMedia?.()) || Infinity;
    return wa - wb;
  });
  const newDevices = cloneDeep(
    devices.reverse().map((dev, i) => {
      dev.set({ priority: i + 1 });
      return dev.attributes;
    }),
  );

  console.log("new media devices : ", newDevices);

  deviceManager
    .getAll()
    .toArray()
    .map((dev) => dev.id || dev.getName())
    .concat([
      "desktop",
      "Desktop",
      "tablet",
      "Tablet",
      "mobile",
      "Mobile",
      "mobileLandscape",
    ])
    .forEach((id) => deviceManager.remove(id));

  newDevices.forEach((dev) => {
    deviceManager.add(dev);
  });
}

export function getCurrentStorageType() {
  const app_type_name = localStorage.getItem("app_type");

  switch (app_type_name) {
    case "wordpress":
      return "wp_remote_storage";

    default:
      return "infinitely";
  }
}

/**
 *
 * @returns {import('@/helpers/types').WpPage}
 */
export function getWpPageConfig() {
  return JSON.parse(localStorage.getItem(wp_page_config) || "{}");
}

/**
 *
 * @returns {'post'|'wp_template'|null}
 */
export function getWpEditeMode() {
  return localStorage.getItem(wp_edite_mode);
}

export function isWordpress() {
  const app = localStorage.getItem(app_type);
  return app === "wordpress";
}

export function isNormal() {
  const app = localStorage.getItem(app_type);
  return app !== "wordpress";
}

export function doInWordpress(callback = () => {}) {
  if (isWordpress()) {
    try {
      return callback();
    } catch (error) {
      console.error(error);
      toast.error(<ToastMsgInfo msg={error.message} />);
    }
  }
}

export async function doInWordpressAsync(callback = () => {}) {
  if (isWordpress()) {
    // return await callback();
    try {
      return await callback();
    } catch (error) {
      console.error(error);
      toast.error(<ToastMsgInfo msg={error.message} />);
      throw error;
    }
  }
}

export function doInNormal(callback = () => {}) {
  if (isNormal()) {
    try {
      return callback();
    } catch (error) {
      console.error(error);
      toast.error(<ToastMsgInfo msg={error.message} />);
    }
  }
}
export async function doInNormalAsync(callback = () => {}) {
  if (isNormal()) {
    try {
      return await callback();
    } catch (error) {
      console.error(error);
      toast.error(<ToastMsgInfo msg={error.message} />);
    }
  }
}

export function isTemplate() {
  return getWpPageConfig().type === "wp_template";
}

export function getWpRestBase() {
  return localStorage.getItem(wp_rest_base_edite);
}

/**
 *
 * @returns {import("@/helpers/types").WpProject['wp_meta']}
 */
export function getWpMetaConfig() {
  try {
    return JSON.parse(localStorage.getItem(wp_meta));
  } catch (error) {
    console.error(error);
    return {};
  }
}

// /**
//  *
//  * @param {import("grapesjs").Component} wrapper
//  * @param {boolean} keepWrapper
//  */
// export function gjsComponentsToJSON(wrapper , keepWrapper = false) {
//   const newArr = [];
//   const components = keepWrapper ? [wrapper] : wrapper.components().models;
//   for (const cmp of components) {
//     const jsonCmp = JSON.parse(JSON.stringify(cmp));
//     if (cmp.get("type") != "textnode") {
//       jsonCmp["tagName"] = cmp.tagName;
//     }

//     newArr.push(jsonCmp);

//     if (cmp.components().models.length) {
//       jsonCmp.components = gjsComponentsToJSON(cmp);
//     }
//   }

//   return newArr;
// }

export function decodeAttributes(obj = {}) {
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => {
      return [key, decode(value, { isAttributeValue: true })];
    }),
  );
}

export function encodeAttributes(obj = {}) {
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => {
      return [
        key,
        escapeHtmlAttribute(decodeObjectHtmlEntities(value), {
          useNamedReferences: true,
        }),
      ];
    }),
  );
}

/**
 *
 * @param {import("grapesjs").Component} wrapper
 * @param {boolean} keepWrapper
 */
export function gjsComponentsToJSON(wrapper, keepWrapper = false) {
  let components = keepWrapper ? [wrapper] : wrapper.components().models;

  // 🔥 FIX: Filter out HTML comments and empty whitespace text nodes
  components = components.filter((cmp) => {
    const type = cmp.get("type");

    // 1. Remove HTML comments (e.g., <!-- v-auto-animate goes HERE -->)
    if (type === "comment" || cmp.tagName === "comment") {
      return false;
    }

    // 2. Remove textnodes that only contain whitespace/newlines (e.g., "\n")
    if (type === "textnode") {
      const content = cmp.get("content") || "";
      // If it's just whitespace/newlines, skip it
      if (!content.trim()) {
        return false;
      }
    }

    return true;
  });

  const result = components.map((cmp) => {
    const jsonCmp = JSON.parse(JSON.stringify(cmp));
    jsonCmp.attributes = jsonCmp.attributes || {};

    if (cmp.get("type") !== "textnode") {
      jsonCmp.tagName = cmp.tagName;
    }

    // Added safety check for cmp.components just in case
    if (cmp.components && cmp.components().models.length) {
      jsonCmp.components = gjsComponentsToJSON(cmp);
    }

    return jsonCmp;
  });

  return result;
  // 🔥 KEY FIX: unwrap if single
  // return result.length === 1 ? result[0] : result;
}

export function reloadInfinitely() {
  if (electronApi?.isDesktop) {
    // Call the function exposed by your preload script
    electronApi.reloadApp();
  } else {
    // Fallback for web browser
    window.location.reload();
  }
}

export const emitChange = () => {
  reloadRequiredInstance.emit(InfinitelyEvents.editor.require, {
    state: true,
  });
};

/**
 *
 * @returns {import("@/helpers/types").AppType}
 */
export function getAppType() {
  const app_type_name = localStorage.getItem(app_type);

  return app_type_name;
}

export function getLogoAppNavLink() {
  if (isNormal()) {
    return "/";
  } else if (isWordpress()) {
    return "/wordpress/select";
  }
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('grapesjs').Component} cmp
 */
export function triggerSymbolEvent(editor, cmp) {
  const symbolInfo = getInfinitelySymbolInfo(cmp);
  if (symbolInfo.isSymbol) {
    editor.trigger(
      `${InfinitelyEvents.symbols.update}:${symbolInfo.mainId}`,
      symbolInfo.mainId,
      symbolInfo.symbol,
      JSON.stringify(symbolInfo.symbol),
    );
  }
}

export function getProjectId() {
  return +localStorage.getItem(current_project_id) || null;
}

export function setWpPostConfig({ rest_base, type, post_id, post }) {
  localStorage.setItem(wp_rest_base_edite, rest_base);
  localStorage.setItem(wp_edite_mode, type);
  localStorage.setItem(current_page_id, post.slug);
  localStorage.setItem(wp_page_config, JSON.stringify(post));
}

/**
 *
 * @param {import("@/helpers/types").WpTokenVars} params
 * @param {boolean} setMode
 */
export function setTokensQueryVars(params, setMode = false) {
  /** @type {import("@/helpers/types").WpTokenVars} */
  const old = localStorage.getItem(wp_token_vars) || "[]";

  const vars = JSON.parse(old);

  /** @type {import("@/helpers/types").WpTokenVars} */
  const valueWillSet = setMode ? params : [...vars, ...params];

  for (const varValue of valueWillSet) {
    const keys = Object.keys(valueWillSet);

    if (
      (varValue.query_id || varValue.pagination_query_id || varValue.ssr_url) &&
      keys.includes("source")
    ) {
      delete varValue.source;
    }
  }

  localStorage.setItem(wp_token_vars, JSON.stringify(valueWillSet));
}

/**
 *
 * @returns {import("@/helpers/types").WpTokenVars}
 */
export function getTokensQueryVars() {
  const varsToknes = JSON.parse(localStorage.getItem(wp_token_vars) || "[]");
  if (isArray(varsToknes)) {
    for (const varToken of varsToknes) {
      if (isPlainObject(varToken)) {
        varToken._inf_query_id_to_chagne = uniqueId(`${uniqueID()}-`);
      }
    }
  }
  return varsToknes;
}

export function getTokensQueryVar(key, value) {
  const vars = getTokensQueryVars();
  return vars.find((v) => v?.[key] === value);
}

export function removeTokensQueryVar(key, value) {
  const vars = getTokensQueryVars();
  const newVars = vars.filter((v) => v?.[key] !== value);
  localStorage.setItem(wp_token_vars, JSON.stringify(newVars));
}

export function clearTokensQueryVars() {
  localStorage.removeItem(wp_token_vars);
}

/**
 *
 * @param {{
 *  provider : import("@/helpers/types").LLMProvider,
 * api_key : string
 * }} param0
 */
export function addAIProviderAPIKey({ provider, api_key }) {
  localStorage.setItem(`${provider}-${getProjectId()}`, api_key);
}

export function extractText(input) {
  if (typeof input === "string") {
    // If content may contain HTML and you are in the browser
    if (typeof DOMParser !== "undefined") {
      const doc = new DOMParser().parseFromString(input, "text/html");
      return doc.body.textContent || "";
    }

    // Simple fallback: remove tags
    return input.replace(/<[^>]*>/g, " ");
  }

  // If input is a DOM element
  return input?.textContent || "";
}

export function detectDir(content, fallback = "ltr") {
  const text = extractText(content);

  const firstLetter = text.match(LETTER)?.[0];

  if (!firstLetter) {
    return fallback;
  }

  return RTL_SCRIPTS.test(firstLetter) ? "rtl" : "ltr";
}

export function safeParseLLMResponse(text) {
  let cleaned = text.trim();

  // 1. Strip markdown code fences if they exist
  cleaned = cleaned
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  // 2. 🚨 FIX LLM JS HALLUCINATIONS:
  // Sometimes the AI "breaks character" and tries to concatenate JS variables
  // e.g., "</div>\n" + original_html,
  // JSON doesn't support this. We strip the "+ variable" part to make it valid JSON.
  cleaned = cleaned.replace(/"(\s*\+\s*[a-zA-Z_][a-zA-Z0-9_]*)+/g, '"');

  // 3. Try direct parse
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    console.warn("Direct parse failed, attempting manual repair...", e);
  }

  // 4. Manual string repair for unescaped newlines/tabs inside strings
  try {
    // Matches content inside double quotes, respecting escaped quotes \"
    const repairedJson = cleaned.replace(
      /"([^"\\]*(?:\\.[^"\\]*)*)"/g,
      (match, group) => {
        const fixedGroup = group
          .replace(/\n/g, "\\n")
          .replace(/\r/g, "\\r")
          .replace(/\t/g, "\\t");
        return '"' + fixedGroup + '"';
      },
    );

    // Fix trailing commas: ,} or ,]
    const finalJson = repairedJson.replace(/,\s*([\]}])/g, "$1");

    return JSON.parse(finalJson);
  } catch (e) {
    console.warn("Manual repair failed, trying jsonrepair...", e);
  }

  // 5. jsonrepair as a final heavy-duty fallback
  try {
    const repaired = jsonrepair(cleaned);
    return JSON.parse(repaired);
  } catch (e2) {
    console.warn("jsonrepair failed, returning fallback", e2);
  }

  // 6. Last resort: return raw text so UI doesn't crash
  return {
    html: cleaned,
    css: "",
    js: "",
    explaination:
      "⚠️ AI returned severely malformed JSON. Raw output shown as HTML.",
    faild: true,
  };
}

// export function safeParseLLMResponse(text) {
//   // 1. Strip markdown code fences if the AI adds them anyway
//   let cleaned = text.trim();
//   cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```\s*$/, "");
//   cleaned = cleaned.trim();

//   // 2. Try direct parse
//   try {
//     return JSON.parse(cleaned);
//   } catch (e) {
//     // 3. Fallback: try to fix unescaped quotes inside values
//     //    This is a best-effort repair
//     console.warn("Direct JSON.parse failed, attempting repair...", e);
//   }

//   // 4. Try extracting JSON between first { and last }
//   const start = cleaned.indexOf("{");
//   const end = cleaned.lastIndexOf("}");
//   if (start !== -1 && end !== -1) {
//     const extracted = cleaned.slice(start, end + 1);
//     try {
//       return JSON.parse(extracted);
//     } catch (e2) {
//       console.warn("Extraction parse also failed", e2);
//     }
//   }

//   // 5. Last resort: return raw text so UI doesn't crash
//   return {
//     html: cleaned,
//     css: "",
//     js: "",
//     explaination: "⚠️ AI returned malformed JSON. Raw output shown as HTML.",
//   };
// }

/**
 * Validates, repairs, and parses an LLM response expected to be JSON (builder mode).
 *
 * @param {string|null|undefined} text - Raw text from the LLM
 * @param {{ shapeCheck?: boolean }} [options]
 * @returns {{
 *   isValid: boolean,
 *   data: { html?: string; css?: string; js?: string; explaination?: string } | null,
 *   error: string | null,
 *   repaired: boolean
 * }}
 */
export function isJSONLLMResponse(text, options = {}) {
  const { shapeCheck = true } = options;

  const result = {
    isValid: false,
    data: null,
    error: null,
    repaired: false,
  };

  // 1. Handle empty / non-string input
  if (!text || typeof text !== "string") {
    result.error = "Input is empty or not a string";
    return result;
  }

  // 2. Clean the string: trim + strip markdown fences
  let cleaned = text.trim();
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)```\s*$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
    result.repaired = true;
  }

  // 3. Extract first { ... last } to ignore chatty AI pre/postamble
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    result.error = "No JSON object found in response";
    return result;
  }
  const jsonCandidate = cleaned.slice(firstBrace, lastBrace + 1);

  // 4. Try direct parse
  let parsed = null;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch (e) {
    // 5. Fallback: try to repair common LLM mistakes
    try {
      parsed = repairAndParseJSON(jsonCandidate);
      result.repaired = true;
    } catch (e2) {
      result.error = `JSON parse failed: ${e.message}`;
      return result;
    }
  }

  // 6. Shape validation (must have at least html + explaination)
  if (shapeCheck) {
    if (typeof parsed !== "object" || parsed === null) {
      result.error = "Parsed value is not an object";
      return result;
    }
    const required = ["explaination"];
    const missing = required.filter(
      (k) => !(k in parsed) || typeof parsed[k] !== "string",
    );
    if (missing.length > 0) {
      result.error = `Missing or invalid required keys: ${missing.join(", ")}`;
      return result;
    }
    // Normalize missing optional keys
    parsed.css = typeof parsed.css === "string" ? parsed.css : "";
    parsed.js = typeof parsed.js === "string" ? parsed.js : "";
  }

  result.isValid = true;
  result.data = parsed;
  return result;
}

/**
 * Internal helper: best-effort repair of broken JSON from LLMs.
 * Fixes unescaped newlines, unescaped quotes inside strings, trailing commas.
 */
function repairAndParseJSON(broken) {
  let s = broken;

  // Fix unescaped newlines inside strings
  s = s.replace(/(?<!\\)\n/g, "\\n");
  s = s.replace(/(?<!\\)\r/g, "\\r");
  s = s.replace(/(?<!\\)\t/g, "\\t");

  // Remove trailing commas before } or ]
  s = s.replace(/,\s*([}\]])/g, "$1");

  // Try parsing — if still fails, throw so caller knows
  return JSON.parse(s);
}

export function generateCssPropDirection(cssProp, name) {
  const dirs = ["top", "right", "bottom", "left"];
  return {
    ...Object.fromEntries(
      dirs.map((dir) => [dir, `${cssProp}-${dir}-${name}`]),
    ),
    all: `${cssProp}-${name}`,
  };
}

export function stringifyArrayValues(array) {
  if (!Array.isArray(array)) {
    throw new Error("Input must be an array.");
  }

  return array.map((item) => {
    if (isString(item)) return item;
    return JSON.stringify(item);
  });
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export function getTailwindcssStyles(editor) {
  const { projectSettings } = getProjectSettings();
  if (projectSettings?.enable_tailwind) {
    const tailwindStyle = [
      ...editor.Canvas.getDocument().head.querySelectorAll("style"),
    ].find((style) =>
      style.innerHTML.includes("MIT License | https://tailwindcss.com"),
    );
    return tailwindStyle?.innerHTML || "";
  }
}
