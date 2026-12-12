import { parse } from "@/helpers/cocktail";
import { getGlobalSettings, getProjectSettings } from "@/helpers/functions";
import {
  animationsType,
  animeStylesType,
  cmdsContextType,
  cmdType,
  cmpRules,
  dynamicTemplatesType,
  globalSettingsType,
  IDBType,
  projectDataType,
  projectSettingsType,
  projectsType,
  refType,
  restModelType,
  sharedLayerType,
  swType,
  tooltipDataType,
  undoRedoShowProps,
  varType,
} from "@/helpers/jsDocs";
import React from "react";
import { atom, selector, selectorFamily } from "recoil";

export const appTypeStt = atom({
  key: "appTypeStt",
  default: null, // unknown until project load resolves
});

export const widths = atom({
  key: "widths",
  default: {
    leftAside: 300,
    rightAside: 300,
  },
});

export const cmpRulesState = atom({
  key: "cmpRules",
  default: cmpRules,
});

export const asideControllersNotifiresState = atom({
  key: "asideControllersNotifiresState",
  default: {
    commands: false,
    traits: false,
    interactions: false,
    motion: false,
    styling: false,
    elementAttributes: false,
  },
});

export const showsState = atom({
  key: "showsState",
  default: undoRedoShowProps,
});

export const globalUndoAndRedoStates = atom({
  key: "globalUndoAndRedoStates",
  default: {
    undo: () => {},
    redo: () => {},
  },
});

export const mediaConditionState = atom({
  key: "mediaCondition",
  default: "",
});

export const reloaderState = atom({
  key: "reloaderState",
  default: "",
});

export const popoverState = atom({
  key: "popoverState",
  default: {
    isOpen: false,
    parentWidth: 0,
    parentHeight: 0,
    width: 0,
    height: 0,
    top: 0,
    right: 0,
    left: 0,
    bottom: 0,
    className: "",
    dependencies: [],
    content: <></>,
  },
});

export const popoverRefState = atom({
  key: "popoverRefState",
  default: refType,
});

export const searchWord = atom({
  key: "searchWord",
  default: "",
});

/**
 @type {{[categoryName: string]: import('@/helpers/types').InfinitelyBlock[];}}
 */
export let editorBlocksType = {};

export const blocksStt = atom({
  key: "blocks",
  default: editorBlocksType,
});

export const appInstallingState = atom({
  key: "appInstallingState",
  default: !Boolean(parse(localStorage.getItem("installed"))),
});

/**
 @type {Document}
 */
let initValTypeDocument;

export const ifrDocument = atom({
  key: "iframeDocument",
  default: initValTypeDocument,
});

export const iframeWindow = atom({
  key: "iframeWindow",
  default: window,
});

export const mediaHandlerState = atom({
  key: "mediaHandlerState",
  default: {
    isMedia: false,
    mediaWidth: 0,
    mediaHeight: 0,
  },
});

export const undoAndRedoStates = atom({
  key: "undoAndRedoStates",
  default: {
    isStyle: false,
    isDropping: true,
  },
});

/**
 @type {{iframe:HTMLIFrameElement , blocksStyle:HTMLStyleElement , [key:string]:HTMLElement}}
 */
let refsSttType = {};

export const refsStt = atom({
  key: "refs",
  default: refsSttType,
});

export const showOverlayIframState = atom({
  key: "showOverlay",
  default: false,
});

/**
 @let
 @type {{render:(children:React.ReactNode)=>void}}
 */
let render;

export const iframeRoot = atom({
  key: "iframeRoot",
  default: render,
});

/**
 @let
 @type {{currentEl:import('grapesjs').Component | HTMLElement , addStyle:({[cssProp:string]:string})}}
 */
let currentElType = {
  currentEl: null,
  currentElId: "",
  addStyle: null,
};

/**
 * IMPORTANT:
 * We keep currentElState as the main source of truth.
 * We do NOT replace it.
 */
export const currentElState = atom({
  key: "currentEl",
  default: currentElType,
  dangerouslyAllowMutability: true,
});

export const selectedComponentIdState = atom({
  key: "selectedComponentIdState",
  default: "",
  dangerouslyAllowMutability: true,
});

export const selectedComponentVersionState = atom({
  key: "selectedComponentVersionState",
  default: 0,
  dangerouslyAllowMutability: true,
});

export const accorddingState = atom({
  key: "accorddingState",
  default: 0,
  dangerouslyAllowMutability: true,
});

/**
 @type {import('grapesjs').Editor}
 */
let editor;

export const editorStt = atom({
  key: "editor",
  default: editor,
});

let rule = { is: false, ruleString: "", atRuleType: null, atRuleParams: null };

export const ruleState = atom({
  key: "ruleState",
  default: rule,
});

export const showDragLayerState = atom({
  key: "showCanvasLayerState",
  default: false,
});

export const selectorState = atom({
  key: "selectorState",
  default: "",
});

export const showLayersState = atom({
  key: "showLayers",
  default: false,
});

export const cssPropForAssetsManagerState = atom({
  key: "cssPropForAssetsManagerState ",
  default: "",
});

export const assetTypeState = atom({
  key: `assetTypeState`,
  default: "",
});

export const modalDataState = atom({
  key: "modalDataState",
  default: {
    title: "",
    JSXModal: <section></section>,
    width: "80%",
    height: "auto",
    mcpId: "",
    mcpTitle: "",
    mcpCommand: "",
  },
});

export const showAnimationsBuilderState = atom({
  key: "showAnimationsBuilderState",
  default: false,
});

export const showStylesBuilderForMotionBuilderState = atom({
  key: "showStylesBuilderForMotionBuilderState",
  default: false,
});

export const showComponentsInLeftPanelState = atom({
  key: "showComponentsInLeftPanelState",
  default: {
    layers: false,
    animationsBuilder: false,
    viewPanel: false, // old was => wpSettings
    views: {
      viewKey: "",
      wordpress: {
        supportNav: true,
        panels: {
          wpSettings: {
            show: false,
            title: "WordPress Settings",
          },
          wpQueriesBuilder: {
            show: false,
            title: "WordPress Queries Builder",
          },
          wpConditionsBuilder: {
            show: false,
            title: "WordPress Conditions Builder",
          },
          wpCodeSnippetsBuilder: {
            show: false,
            title: "WordPress Code Snippets Builder",
          },
        },
      },
      themesBuilder: {
        // supportNav: true,
        panels: {
          themesBuilder: {
            show: true,
            title: "Themes Builder",
          },
        },
      },
      aiBuilder: {
        // supportNav: true,
        panels: {
          aiBuilder: {
            show: true,
            title: "AI Builder",
          },
        },
      },
      console: {
        // supportNav: true,
        panels: {
          console: {
            show: true,
            title: "Console",
          },
        },
      },
    },
    stylesBuilder: false,
  },
});

export const viewsKeyState = atom({
  key: "viewsKey",
  default: "",
});

export const showWpSettingsState = atom({
  key: "showWpSettingsState",
  default: false,
});

export const animeStylesState = atom({
  key: "animeStyles",
  default: animeStylesType,
});

export const framesStylesState = atom({
  key: "framesValueState",
  default: animeStylesType,
});

export const showCustomModalState = atom({
  key: "showCustomModal",
  default: false,
});

export const previewContentState = atom({
  key: "previewContentState",
  default: {
    scripts: {},
    styles: {},
    html: "",
    css: "",
  },
});

export const showPreviewState = atom({
  key: "showPreviewState",
  default: false,
});

export const removeAllActivesState = atom({
  key: "removeAllActives",
  default: false,
});

export const cmdsBuildState = atom({
  key: `cmdsBuildState`,
  default: cmdType,
});

export const varsState = atom({
  key: `globalVarsState`,
  default: varType,
});

export const restModelState = atom({
  key: "restModelState",
  default: restModelType,
});

export const sharedLayerState = atom({
  key: "layerSharedState",
  default: sharedLayerType,
});

export const dynamicTemplatesState = atom({
  key: "dynamicTemplatesState",
  default: dynamicTemplatesType,
});

export const currentDynamicTemplateIdState = atom({
  key: "currentDynamicTemplateIdState",
  default: "",
});

export const cmdsContextState = atom({
  key: "cmdsContextState",
  default: "",
});

export const projectData = atom({
  key: "projectData",
  default: projectDataType,
});

export const IDBState = atom({
  key: "IDBState",
  default: IDBType,
});

export const projectSettingsState = atom({
  key: "projectSettings",
  default: getProjectSettings().projectSettings,
});

export const zoomValueState = atom({
  key: "zoomValueState",
  default: "",
});

export const tooltipDataState = atom({
  key: "tooltipDataState",
  default: tooltipDataType,
});

export const fileInfoState = atom({
  key: "fileInfoState",
  default: {
    path: "",
  },
});

export const restModelsVarsState = atom({
  key: "restModelsVars",
  default: [],
});

export const dbAssetsSwState = atom({
  key: "swState",
  default: swType,
});

export const animationsState = atom({
  key: "animationsState",
  default: animationsType,
});

export const animationsWillRemoveState = atom({
  key: "animationsWillRemove",
  default: animationsType,
});

export const isAnimationsChangedState = atom({
  key: "isAnimationsChanged",
  default: false,
});

//============Workspace==============
export const projectState = atom({
  key: "searchResultsState",
  default: projectsType,
});

export const showCrtModalState = atom({
  key: "showCrtModalState",
  default: false,
});

export const newProjectData = atom({
  key: "newProjectData",
  default: {
    name: "",
    descreption: "",
  },
});

export const isProjectInitedState = atom({
  key: "isProjectInitedState",
  default: true,
});

export const currentWpPageNameState = atom({
  key: "currentWpPageNameState",
  default: "",
});

export const wpTokensState = atom({
  key: "wpTokensState",
  default: /** @type {import("@/helpers/types").WpTokenVars} */ ([]),
});

export const showWpTokensPickerState = atom({
  key: "showWpTokensPickerState",
  default: false,
});

export const wpQueryState = atom({
  key: "wpQueryState",
  default: /** @type {import("@/helpers/types").WPQueryArgs} */ ({}),
});

export const wpCurrentConditionIdState = atom({
  key: "wpCurrentConditionIdState",
  default: "",
});

export const wpCurrentQueryIdState = atom({
  key: "wpCurrentQueryIdState",
  default: "",
});

export const themeIdState = atom({
  key: "themeIdState",
  default: "",
});

export const themesState = atom({
  key: "themesState",
  default: /** @type {import("@/helpers/types").Themes} */ ({}),
});

export const aiChatsState = atom({
  key: "aiChatsState",
  default: /** @type {import("@/helpers/types").Chats} */ ([]),
});

export const aiChatState = atom({
  key: "aiChatState",
  default: /** @type {import("@/helpers/types").Chat} */ (null),
});

export const consoleLogs = atom({
  key: "consoleLogs",
  default: [],
});

export const consoleLogsNotification = atom({
  key: "consoleLogsNotification",
  default: false,
});

export const showUpdateDialogState = atom({
  key: "showDialogState",
  default: false,
});

/**
 * PERFORMANCE FIX:
 *
 * We still keep currentElState.
 * But Layers should not subscribe to the whole currentElState object.
 *
 * This selector reads only selected id.
 */
export const selectedComponentIdSelector = selector({
  key: "selectedComponentIdSelector",
  get: ({ get }) => {
    const currentEl = get(currentElState);
    return currentEl?.currentEl?.id ?? "";
  },
});

/**
 * PERFORMANCE FIX:
 *
 * Every Layer uses this selectorFamily.
 *
 * Why?
 * If we use currentElState directly inside every Layer:
 * one selection => every layer re-renders.
 *
 * With selectorFamily:
 * only old selected layer + new selected layer receive changed boolean.
 */
export const isLayerSelectedSelector = selectorFamily({
  key: "isLayerSelectedSelector",
  get:
    (layerId) =>
    ({ get }) => {
      const selectedId = get(selectedComponentIdSelector);
      return Boolean(layerId) && selectedId === layerId;
    },
});
