import { animationsSavingMsg } from "@/constants/confirms";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import {
  editorStorageInstance,
  styleInfInstance,
} from "@/constants/InfinitelyInstances";
import { current_page_id, current_project_id } from "@/constants/shared";
import {
  animationsState,
  animationsWillRemoveState,
  consoleLogs,
  currentElState,
  isAnimationsChangedState,
  reloaderState,
  showAnimationsBuilderState,
  showComponentsInLeftPanelState,
  showDragLayerState,
  showLayersState,
  showPreviewState,
} from "@/helpers/atoms";
import { defineRoot } from "@/helpers/bridge";
import { addClickClass } from "@/helpers/cocktail";
import { keyframesGetterWorker } from "@/helpers/defineWorkers";
import {
  doInNormal,
  doInNormalAsync,
  doInWordpress,
  doInWordpressAsync,
  emitChange,
  getCurrentPageName,
  getProjectData,
  getProjectSettings,
  getWpPageConfig,
  isNormal,
  isWordpress,
  reorderCss,
} from "@/helpers/functions";
import { opfs } from "@/helpers/initOpfs";
import { iframeType, refType } from "@/helpers/jsDocs";
import { useSetClassForCurrentEl } from "@/hooks/useSetclassForCurrentEl";
import { Icons } from "@/components/Icons/Icons";
import { Loader } from "@/components/Loader";
import { Button } from "@/components/Protos/Button";
import { SwitchButton } from "@/components/Protos/SwitchButton";
import Portal from "@/components/Editor/Portal";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { Canvas, useEditorMaybe } from "@grapesjs/react";
import monacoLoader from "@monaco-editor/loader";
import * as monacoCore from "monaco-editor";
import interact from "interactjs";
import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useRecoilState, useRecoilValue } from "recoil";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useSetWpTokensQueryVars } from "@/hooks/useSetWpTokensQueryVars";
import { useUpdateWpEditorScriptsInBackground } from "@/hooks/useUpdateWpEditorScriptsInBackground";
import { ShowIf } from "@/components/ShowIf";
import { uniqueId } from "lodash";
import { flushSync } from "react-dom";
import { Input } from "@/components/Editor/Protos/Input";
import { useConsoleFeed } from "@/hooks/useConsoleFeed";
import { useUpdateWoTokensWhenDBUpdate } from "@/hooks/useUpdateWoTokensWhenDBUpdate";

const getCanvasElementLabel = (cmp) => {
  if (!cmp) return "";

  return String(
    cmp.getName?.() ||
      cmp.get?.("custom-name") ||
      cmp.get?.("name") ||
      cmp.getType?.() ||
      cmp.get?.("tagName") ||
      cmp.getId?.() ||
      "Element",
  ).trim();
};

const describeCanvasElement = (cmp, extra = {}) => {
  if (!cmp) return null;

  const path = [...(cmp.parents?.() || [])]
    .reverse()
    .filter((parent) => parent.getType?.() !== "wrapper")
    .concat(cmp)
    .map((item) => ({
      id: item.getId?.() || "",
      name: getCanvasElementLabel(item),
      component: item,
    }))
    .filter((item) => item.name);

  return {
    id: cmp.getId?.() || "",
    name: getCanvasElementLabel(cmp),
    path,
    ...extra,
  };
};

const isSameCanvasElementInfo = (prev, next) => {
  if (!prev || !next) return prev === next;

  const pathKey = (info) =>
    (info?.path || [])
      .map((item) => `${item.id}:${item.name}`)
      .join("|");

  return (
    prev.id === next.id &&
    prev.name === next.name &&
    prev.count === next.count &&
    pathKey(prev) === pathKey(next)
  );
};

const OUTLINES_ENABLED_KEY = "outlines_enabled";

const readOutlinesEnabled = () => {
  try {
    const stored = localStorage.getItem(OUTLINES_ENABLED_KEY);
    return stored === null ? true : String(stored) === "true";
  } catch {
    return true;
  }
};

/**
 * Canvas "element edges" switch (bottom bar, right side).
 * Persists the user choice in localStorage and tells the outline plugin to
 * flip live through InfinitelyEvents.outlines.toggle - no reload needed.
 */
const OutlinesToggle = () => {
  const [enabled, setEnabled] = useState(readOutlinesEnabled);

  return (
    <label
      title="Element edges: hover an element to see its outline and name"
      className="flex shrink-0 cursor-pointer items-center gap-2 border-l border-slate-700/70 px-3"
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
        Edges
      </span>
      <SwitchButton
        defaultValue={enabled}
        onSwitch={(value) => {
          setEnabled(value);
          try {
            localStorage.setItem(OUTLINES_ENABLED_KEY, String(Boolean(value)));
          } catch {
            // storage full/blocked - the switch still works for this session
          }
          window.dispatchEvent(
            new CustomEvent(InfinitelyEvents.outlines.toggle, {
              detail: { enabled: Boolean(value) },
            }),
          );
        }}
      />
    </label>
  );
};

const CanvasElementBar = ({ selected, onHoverElement, onSelectElement }) => {
  const items = selected?.path || [];

  return (
    <section
      role="navigation"
      aria-label="Selected element path"
      className="flex h-9 shrink-0 items-stretch border-t border-slate-700/70 bg-[#0b1222] text-xs text-text-primary shadow-[inset_0_1px_0_rgba(148,163,184,0.08),0_-2px_12px_rgba(0,0,0,0.35)]"
      onMouseLeave={() => onHoverElement(null, false)}
    >
      <div className="flex shrink-0 items-center gap-2 border-r border-border-default px-3">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.14)]" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          Path
        </span>
      </div>

      <div className="hideScrollBar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2">
        {!items.length && (
          <span className="truncate text-slate-400">No element selected</span>
        )}

        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;

          return (
            <React.Fragment key={`${item.id}-${index}`}>
              {index > 0 && (
                <span className="shrink-0 text-slate-500" aria-hidden="true">
                  ›
                </span>
              )}

              <button
                type="button"
                aria-current={isCurrent ? "page" : undefined}
                title={`${items
                  .slice(0, index + 1)
                  .map((part) => part.name)
                  .join(" / ")} — hover to highlight, click to select`}
                onMouseEnter={() => onHoverElement(item, true)}
                onMouseLeave={() => onHoverElement(item, false)}
                onFocus={() => onHoverElement(item, true)}
                onBlur={() => onHoverElement(item, false)}
                onClick={() => onSelectElement(item)}
                className={[
                  "min-w-0 max-w-[10rem] cursor-pointer truncate rounded-md px-2 py-1 transition-colors duration-150 outline-none",
                  "focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[#0b1222]",
                  isCurrent
                    ? "bg-sky-400/10 font-semibold text-sky-200 ring-1 ring-sky-400/30 hover:bg-sky-400/20"
                    : "text-slate-400 hover:bg-sky-400/10 hover:text-sky-100",
                ].join(" ")}
              >
                {item.name}
              </button>
            </React.Fragment>
          );
        })}

        {selected?.count > 1 && (
          <span className="ml-1 shrink-0 rounded bg-slate-700/60 px-2 py-0.5 text-[10px] text-slate-300">
            +{selected.count - 1} more
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center border-l border-slate-700/70 text-[10px] text-slate-400">
        <OutlinesToggle />
        <span className="hidden px-3 lg:inline">Hover to highlight · click to select</span>
      </div>
    </section>
  );
};

export const Iframe = () => {
  const showLayers = useRecoilValue(showLayersState);
  const [showAnimBuilder, setShowAnimBuilder] = useRecoilState(
    showAnimationsBuilderState,
  );
  // const [isResize, setIsResize] = useState(false);
  // const [reloader, setReloader] = useRecoilState(reloaderState);
  const [showPreview, setShowPreview] = useRecoilState(showPreviewState);
  // const [showDragLayer, setShowDragLayer] = useRecoilState(showDragLayerState);
  const [animations, setAnimations] = useRecoilState(animationsState);
  const [animationsWillRemove, setAnimationsWillRemove] = useRecoilState(
    animationsWillRemoveState,
  );
  const [saveLoad, setSaveLoad] = useState(false);
  const [isAnimationsChanged, setAnimationsChanged] = useRecoilState(
    isAnimationsChangedState,
  );
  const pageName = localStorage.getItem(current_page_id);

  const urlSrc = (() => {
    if (isNormal()) {
      return pageName.toLowerCase() == "index"
        ? "./index.html"
        : `../pages/${pageName}.html`;
    }

    if (isWordpress()) {
      const wp_config = getWpPageConfig();
      return `${wp_config.link}`;
    }
  })();


  const [previewSrc, setPreviewSrc] = useState(urlSrc);
  const previewIframe = useRef(iframeType);

  // ✅ FIXED: Replaced editorIframe with editorWindow and added previewWindow
  const [previewWindow, setPreviewWindow] = useState(null);
  // const [editorWindow, setEditorWindow] = useState(null);

  const iframeContainer = useRef();
  // const virtualBrowserWindow = useRef(iframeType);
  const editor = useEditorMaybe();
  const projectId = +localStorage.getItem(current_project_id);
  const setStyle = useSetClassForCurrentEl();
  // const [autoAnimate] = useAutoAnimate();
  // const [animatePreviewContainer] = useAutoAnimate();
  const [showLoader, setShowLoader] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [showPreviewLoader, setShowPreviewLoader] = useState(true);
  const [selectedElementInfo, setSelectedElementInfo] = useState(null);
  const elementInfoFrame = useRef(0);
  const breadcrumbHoverRef = useRef(null);
  const editorWrapper = useRef(refType);
  const previewRef = useRef(refType);
  const [showsComponents, setShowsComponents] = useRecoilState(
    showComponentsInLeftPanelState,
  );
  // const [currentEl, setCurrentEl] = useRecoilState(currentElState);
  const [previewIframeClient, setPreviewIframeClient] = useState({
    width: null,
    height: null,
    // NOTE: this is the PREVIEW iframe zoom, not the editor canvas zoom. It
    // is computed by the effect below. The editor canvas zoom atom is NOT
    // subscribed here on purpose: this component renders the whole canvas,
    // and re-rendering it on every zoom change was a real part of the
    // zoom / device-switch jank.
    zoom: 100,
  });

  // const [logs, setLogs] = useRecoilState(consoleLogs);

  // ✅ FIXED: Pass the Window objects to the hook
  // doInNormal(() => {
  // });
  useConsoleFeed();

  // useConsoleFeed(editorWindow, "editor");

  // ✅ FIXED: Listen to GrapesJS events to grab the canvas window dynamically
  // useEffect(() => {
  //   if (!editor) return;

  //   const updateEditorWindow = (ev) => {
  //     // const iframeEl = editor.Canvas.getFrameEl();
  //     // if (iframeEl && iframeEl?.contentWindow) {
  //     //   setEditorWindow(iframeEl.contentWindow);
  //     // }
  //     // alert("updateEditorWindow");
  //     console.log("evoooooooooooo - 2 : ", ev);

  //     const wind = ev?.console ? ev : ev?.window?.console ? ev.window : null;
  //     console.log("evoooooooooooo - 2 window from start loading", ev , wind);
  //     if (wind) {
  //       // setEditorWindow(wind);
  //     }
  //   };

  //   const iframeWindow = editor.Canvas.getFrameEl()?.contentWindow;
  //   if (iframeWindow) {
  //     setEditorWindow(iframeWindow);
  //     console.log("evoooooooooooo - 2 iframe window: ", iframeWindow);
  //   }

  //   editor.on(InfinitelyEvents.storage.loadStart, updateEditorWindow);
  //   // editor.on("canvas", updateEditorWindow);
  //   editor.on("canvas:frame:load", updateEditorWindow);
  //   // editor.on("canvas:frame:load:body", updateEditorWindow);
  //   // editor.on("canvas:ready", updateEditorWindow);

  //   return () => {
  //     editor.off("canvas", updateEditorWindow);
  //     editor.off("canvas:frame:load", updateEditorWindow);
  //     editor.off("canvas:frame:load:body", updateEditorWindow);
  //     editor.off("canvas:ready", updateEditorWindow);
  //     editor.off(InfinitelyEvents.storage.loadStart, updateEditorWindow);
  //   };
  // }, [editor]);

  // useEffect(()=>{
  //   if(!editor) return;

  //   const callback = (ev) => {
  //     setCurrentEl(null);
  //   }

  //   editor.on(InfinitelyEvents.storage.loadStart, callback);
  // }, [editor])

  const saveAnimations = () => {
    if (isAnimationsChanged) {
      setSaveLoad(true);
      setAnimationsChanged("pendding");

      if (animationsWillRemove.length) {
        keyframesGetterWorker.postMessage({
          command: "removeAnimation",
          props: {
            keyframes: animationsWillRemove,
            projectId,
            editorCss: editor.getCss({
              keepUnusedStyles: false,
              avoidProtected: true,
            }),
          },
        });
        const callback = (ev) => {
          const { command, props } = ev.data;
          if (command == "animationsRemoved" && props.done) {
            setAnimationsWillRemove([]);
            keyframesGetterWorker.postMessage({
              command: "saveAnimations",
              props: {
                animations,
                projectId,
                editorCss: editor.getCss({
                  keepUnusedStyles: false,
                  avoidProtected: true,
                }),
              },
            });
            keyframesGetterWorker.removeEventListener("message", callback);
          }
        };

        keyframesGetterWorker.addEventListener("message", callback);
      } else {
        keyframesGetterWorker.postMessage({
          command: "saveAnimations",
          props: {
            animations,
            projectId,
            editorCss: editor.getCss({
              keepUnusedStyles: false,
              avoidProtected: true,
            }),
          },
        });
      }
    }
  };

  useEffect(() => {
    if (!editor) return;
    if (!animations.length) return;
    const callback = async (ev) => {
      const { command, props } = ev.data;
      if (command == "saveAnimations" && props.done) {
        setSaveLoad(false);
        setAnimationsChanged(false);
        await doInWordpressAsync(async () => {
          const projectData = await getProjectData();
          const css =
            projectData.current_inf_meta[
              projectData.currentEditingPage.save_state
            ].css;
          reorderCss(editor, css);
        });

        await doInNormalAsync(async () => {
          const pageName = localStorage.getItem(current_page_id);
          const cssFile = (
            await opfs.getFile(defineRoot(`css/${pageName}.css`))
          ).getOriginFile();
          reorderCss(editor, await cssFile.text());
        });
        emitChange();
      }
    };

    setAnimationsChanged(animations.some((kf) => kf.changed));

    keyframesGetterWorker.addEventListener("message", callback);
    return () => {
      keyframesGetterWorker.removeEventListener("message", callback);
    };
  }, [editor, animations]);

  useEffect(() => {
    if (!editor) return;

    const infCallback = (ev) => {
      const { cssProp, value } = ev.detail;
      setStyle({
        cssProp,
        value,
      });
      editor.refresh({ tools: true });
      editor.Canvas.refresh({ all: true, spots: true });
    };
    styleInfInstance.on(InfinitelyEvents.style.set, infCallback);

    const loadMonaco = () => {
      // monacoLoader.config({
      //   monaco:monacoCore
      // });

      monacoLoader.init().then((monaco) => {
        !window.monaco && (window.monaco = monaco);
        monaco.editor.onDidCreateEditor(() => {
          monaco.worker?.keepAlive?.();
        });
      });
    };

    const loaderStartCallback = () => {
      document.body.classList.add("disable-when-load");
      setLoadError(null);
      setShowLoader(true);
    };

    const loaderEndCallback = () => {
      setShowLoader(false);
      setTimeout(() => {
        document.body.classList.remove("disable-when-load");
      }, 200);
    };

    const loaderFailCallback = (message) => {
      setLoadError(String(message || "Failed to load page"));
      setShowLoader(false);
      setTimeout(() => {
        document.body.classList.remove("disable-when-load");
      }, 200);
    };

    const loaderStartCallbackStorage = () => {};

    const loaderEndCallbackStorage = () => {
      reloadPreview();
    };

    editorStorageInstance.on(
      InfinitelyEvents.storage.loadStart,
      loaderStartCallback,
    );
    editorStorageInstance.on(
      InfinitelyEvents.storage.loadEnd,
      loaderEndCallback,
    );
    editorStorageInstance.on(
      InfinitelyEvents.storage.loadFail,
      loaderFailCallback,
    );

    const selectComponentWhenDeviceChange = () => {
      const sle = editor.getSelected();
      if (!sle) return;
      // alert("sle");
      // editor.Canvas.scrollTo(sle, { behavior: "smooth",  });
      let isOutLine = null;

      const canvasFrameEl = editor.Canvas.getFrameEl();
      // const callback = () => {
      //   // alert ('test');
      //   sle.getEl().scrollIntoView({
      //     behavior: "smooth",
      //     // inline: "start",
      //     block: "start",
      //   });
      //   editor.refresh();
      //   editor.Canvas.refresh();
      //   canvasFrameEl.removeEventListener("transitionend", callback);
      // };

      const callbackEnd = () => {
        canvasFrameEl.removeEventListener("transitionend", callbackEnd);

        editor.Canvas.scrollTo(sle, {
          behavior: "smooth",
          block: "start",
          inline: "nearest",
          force: true,
        });

        editor.refresh();
        editor.Canvas.refresh();

        editor.Canvas.scrollTo(sle, {
          behavior: "smooth",
          block: "center",
          inline: "nearest",
        });

        requestAnimationFrame(() => {
          const body = editor.Canvas.getBody();
          isOutLine && body.classList.add("gjs-dashed");
          const { projectSettings } = getProjectSettings();
          projectSettings.stop_all_animation_on_page
            ? body.classList.add(`inf-stop-all-animations`)
            : body.classList.remove(`inf-stop-all-animations`);
        });
      };

      const callbackStart = () => {
        canvasFrameEl.removeEventListener("transitionstart", callbackStart);
        const body = editor.Canvas.getBody();
        isOutLine = body.classList.contains("gjs-dashed");
        body.classList.add(`inf-stop-all-animations`);
        body.classList.remove("gjs-dashed");
      };

      canvasFrameEl.addEventListener("transitionend", callbackEnd);

      canvasFrameEl.addEventListener("transitionstart", callbackStart);
    };

    // editor.on("canvas:frame:load:body", loadMonaco);
    editor.onReady(loadMonaco);
    editor.on(InfinitelyEvents.storage.loadStart, loaderStartCallback);
    editor.on(InfinitelyEvents.storage.loadEnd, loaderEndCallback);
    editor.on(InfinitelyEvents.storage.loadFail, loaderFailCallback);
    editor.on(InfinitelyEvents.storage.storeStart, loaderStartCallbackStorage);
    editor.on(InfinitelyEvents.storage.storeEnd, loaderEndCallbackStorage);
    editor.on("change:device", selectComponentWhenDeviceChange);
    window.addEventListener("reload:editor", reloadPreview);

    return () => {
      styleInfInstance.off(InfinitelyEvents.style.set, infCallback);
      editor.off("canvas:frame:load:body", loadMonaco);
      editorStorageInstance.off(
        InfinitelyEvents.storage.loadStart,
        loaderStartCallback,
      );
      editorStorageInstance.off(
        InfinitelyEvents.storage.loadEnd,
        loaderEndCallback,
      );
      editorStorageInstance.off(
        InfinitelyEvents.storage.loadFail,
        loaderFailCallback,
      );
      editor.off(InfinitelyEvents.storage.loadStart, loaderStartCallback);
      editor.off(InfinitelyEvents.storage.loadEnd, loaderEndCallback);
      editor.off(InfinitelyEvents.storage.loadFail, loaderFailCallback);
      editor.off(
        InfinitelyEvents.storage.storeStart,
        loaderStartCallbackStorage,
      );
      editor.off(InfinitelyEvents.storage.storeEnd, loaderEndCallbackStorage);
      editor.off("change:device", selectComponentWhenDeviceChange);
      window.removeEventListener("reload:editor", reloadPreview);
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;

    let disposed = false;

    const refreshElementInfo = () => {
      if (disposed || elementInfoFrame.current) return;

      elementInfoFrame.current = requestAnimationFrame(() => {
        elementInfoFrame.current = 0;
        if (disposed) return;

        const selected = editor.getSelected?.();
        const selectedAll = editor.getSelectedAll?.() || [];

        setSelectedElementInfo((prev) => {
          const next = describeCanvasElement(selected, {
            count: selectedAll.length,
          });
          return isSameCanvasElementInfo(prev, next) ? prev : next;
        });
      });
    };

    const refreshEvents = [
      "component:selected",
      "component:deselected",
      "component:update",
      "component:update:components",
      "component:update:custom-name",
      "component:update:name",
      "component:move",
      "component:drag:end",
      "component:add",
      "component:remove",
      "canvas:frame:load",
      "canvas:refresh",
      "change:device",
      InfinitelyEvents.storage.loadEnd,
    ];

    refreshEvents.forEach((event) => editor.on(event, refreshElementInfo));
    refreshElementInfo();

    return () => {
      disposed = true;
      if (elementInfoFrame.current) {
        cancelAnimationFrame(elementInfoFrame.current);
        elementInfoFrame.current = 0;
      }
      refreshEvents.forEach((event) => editor.off(event, refreshElementInfo));
      breadcrumbHoverRef.current = null;
    };
  }, [editor, showPreview]);

  const hoverBreadcrumbElement = (item, hovering) => {
    if (!editor?.Layers) return;

    const component = item?.component || breadcrumbHoverRef.current;
    if (!component) return;

    breadcrumbHoverRef.current = hovering ? component : null;
    editor.Layers.setLayerData(component, { hovered: hovering });
  };

  const selectBreadcrumbElement = (item) => {
    if (!editor?.Layers || !item?.component) return;

    if (breadcrumbHoverRef.current) {
      hoverBreadcrumbElement(null, false);
    }

    const selectable =
      item.component.get?.("selectable") !== false &&
      !item.component.get?.("locked");

    if (!selectable) {
      toast.warn(<ToastMsgInfo msg={"This element is not selectable"} />);
      return;
    }

    (editor.getSelectedAll?.() || []).forEach((component) => {
      if (component !== item.component) {
        editor.Layers.setLayerData(component, { selected: false });
      }
    });

    editor.Layers.setLayerData(item.component, { selected: true });
  };

  useEffect(() => {
    if (!editor) return;

    editor.Canvas.refresh();
    editor.Canvas.refreshSpots({ all: true, spots: true });
    editor.refresh({ tools: true });
  }, [
    showAnimBuilder,
    showLayers,
    showsComponents,
    editor,
    showPreview,
    showLoader,
  ]);

  useEffect(() => {
    if (!showPreview) {
      setPreviewSrc("");
      return;
    }

    setUrlPage();
  }, [showPreview]);

  // useEffect(() => {
  //   if (!previewRef.current) return;
  //   animatePreviewContainer(previewRef.current);
  // }, [previewRef]);

  useEffect(() => {
    if (!previewIframe.current || !previewRef.current) return;
    const wrapperWidth = previewRef.current.offsetWidth;
    previewIframe.current.style.height = previewIframeClient.height
      ? `${previewIframeClient.height}px`
      : "100%";

    let zoomValueHandel;

    if (previewIframeClient.width > wrapperWidth) {
      const zoom = wrapperWidth / previewIframeClient.width;
      previewIframe.current.style.zoom = zoom;
      zoomValueHandel = zoom * 100;
      previewIframe.current.style.width = `100%`;
    } else {
      zoomValueHandel = 100;
      previewIframe.current.style.zoom = `100%`;

      previewIframe.current.style.width = previewIframeClient.width
        ? `${previewIframeClient.width}px`
        : `100%`;
    }

    setPreviewIframeClient({
      ...previewIframeClient,
      zoom: parseFloat(zoomValueHandel.toFixed(2)),
    });
  }, [
    previewRef,
    previewIframe,
    previewIframeClient.width,
    previewIframeClient.height,
    // showPreview,
    // showsComponents
  ]);

  const getReloadUrl = (url) => {
    if (!url) return url;
    return `${url}${url.includes("?") ? "&" : "?"}reload=${Date.now()}`;
  };

  // ✅ FIXED: Extract the window object when the preview iframe loads
  const onPreviewLoad = () => {
    setShowPreviewLoader(false);
    if (previewIframe.current && previewIframe.current.contentWindow) {
      setPreviewWindow(previewIframe.current.contentWindow);
    }
  };

  const setUrlPage = (forceReload = false) => {
    setShowPreviewLoader(true);

    doInNormal(() => {
      const url = getCurrentPageName();
      setPreviewSrc(forceReload ? getReloadUrl(url) : url);
    });

    doInWordpressAsync(async () => {
      const wp_post = getWpPageConfig();
      const projectData = await getProjectData();

      const url = new URL(wp_post.link);

      url.searchParams.set(
        "save_state",
        projectData.currentEditingPage.save_state,
      );

      url.searchParams.set("mode", "preview");

      if (forceReload) {
      }
      url.searchParams.set("reload", Date.now());

      console.log(url.toString(), "url.toString()");

      setPreviewSrc(url.toString());
    });
  };

  const reloadPreview = () => {
    setShowPreviewLoader(true);
    setUrlPage(true);
  };

  useShortcuts();
  useSetWpTokensQueryVars();
  useUpdateWpEditorScriptsInBackground();
  useUpdateWoTokensWhenDBUpdate();

  return (
    <section className="relative bg-[#aaa] h-full min-w-0 flex-1 animate-go-to auto-animate">
      {showsComponents.animationsBuilder && (
        <section className="grid place-items-center p-2 absolute top-0 left-0 z-[120] bg-blue-900/40  isolate w-full h-full">
          <section className="flex flex-col items-center justify-center self-center p-3 bg-surface-secondary shadow-2xl shadow-slate-950 rounded-lg gap-5">
            <figure className="relative w-fit">
              {Icons.animation(undefined, undefined, "#2563eb", 60, 60)}
            </figure>
            <h1 className="font-bold text-center text-white text-2xl">
              <span className="text-blue-600 font-bold text-2xl"> </span>
              You Are In Animations Builder Mode
              <span className="text-blue-600 font-bold text-2xl"> </span>
            </h1>

            <section className="flex gap-2">
              <Button
                className="bg-[crimson!important] font-semibold"
                onClick={(ev) => {
                  if (isAnimationsChanged) {
                    const cnfrm = confirm(animationsSavingMsg);
                    if (cnfrm) {
                      setAnimationsChanged(false);
                      setAnimations([]);
                      setShowsComponents((prev) => {
                        return {
                          ...prev,
                          animationsBuilder: false,
                        };
                      });
                    }
                  } else {
                    setShowsComponents((prev) => {
                      return {
                        ...prev,
                        animationsBuilder: false,
                      };
                    });
                  }
                }}
              >
                Close
              </Button>

              <Button
                disabled={!isAnimationsChanged || saveLoad}
                onClick={(ev) => {
                  if (!isAnimationsChanged) {
                    toast.info(
                      <ToastMsgInfo msg={`You did not do any change!`} />,
                    );
                  }
                  saveAnimations();
                }}
              >
                Save
              </Button>
            </section>
          </section>
        </section>
      )}

      <section
        id="editor-wrapper"
        ref={editorWrapper}
        style={{
          width: "100%",
          height: showPreview || showLoader ? "100%" : "calc(100% - 2.25rem)",
          // overflow: "hidden",
        }}
        className="bg-surface-tertiary justify-center flex items-center animate-go-to"
      >
        <Canvas
          id="editor-canvas"
          label="Canvas"
          // dir="rtl"

          aria-label="Editor"
          className=" !w-full !h-full animate-go-to "
          style={{
            // direction:'rtl',
            // visibility:'hidden',
            display:
              !showPreview || (showLoader && !showPreview) ? "block" : "none",
            // opacity: !showPreview || showLoader ? "1" : "0",
            // isolation: "isolate",
            // willChange: "transform, opacity, height, width",
          }}
        />

        <ShowIf condition={showPreview}>
          <main
            id="preview-container"
            className={`relative h-full! w-full! flex grow-0 max-w-full  bg-surface-main animate-go-to`}
            ref={iframeContainer}
          >
            <section
              ref={previewRef}
              className="h-full w-full max-w-full flex flex-col"
            >
              <header className="w-full p-2 bg-surface-tertiary flex justify-between  gap-2 border-b  grow-0 border-b-slate-600">
                <section className="flex-1  flex grow-0 gap-2">
                  <Input
                    type="number"
                    placeholder="Width"
                    className="w-25 bg-surface-secondary"
                    value={previewIframeClient.width || ""}
                    onInput={(e) => {
                      setPreviewIframeClient({
                        ...previewIframeClient,
                        width: e.target.value,
                      });
                    }}
                  />

                  <Input
                    type="number"
                    placeholder="Height"
                    className="w-25 bg-surface-secondary"
                    value={previewIframeClient.height || ""}
                    onInput={(e) => {
                      setPreviewIframeClient({
                        ...previewIframeClient,
                        height: e.target.value,
                      });
                    }}
                  />

                  <Input
                    type="number"
                    placeholder="Zoom"
                    className="w-25 bg-surface-secondary"
                    value={previewIframeClient?.zoom}
                    onInput={(e) => {
                      if (e.target.value < 0) {
                        setPreviewIframeClient({
                          ...previewIframeClient,
                          zoom: 0,
                        });
                        return;
                      }

                      setPreviewIframeClient({
                        ...previewIframeClient,
                        zoom: e.target.value,
                      });
                    }}
                  />

                  <h1 className="text-slate-200 font-medium p-2 rounded-lg bg-surface-secondary text-nowrap overflow-hidden text-ellipsis">
                    {(() => {
                      try {
                        if (
                          previewSrc.startsWith("./") ||
                          previewSrc.startsWith("../")
                        ) {
                          return decodeURIComponent(previewSrc);
                        }

                        const url = new URL(previewSrc);
                        return decodeURIComponent(previewSrc);
                      } catch {
                        return previewSrc;
                      }
                    })()}
                  </h1>
                </section>

                <section className="w-fit flex gap-2 items-center justify-end">
                  <button onClick={reloadPreview}>
                    {Icons.refresh({ width: 20, height: 20 })}
                  </button>
                </section>
              </header>

              {showPreviewLoader && (
                <section className=" w-full h-full z-[1] !opacity-[1] shrink-0!  shadow-red-300  bg-surface-secondary flex justify-center items-center animate-go-to">
                  <Loader zIndex={1} />
                </section>
              )}

              <iframe
                className="w-full h-full shrink-0! self-center transition-all hideScrollBar"
                ref={previewIframe}
                id="preview"
                src={previewSrc}
                allowFullScreen
                onLoad={onPreviewLoad}
                style={{
                  width: previewIframeClient.width
                    ? `${previewIframeClient.width}px`
                    : undefined,
                  height: previewIframeClient.height
                    ? `${previewIframeClient.height}px`
                    : undefined,
                  zoom: previewIframeClient.zoom
                    ? `${previewIframeClient.zoom}%`
                    : undefined,
                  opacity: showPreviewLoader ? 0 : 1,
                  visibility: showPreviewLoader ? "hidden" : "visible",
                }}
              />
            </section>
          </main>
        </ShowIf>
      </section>

      {!showPreview && !showLoader && loadError && (
        <section className="absolute inset-0 z-[2] bg-surface-secondary flex flex-col gap-3 justify-center items-center px-6 text-center">
          <h2 className="text-base font-semibold text-text-primary">
            Page could not be loaded into the canvas
          </h2>
          <p className="max-w-3xl text-sm text-slate-400 break-words">
            {loadError}
          </p>
          <Button
            onClick={() => {
              setLoadError(null);
              editor.load();
            }}
          >
            Retry
          </Button>
        </section>
      )}

      {!showPreview && !showLoader && !loadError && (
        <CanvasElementBar
          selected={selectedElementInfo}
          onHoverElement={hoverBreadcrumbElement}
          onSelectElement={selectBreadcrumbElement}
        />
      )}

      {showLoader && !showPreview && (
        <section className="absolute top-0 left-0 w-full h-full  z-[1] bg-surface-secondary flex justify-center items-center ">
          <Loader zIndex={1} />
        </section>
      )}
    </section>
  );
};
