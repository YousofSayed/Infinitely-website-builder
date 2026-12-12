import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { wp_get_post_id } from "@/Apps/wordpress/functions_ui";
import {
  open_code_manager_modal,
  open_deploy_modal,
} from "@/constants/InfinitelyCommands";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { editorContainerInstance } from "@/constants/InfinitelyInstances";
import {
  CANVAS_TRANSITION_DURATION,
  current_project_id,
  inf_symbol_Id_attribute,
  preview_url,
} from "@/constants/shared";
import {
  animationsState,
  asideControllersNotifiresState,
  cmdsBuildState,
  cmpRulesState,
  currentElState,
  isAnimationsChangedState,
  mediaConditionState,
  previewContentState,
  ruleState,
  showPreviewState,
  zoomValueState,
} from "@/helpers/atoms";
import { wp_preview_bc } from "@/helpers/channels";
import {
  addClickClass,
  createBlobFileAs,
  html,
  transformToNumInput,
  uniqueID,
} from "@/helpers/cocktail";
import { db } from "@/helpers/db";
import {
  fetcherWorker,
  offlineInstallerWorker,
  pageBuilderWorker,
} from "@/helpers/defineWorkers";
import {
  buildGsapMotionsScript,
  buildScriptFromCmds,
  callWorkerCommand,
  doInNormal,
  doInWordpress,
  doInWordpressAsync,
  exportProject,
  getComponentRules,
  getCurrentPageName,
  getProjectData,
  getProjectId,
  getProjectSettings,
  getWpPageConfig,
  getWpRestBase,
  gjsComponentsToJSON,
  isNormal,
  isWordpress,
  preventSelectNavigation,
  reorderCss,
  shareProject,
  wpWorkerCallbackMaker,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { detectedType } from "@/helpers/jsDocs";
import { useNotifiers } from "@/hooks/useNotifiers";
import { Icons } from "@/components/Icons/Icons";
import { Loader } from "@/components/Loader";
import { Button } from "@/components/Protos/Button";
import { Hr } from "@/components/Protos/Hr";
import { Li } from "@/components/Protos/Li";
import { OptionsButton } from "@/components/Protos/OptionsButton";
import { ScrollableToolbar } from "@/components/Protos/ScrollableToolbar";
import {
  UlContextProvider,
  useUlContext,
} from "@/components/Protos/UlProvider";
import { PagesSelector } from "@/components/Editor/PagesSelector";
import { IframeControllers } from "@/components/Editor/Protos/IframeControllers";
import { Input } from "@/components/Editor/Protos/Input";
import { Select } from "@/components/Editor/Protos/Select";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useEditorMaybe } from "@grapesjs/react";
import { minify } from "csso";
import { useLiveQuery } from "dexie-react-hooks";
import { cloneDeep, isPlainObject, isString } from "lodash";
import { toast } from "react-toastify";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import { Wordpress } from "../Protos/wordpress/Wordpress";
import { OverflowList } from "react-responsive-overflow-list";
import { wp_get_media_files_by_slugs } from "@/Apps/wordpress/functions";
import {
  checkFeatureLimit,
  checkFeaturesLimit,
} from "@/helpers/projectPlanLimit";
import { usePlanLimitDialog } from "@/hooks/usePlanLimitDialog";
import { electronApi } from "@/utils/electronApi";

// export const HomeHeader = () => <h1>helo</h1>
export const HomeHeader = memo(() => {
  const editor = useEditorMaybe();
  const widthRef = useRef("");
  const heightRef = useRef("");
  const customDevice = useRef();
  const [showPreview, setShowPreview] = useRecoilState(showPreviewState);
  const [currentEl, setCurrentEl] = useRecoilState(currentElState);
  const [zoomValue, setZoomValue] = useRecoilState(zoomValueState);
  const [mediaValue, setMediaValue] = useState("");
  const [detectedMedia, setDetectedMedia] = useState(detectedType);
  const [sizeAutoAnimate] = useAutoAnimate();
  const [widthMedia, setWidthMedia] = useState();
  const { selectedId, setSeletedId } = useUlContext();
  const [cmpRules, setCmpRules] = useRecoilState(cmpRulesState);
  const [mediaCond, setMediaCond] = useRecoilState(mediaConditionState);
  const [publish, setPublish] = useState(false);
  const [storeLoad, setStoreLoad] = useState(false);
  const [asideControllersNotifires, setAsideControllersNotifires] =
    useRecoilState(asideControllersNotifiresState);
  const [animatedRefForPublishBtn] = useAutoAnimate();
  const projectId = +localStorage.getItem(current_project_id);

  const [dimansions, setDimaonsion] = useState({
    width: "",
    height: "",
  });

  const { showPlanLimitDialog } = usePlanLimitDialog();

  useLiveQuery(async () => {
    await doInWordpressAsync(async () => {
      const projectData = await getProjectData();
      // console.log(
      //   "publish state :",
      //   Boolean(projectData.currentEditingPage?.need_publish_to_wp),
      //   Boolean(projectData?.scripts_need_to_publish),
      // );

      return setPublish(
        Boolean(projectData.currentEditingPage?.need_publish_to_wp),
        //  ||
        //   Boolean(projectData?.scripts_need_to_publish),
      );
    });
  });

  const setMediaConditon = (value) => {
    setMediaCond(value);
    setMediaValue(value);
    editor.getConfig().mediaCondition = value;
    localStorage.setItem("media-condition", value);
  };
  // const [pages, setPages] = useState([]);

  const setCustomDevice = (prop, value) => {
    prop == "width" && (widthRef.current = value);
    prop == "height" && (heightRef.current = value);
    console.log("new value", value, prop);
    const uid = uniqueID();

    if (!value) {
      editor.DeviceManager.select("desktop");
      return;
    }
    const newDevice = {
      name: uid,
      id: uid,
      width: widthRef.current + "px",
      height: heightRef.current + (heightRef.current && "px") || undefined,
      widthMedia: widthRef.current ? widthRef.current + "px" : undefined,
      // priority: +widthRef.current,
    };
    const deviceManager = editor.Devices;
    const devices = deviceManager
      .getAll()
      .toArray()
      .map((dev) => dev.attributes);

    editor.DeviceManager.remove(customDevice.current);

    const concatedArray = devices.concat(newDevice);
    concatedArray.sort((a, b) => {
      const wa = parseFloat(a.widthMedia) || Infinity; // Desktop last
      const wb = parseFloat(b.widthMedia) || Infinity;
      return wa - wb;
    });

    // console.log("new devices : ", devices);

    const newDevices = cloneDeep(
      concatedArray.reverse().map((dev, i) => {
        dev = {
          ...dev,
          priority: i + 1,
        };
        // .set({ priority: i + 1 });
        return dev;
      }),
    );

    const newDeviceWithNewPiriority = newDevices.find(
      (dev) => dev.name === uid,
    );
    // console.log(`new deivce : `, newDeviceWithNewPiriority);

    customDevice.current = editor.DeviceManager.add(newDeviceWithNewPiriority);

    editor.setDevice(uid);
    editor.trigger("inf:rules:update");
  };

  /**
   * Notify the panels that the current element is still the same one.
   *
   * The old code stored `JSON.stringify(editor.getSelected())` (the WHOLE
   * component model, serialized on every keystroke of the width field) and,
   * on the height field, the live DOM element. Both were extremely expensive
   * and wrote a shape (`currentEl` as a string / as an HTMLElement) that the
   * `currentElState` subscribers do not expect - it made every subscriber
   * re-render with an invalid selection.
   *
   * Now it writes the same shape as the rest of the app ({ id }) and it
   * keeps the previous object when nothing changed, so Recoil does not fan
   * out to every subscriber for nothing.
   */
  const notifyCurrentEl = () => {
    const id = editor.getSelected()?.getId?.();

    if (!id) return;

    setCurrentEl((prev) => {
      if (prev?.currentElId === id && prev?.currentEl?.id === id) return prev;

      return {
        ...prev,
        currentEl: { id },
        currentElId: id,
      };
    });
  };

  const formatZoom = (value) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return "";
    const rounded = Math.round(n * 100) / 100;
    return String(rounded);
  };

  const zoomApplyTimer = useRef(0);
  const zoomApplyFrame = useRef(0);
  const zoomRestoreTimer = useRef(0);
  const forceZoomSyncRef = useRef(false);

  const cancelScheduledZoom = () => {
    if (zoomApplyTimer.current) {
      clearTimeout(zoomApplyTimer.current);
      zoomApplyTimer.current = 0;
    }
    if (zoomApplyFrame.current) {
      cancelAnimationFrame(zoomApplyFrame.current);
      zoomApplyFrame.current = 0;
    }
  };

  const zoomInputEl = () => document.querySelector('[data-zoom-input="true"]');

  // Writes the zoom back into the input. When the restore happened while the
  // field had focus, the restored text is selected so the next keystroke
  // replaces it instead of appending to it.
  const showZoomValue = (value) => {
    setZoomValue(value);

    const input = zoomInputEl();
    if (!input || document.activeElement !== input) return;

    requestAnimationFrame(() => {
      const el = zoomInputEl();
      if (!el || document.activeElement !== el) return;
      // Only select when the user did not start typing in the meantime.
      if (el.value === value) el.select?.();
    });
  };

  const restoreMainZoom = () => {
    if (!editor) return;

    // `addDevices` owns the zoom-to-fit calculation: ask it to drop the
    // manual zoom and compute the main zoom again.
    forceZoomSyncRef.current = true;
    editor.trigger(InfinitelyEvents.devices.update_zoom, { value: false });

    if (zoomRestoreTimer.current) clearTimeout(zoomRestoreTimer.current);
    zoomRestoreTimer.current = setTimeout(() => {
      zoomRestoreTimer.current = 0;
      forceZoomSyncRef.current = false;

      const container = editor?.getContainer?.();
      const z = Number.parseFloat(container?.style?.zoom);
      if (!Number.isFinite(z) || z <= 0) return;

      showZoomValue(formatZoom(z * 100));
    }, 200);
  };

  const applyZoomValue = useCallback((raw) => {
    const container = editor?.getContainer?.();
    const num = Number(raw);

    if (!container || !Number.isFinite(num) || num <= 0) return false;

    // Clamp to a sane range so a stray value cannot break the canvas.
    const clamped = Math.min(300, Math.max(1, num));
    const factor = String(clamped / 100);

    // A manually typed zoom wins over the automatic zoom-to-fit until the
    // panel is really resized or the device changes again.
    editor.trigger(InfinitelyEvents.devices.update_zoom, { value: true });

    container.setAttribute("zooming", "true");
    if (container.style.zoom !== factor) {
      let zoomObserver = null;
      const iframe = editor.Canvas.getFrameEl();

      if (container && iframe && iframe.contentDocument) {
        
        let previousZoom = zoomValue;
        
        zoomObserver = new MutationObserver(() => {
          const currentZoom = factor; // Read the current zoom value from the container's style
          
          if (currentZoom !== previousZoom) {
            // alert(
            //   "Zoom observer is active. Resize the panel or change zoom to see console logs.",
            // );
            console.log("Zoom changed:", previousZoom, "→", currentZoom);

            previousZoom = currentZoom;

            // Your code here
            iframe.contentDocument.body.classList.add("hide-while-zoom");

          }
        });

        zoomObserver.observe(container, {
          attributes: true,
          attributeFilter: ["style", "class"],
        });
      }
      container.style.zoom = factor;

      setTimeout(() => {
        zoomObserver && zoomObserver.disconnect();
        iframe.contentDocument.body.classList.remove("hide-while-zoom");
        zoomObserver = null;
      }, 30);
    }

    // Keep the rest of the editor (header display, MCP bridge) in sync.
    editorContainerInstance.emit(InfinitelyEvents.editorContainer.update, {
      value: factor,
    });

    return true;
  } , [editor, zoomValue]);

  const scheduleZoomApply = (raw) => {
    // Let typing settle for a moment and then apply on the next frame.
    // Every apply re-lays out the canvas, so applying on every keystroke
    // (typing "150" would zoom to 1% and 15% first) is what makes the
    // canvas stutter. 300 ms collapses a normal typed value into one apply.
    if (zoomApplyTimer.current) clearTimeout(zoomApplyTimer.current);
    if (zoomApplyFrame.current) cancelAnimationFrame(zoomApplyFrame.current);

    zoomApplyTimer.current = setTimeout(() => {
      zoomApplyTimer.current = 0;
      zoomApplyFrame.current = requestAnimationFrame(() => {
        zoomApplyFrame.current = 0;
        applyZoomValue(raw);
      });
    }, 300);
  };

  const zoomCallback = (ev) => {
    const { value } = ev.detail;
    const forced = forceZoomSyncRef.current;

    if (!forced && document.activeElement?.dataset?.zoomInput === "true") {
      return;
    }

    if (forced) {
      forceZoomSyncRef.current = false;
    }

    const factor = Number(value);
    if (!Number.isFinite(factor) || factor <= 0) {
      setZoomValue("");
      return;
    }

    showZoomValue(formatZoom(factor * 100));
  };

  const publishToWp = async () => {
    let tId = toast.loading(<ToastMsgInfo msg={`Publish to wordpress...✨`} />);
    const res_base = getWpRestBase();
    const wp_post = getWpPageConfig();
    const projectId = +localStorage.getItem(current_project_id);
    const projectData = await getProjectData();
    const { projectSettings } = getProjectSettings();
    const symbols = editor
      .getWrapper()
      .find(`[${inf_symbol_Id_attribute}]`)
      .map((cmp) => {
        const symbol_id = cmp.getAttributes()[inf_symbol_Id_attribute];

        if (!symbol_id) return null;

        return {
          symbol_id,
          post_meta: {
            inf_meta: {
              before_save: "__DELETE__",
              saved: {
                html: gjsComponentsToJSON(cmp, true),
                css: minify(
                  getComponentRules({
                    editor,
                    cmp,
                    nested: true,
                  }).stringRules,
                ).css,
              },
            },
          },
        };
      })
      .filter(Boolean);

    console.log("symbols before publish ", symbols);

    let steps = 0;
    const max_steps = 2 + Number(Boolean(symbols.length));
    setPublish(false);

    const afterSave = async () => {
      steps++;
      if (steps >= max_steps) {
        await db.projects.update(projectId, {
          scripts_need_to_publish: false,
          scripts_need_arranged: false,
          projectSetting: projectSettings,
          save_state: "saved",
          current_inf_meta: {
            before_save: {
              ...(projectData?.current_inf_meta?.before_save || {}),
            },
            saved: {
              ...(projectData?.current_inf_meta?.before_save || {}),
            },
          },
          currentEditingPage: {
            need_publish_to_wp: false,
            save_state: "saved",
          },
        });
        wp_preview_bc.postMessage({
          props: {
            url: wp_post.link,
            mode: "preview",
            save_state: "saved",
          },
        });
        toast.done(tId);
      }
    };

    // wp_update_symbols
    symbols.length &&
      wpWorkerCallbackMaker(
        offlineInstallerWorker,
        "wp_update_symbols",
        {
          symbols,
          projectId,
        },
        async (res) => {
          console.log("wp_update_symbols", res);
          if (res.done) {
            await afterSave();
            toast.success(<ToastMsgInfo msg={`Symbols updated 💙`} />);
          } else {
            toast.dismiss(tId);
            toast.error(<ToastMsgInfo msg={`Faild to update symbols 😡`} />);
            throw new Error(`Faild to update symbols 😡 , why?`);
          }
        },
      );

    // wp_update_meta;
    wpWorkerCallbackMaker(
      fetcherWorker,
      "wp_update_meta",
      {
        projectId,
        post_id: wp_get_post_id(),
        post_type: wp_post.post_type,
        meta_key: "inf_meta",
        merge: true,
        meta_value: {
          before_save: null,
          saved: {
            ...(projectData?.current_inf_meta?.before_save || {}),
          },
        },
      },
      async (res) => {
        if (res.done) {
          await afterSave();
          toast.success(
            <ToastMsgInfo msg={`Your amazing edits published 💙`} />,
          );
        } else {
          toast.dismiss(tId);
          toast.error(<ToastMsgInfo msg={`Post Edits not published 😡`} />);
          throw new Error(`User Edits not published 😡 , why?`);
        }
      },
    );

    // wp_update_option;
    wpWorkerCallbackMaker(
      infinitelyWorker,
      "wp_update_option",
      {
        optionName: "inf_config",
        value: { ...projectData, currentEditingPage: {}, current_inf_meta: {} },
        projectId,
        merge: true,
      },
      async (res) => {
        if (res.done) {
          await afterSave();
          toast.success(<ToastMsgInfo msg={`Config merged 💙`} />);
        } else {
          toast.dismiss(tId);
          toast.error(<ToastMsgInfo msg={`Config not published 😡`} />);
          throw new Error(`User Config not published 😡 , why?`);
        }
      },
    );
  };

  useEffect(() => {
    if (!editor) return;
    const saveStart = () => {
      setPublish(false);
      setStoreLoad(true);
    };

    const saveEnd = () => {
      setStoreLoad(false);
    };

    editor.on(InfinitelyEvents.storage.storeStart, saveStart);
    editor.on(InfinitelyEvents.storage.storeEnd, saveEnd);

    return () => {
      editor.off(InfinitelyEvents.storage.storeStart, saveStart);
      editor.off(InfinitelyEvents.storage.storeEnd, saveEnd);
    };
  }, [editor]);

  useEffect(() => {
    if (!(editor && editor.getContainer())) return;
    // console.log('html editor : ' , editor.getWrapper().getInnerHTML({withProps:true , withScripts: true}));
    // getHtml({withProps:true , asDocument:false , })
    const initialZoom = Number.parseFloat(editor.getContainer().style.zoom);
    setZoomValue(initialZoom > 0 ? formatZoom(initialZoom * 100) : "");

    const changeDeviceCallback = () => {
      const currentDeviceName = editor.getDevice();

      const currentDevice = editor.Devices.get(currentDeviceName);
      setDimaonsion({
        height: parseFloat(currentDevice.attributes.height) || "",
        width:
          currentDevice.getName().toLowerCase() === "desktop"
            ? ""
            : parseFloat(currentDevice.attributes.widthMedia) || "",
      });
      setMediaValue(
        currentDevice.getName().toLowerCase() === "desktop"
          ? ""
          : editor.config.mediaCondition,
      );
    };

    // `reorderCss` serializes, minifies, re-parses and resets the whole
    // stylesheet. Selecting a device does NOT change the CSS, so only run it
    // when the device list changes or when the editor is ready. Running it
    // on every switch was a real synchronous hitch before paint.
    const devicesChangedCallback = () => {
      changeDeviceCallback();
      reorderCss(editor);
    };

    editor.on("change:device", changeDeviceCallback);
    editor.on(InfinitelyEvents.devices.update, devicesChangedCallback);
    editor.onReady(devicesChangedCallback);
    // setMediaValue(editor.config.mediaCondition);

    return () => {
      editor.off("change:device", changeDeviceCallback);
      editor.off(InfinitelyEvents.devices.update, devicesChangedCallback);
    };
  }, [editor]);

  /**
   * The signature of the detected media state.
   *
   * The state is written on every selection change. A new object re-renders
   * the whole header (and the device icons with the blue notifier dots), so
   * the previous object is kept when the content did not change.
   */
  const detectedMediaSignature = (media) => {
    if (!media) return "";

    return [
      media.desktop?.length || 0,
      media.tablet?.length || 0,
      media.mobile?.length || 0,
      (media.others || []).join(","),
    ].join("|");
  };

  useEffect(() => {
    if (!editor) return;
    if (!currentEl.currentEl) return;
    // if (!cmpRules.length) return;
    if (!cmpRules.length) {
      setDetectedMedia((prev) =>
        detectedMediaSignature(prev) === detectedMediaSignature(detectedType)
          ? prev
          : cloneDeep(detectedType),
      );
      return;
    }

    // const rules = cmpRules;

    const newDetected = cloneDeep(detectedType);

    // ?.filter(
    //   (rule) =>
    //     !["prefers-reduced-motion", "prefers-color-scheme"].some((ex) =>
    //       rule?.atRuleParams?.includes?.(ex),
    //     ),
    // )
    for (const rule of cmpRules.filter(
      (rule) => rule.atRuleType?.toLowerCase() === "media" || !rule.atRuleType,
    )) {
      // NOTE: no console.log here - this runs for every rule on every
      // selection change and logging the whole rules array froze the editor.
      if (!rule.atRuleParams && rule.rule) {
        newDetected.desktop.push(true);
      } else if (
        rule.atRuleParams &&
        rule.atRuleParams.includes("max-width") &&
        rule.atRuleParams.includes("900px")
      ) {
        newDetected.tablet.push(true);
      } else if (
        rule.atRuleParams &&
        rule.atRuleParams.includes("max-width") &&
        rule.atRuleParams.includes("480px")
      ) {
        newDetected.mobile.push(true);
      } else if (rule.atRuleParams) {
        const value = rule.atRuleParams.replace(/\(|\)/gi, "");
        newDetected.others.push(
          rule.atRuleType?.toLowerCase?.() === "media" || !rule.atRuleType
            ? value
            : {
                title: `${value} (${rule.atRuleType})`,
                value: value,
              },
        );
      }
    }

    newDetected.others = [...new Set(newDetected.others)];
    setDetectedMedia((prev) =>
      detectedMediaSignature(prev) === detectedMediaSignature(newDetected)
        ? prev
        : newDetected,
    );
    // NOTE: the old code logged the whole rules array here on every change.
    // That is a huge object graph printed on every selection - it was a real
    // cost in the editor, so it is gone.
  }, [currentEl, editor, cmpRules, ruleState]);

  useEffect(() => {
    if (!editor) return;
    editorContainerInstance.on(
      InfinitelyEvents.editorContainer.update,
      zoomCallback,
    );

    const deviceChange = () => {
      if (!editor.getDevice()) return;

      const widthMedia = editor.Devices.get(editor.getDevice())
        ?.getWidthMedia?.()
        ?.match?.(/\d+/gi)?.[0];

      // console.log('widthMedia : ' , widthMedia);

      setWidthMedia(+widthMedia);
    };

    editor.on("change:device", deviceChange);
    editor.on("canvas:frame:load:body", deviceChange);

    return () => {
      editorContainerInstance.off(
        InfinitelyEvents.editorContainer.update,
        zoomCallback,
      );
      editor.off("change:device", deviceChange);
      editor.off("canvas:frame:load:body", deviceChange);
    };
  }, [editor]);

  useNotifiers();

  const [shareBusy, setShareBusy] = useState(false);
  const shareEpochRef = useRef(0);
  const shareProjectIdRef = useRef(0);

  // Normal desktop projects share a live whole-project preview. WordPress and
  // browser sessions keep the original project-file share flow.
  const createLiveShareLink = async () => {
    // Invalidate any older file-share worker callback so it cannot overwrite
    // the live URL with `workspace?file=...` after this button is pressed.
    shareEpochRef.current += 1;
    const shareEpoch = shareEpochRef.current;
    const mcpApi = electronApi?.mcp;
    if (!electronApi?.isDesktop || !mcpApi?.shareLink || !isNormal()) {
      toast.info(
        <ToastMsgInfo msg="Live links are available for normal desktop projects." />,
      );
      return;
    }

    const currentId = Number(projectId) || 0;
    const writeLiveUrl = async (url) => {
      // Renderer clipboard is instant; main-process clipboard is the fallback
      // for a stale renderer permission state. Either way the exact live URL is
      // written, so an old file-share URL can never remain in the clipboard.
      try {
        await navigator.clipboard.writeText(url);
        return true;
      } catch {
        try {
          await mcpApi.shareCopy();
          return true;
        } catch {
          return false;
        }
      }
    };

    // Fast path: main already owns the running public tunnel. Copy its exact
    // URL immediately instead of re-reading IndexedDB or waiting for a tunnel
    // handshake again.
    let existing = null;
    try {
      if (typeof mcpApi.shareStatus === "function") {
        existing = await mcpApi.shareStatus();
      }
    } catch {
      // A stale status must never block creating a fresh link.
    }
    const existingId = Number(existing?.projectId) || shareProjectIdRef.current;
    if (
      existing?.running &&
      existing.url &&
      currentId &&
      (!existingId || existingId === currentId)
    ) {
      shareProjectIdRef.current = existingId || currentId;
      const copied = await writeLiveUrl(existing.url);
      if (shareEpoch !== shareEpochRef.current) return;
      if (!copied) {
        toast.error(
          <ToastMsgInfo msg="Live link was created but could not be copied." />,
        );
        return;
      }
      const count = existing.pageCount || existing.pages?.length || 0;
      toast.info(
        <ToastMsgInfo
          msg={`Live link copied — all ${count} pages are shared 💙`}
        />,
        { progressClassName: "bg-brand-primary" },
      );
      return;
    }

    setShareBusy(true);
    try {
      const payload = {
        id: currentId || undefined,
        app_type: "normal",
        refresh: false,
      };
      if (!payload.id) {
        const projectData = await getProjectData();
        payload.id = projectData?.id;
        payload.name = projectData?.name;
        payload.projectName = projectData?.name;
      }
      const status = await mcpApi.shareLink(payload);
      if (!status?.url) {
        throw new Error(status?.error || "Live link was not created.");
      }
      if (shareEpoch !== shareEpochRef.current) return;
      shareProjectIdRef.current = Number(status.projectId) || payload.id || 0;
      const copied = await writeLiveUrl(status.url);
      if (!copied)
        throw new Error("Live link was created but could not be copied.");
      const count = status.pageCount || status.pages?.length || 0;
      toast.info(
        <ToastMsgInfo
          msg={`Live link copied — all ${count} pages are shared 💙`}
        />,
        { progressClassName: "bg-brand-primary" },
      );
    } catch (error) {
      toast.error(
        <ToastMsgInfo msg={String(error?.message || error).slice(0, 180)} />,
      );
    } finally {
      setShareBusy(false);
    }
  };

  const tools = useMemo(() => {
    return [
      <IframeControllers />,
      // <Hr />,
      <Li
        onClick={() => {
          editor.runCommand(open_code_manager_modal);
        }}
        title="Code manager"
        className="shrink-0"
      >
        {Icons.code({ strokWidth: 3 })}
      </Li>,

      <Li
        title="preview mode"
        icon={Icons.watch}
        onClick={(ev) => {
          // localStorage.setItem(preview_url, getCurrentPageName());
          // window.open(`/preview/${getCurrentPageName()}`, "_blank");

          setShowPreview((old) => !old);
        }}
        className="shrink-0"
      />,

      <Li
        title="show in frontend"
        icon={Icons.showInFrontEnd}
        isObjectParamsIcon
        onClick={(ev) => {
          doInNormal(() => {
            localStorage.setItem(preview_url, getCurrentPageName());
            const url = `/${getCurrentPageName()}`;

            !electronApi.isDesktop && window.open(url, "infinitely-preview");
            electronApi.isDesktop &&
              electronApi.openAppWindow(
                new URL(url, window.location.href).href,
              );
          });

          doInWordpress(async () => {
            localStorage.setItem(preview_url, getCurrentPageName());
            const wp_post = getWpPageConfig();
            const projectData = await getProjectData();
            const url = `/wordpress/preview?url=${wp_post.link}&save_state=${projectData.currentEditingPage.save_state}&mode=preview`;

            !electronApi.isDesktop && window.open(url, "infinitely-preview");
            electronApi.isDesktop &&
              electronApi.openAppWindow(
                new URL(url, window.location.href).href,
              );
          });
        }}
        className="shrink-0"
      />,

      <Li
        icon={Icons.save}
        title="save"
        justHover={true}
        className="shrink-0"
        onClick={() => {
          editor.store();
        }}
      />,

      <Li
        icon={Icons.share}
        title="share"
        isObjectParamsIcon
        className="shrink-0"
        // justHover
        fillObjIconStroke
        fillObjectIconOnHover
        onClick={() => {
          // Only the most recently clicked share button may write the clipboard.
          shareEpochRef.current += 1;
          const shareEpoch = shareEpochRef.current;

          // editor.store();
          shareProject();
          /**
           *
           * @param {MessageEvent} ev
           */
          const callback = async (ev) => {
            if (ev.data?.command == "shareProject") {
              fetcherWorker.removeEventListener("message", callback);
              if (shareEpoch !== shareEpochRef.current) return;

              const { response } = ev.data;
              if (response?.status == "success" && response.data?.url) {
                // "http://tmpfiles.org/11276583/dasd.zip"
                const fileUrl = response.data.url.replace(
                  "http://tmpfiles.org/",
                  "https://tmpfiles.org/dl/",
                );
                await navigator.clipboard.writeText(
                  `${window.origin}/workspace?file=${btoa(fileUrl)}`,
                );
                toast.info(
                  <ToastMsgInfo
                    msg={`Share URL is copied , so you can share now💙`}
                  />,
                  { progressClassName: "bg-brand-primary" },
                );
              }
            }
          };
          fetcherWorker.addEventListener("message", callback);
        }}
      />,

      <Li
        icon={Icons.liveLink}
        title={shareBusy ? "creating live link..." : "copy live link"}
        isObjectParamsIcon
        className="shrink-0"
        fillObjIconStroke
        fillObjectIconOnHover
        onClick={createLiveShareLink}
      />,

      <Li
        icon={Icons.export}
        title="export"
        justHover={true}
        className="shrink-0"
        onClick={async () => {
          await exportProject(showPlanLimitDialog, getProjectId());
        }}
      />,
      <Li
        icon={Icons.deploy}
        title="deploy"
        isObjectParamsIcon
        fillObjIconStroke
        fillObjectIconOnHover
        justHover={true}
        className="shrink-0"
        onClick={() => {
          editor?.Commands?.run(open_deploy_modal);
        }}
      />,
      <Li
        to={"/edite/styling"}
        className="shrink-0"
        icon={Icons.prush}
        isObjectParamsIcon
        fillObjIcon={false}
        fillObjectIconOnHover
        notify={Object.values(asideControllersNotifires).some(
          (val) => val === true,
        )}
        title="edite component"
      />,
      <Li
        to={"/add-blocks"}
        className="shrink-0"
        icon={Icons.plus}
        fillIcon
        fillObjIcon
        title="add blocks"
      />,
    ];
  }, [
    editor,
    asideControllersNotifires,
    currentEl,
    cmpRules,
    showPreview,
    shareBusy,
    projectId,
  ]);

  // useEffect(() => {
  //   (async () => {
  //     const projectData = await getProjectData();
  //     console.log(
  //       "jsFooterLibs",
  //       await wp_get_media_files_by_slugs({
  //         slugs: projectData.jsFooterLibs.map((item) => item.slug),
  //         projectId: getProjectId(),
  //       }),
  //     );
  //   })();
  // }, []);

  return (
    <header
      className={`
        disable-when-load
      grid
      ${isNormal() ? `grid-cols-[minmax(0,1fr)_minmax(0,1fr)]` : `grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]`}
      items-center
      gap-1
      w-full
      h-[55px]
      z-[999]
      px-2
      bg-surface-secondary
      overflow-hidden
      border-b-[1.5px]
      border-slate-600
      auto-animate
      animate-go-to
        `}
    >
      {/* =========================================================
        LEFT / DEVICE CONTROLS
        ========================================================= */}
      <ScrollableToolbar className="h-[calc(100%-8px)] ">
        {/* Device buttons */}
        <ul
          ref={sizeAutoAnimate}
          className="
          flex
          items-center
          w-[150px]
          min-w-[150px]
          h-full
          gap-
          justify-between
          shrink-0
          bg-surface-tertiary
          shadow-2xl
          shadow-slate-950
          rounded-lg
          p-1
        "
        >
          <Li
            title="Default size"
            className="shrink-0"
            onClick={() => {
              editor.setDevice("desktop");
              setMediaConditon("");
              editor.trigger("device:change");
            }}
            isObjectParamsIcon
            icon={Icons.desktop}
            id="desktop-size"
            notify={Boolean(detectedMedia.desktop.length)}
            mode="group"
            enableSelecting
          />

          <Li
            title="max-width 900px"
            className="shrink-0"
            onClick={() => {
              editor.setDevice("tablet");
              setMediaConditon("max-width");
              editor.trigger("device:change");
            }}
            isObjectParamsIcon
            fillObjectIconOnHover
            icon={Icons.tablet}
            notify={Boolean(detectedMedia.tablet.length)}
            id="tablet-size"
            mode="group"
            enableSelecting
          />

          <Li
            title="max-width 360px"
            className="shrink-0 relative"
            onClick={() => {
              editor.setDevice("mobile");
              setMediaConditon("max-width");
              editor.trigger("device:change");
            }}
            isObjectParamsIcon
            fillObjectIconOnHover
            icon={Icons.mobile}
            notify={Boolean(detectedMedia.mobile.length)}
            id="mobile-size"
            mode="group"
            enableSelecting
          />

          {Boolean(detectedMedia.others.length) && (
            <OptionsButton
              className="
              hover:bg-brand-primary
              !w-[30px]
              !h-[30px]
              shrink-0
            "
              notify={Boolean(detectedMedia.others.length)}
            >
              <ul
                onMouseOver={(ev) => {
                  ev.preventDefault();
                  ev.stopPropagation();
                }}
                className="relative flex flex-col gap-2"
              >
                {detectedMedia.others.map((rule, i) => {
                  const ruleValue = (
                    isString(rule)
                      ? rule
                      : isPlainObject(rule)
                        ? rule.value
                        : ""
                  )
                    .trim()
                    .split("\s+")
                    .join("");

                  const widthValue = ruleValue
                    .split(":")[1]
                    ?.match?.(/\d+/gi)?.[0];

                  const mediaCondition = ruleValue.split(":")[0];

                  const currentMediaCondition =
                    `${editor.config.mediaCondition}: ${editor.Devices.get(editor.getDevice()).attributes.widthMedia}`
                      .trim()
                      .split(" ")
                      .join("");

                  console.log(
                    "rule valll",
                    rule,
                    widthValue,
                    ruleValue,
                    mediaCondition,
                    editor.config.mediaCondition,
                    "******",
                    ruleValue.trim() === currentMediaCondition,
                    "******",
                    ruleValue,
                    currentMediaCondition,
                    editor.Devices.get(editor.getDevice()).attributes
                      .widthMedia,
                  );

                  return (
                    <li
                      key={i}
                      style={{
                        backgroundColor:
                          ruleValue === currentMediaCondition
                            ? "var(--main-bg)"
                            : "",
                      }}
                      className="
                      p-2
                      bg-slate-700
                      !w-[200px]
                      flex
                      justify-center
                      items-center
                      rounded-md
                      transition-all
                      hover:bg-brand-primary
                    "
                      onClick={(ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();

                        addClickClass(ev.currentTarget, "click");

                        setMediaValue(mediaCondition);
                        setMediaCond(mediaCondition);

                        editor.getConfig().mediaCondition = mediaCondition;

                        localStorage.setItem("media-condition", mediaCondition);

                        setDimaonsion({
                          ...dimansions,
                          width: +widthValue,
                        });

                        setCustomDevice("width", +widthValue);

                        editor.trigger("device:change");
                      }}
                    >
                      {isString(rule)
                        ? rule
                        : isPlainObject(rule)
                          ? rule.value
                          : ""}
                    </li>
                  );
                })}
              </ul>
            </OptionsButton>
          )}
        </ul>

        {/* Media */}
        <div className=" w-full grow-0 h-full min-w-[200px]">
          <Select
            preventInput
            keywords={["min-width", "max-width"]}
            placeholder="Media"
            value={mediaValue}
            onAll={(value) => {
              setMediaValue(value);
              editor.getConfig().mediaCondition = value;

              localStorage.setItem("media-condition", value);

              const sle = editor.getSelected();
              preventSelectNavigation(editor, sle);
            }}
          />
        </div>

        {/* Dimensions */}
        <div className="flex h-full gap-1 shrink-0">
          <Input
            type="number"
            placeholder="Width"
            className="
            bg-surface-tertiary
            p-1
            !w-[70px]
            min-w-[70px]
            text-center
            h-full
            font-bold
            text-sm
            shrink-0
          "
            value={dimansions.width}
            onInput={(ev) => {
              setCustomDevice("width", ev.target.value);

              setDimaonsion({
                ...dimansions,
                width: ev.target.value,
              });

              notifyCurrentEl();
            }}
          />

          <Input
            type="number"
            value={dimansions.height}
            placeholder="Height"
            className="
            bg-surface-tertiary
            !w-[70px]
            min-w-[70px]
            p-1
            text-center
            h-full
            font-bold
            text-sm
            shrink-0
          "
            onInput={(ev) => {
              setCustomDevice("height", ev.target.value);

              setDimaonsion({
                ...dimansions,
                height: ev.target.value,
              });

              notifyCurrentEl();
            }}
          />

          <Input
            value={zoomValue}
            placeholder="Zoom"
            data-zoom-input="true"
            className="
            bg-surface-tertiary
            !w-[70px]
            min-w-[70px]
            p-1
            text-center
            h-full
            font-bold
            text-sm
            shrink-0
          "
            type="number"
            onInput={(ev) => {
              const raw = ev.target.value;
              const num = Number(raw);

              // Empty field -> back to the main (automatic) zoom: the canvas
              // and the input both return to the zoom they had before.
              if (!raw) {
                cancelScheduledZoom();
                restoreMainZoom();
                return;
              }

              // 0 / negative / not a number -> show an empty field and leave
              // the canvas exactly as it is.
              if (!Number.isFinite(num) || num <= 0) {
                cancelScheduledZoom();
                setZoomValue("");
                return;
              }

              // Keep exactly what the user typed and zoom the canvas live.
              setZoomValue(raw);
              scheduleZoomApply(raw);
            }}
            onBlur={(ev) => {
              cancelScheduledZoom();

              const raw = ev.target.value;
              const num = Number(raw);

              // Nothing valid in the field -> restore the main zoom and show
              // it again.
              if (!raw || !Number.isFinite(num) || num <= 0) {
                restoreMainZoom();
                return;
              }

              // Commit immediately when the field loses focus / Enter.
              applyZoomValue(raw);
              showZoomValue(formatZoom(num));
            }}
            onKeyDown={(ev) => {
              if (ev.key === "Enter") {
                ev.currentTarget.blur();
              }
            }}
          />
        </div>

        {/* Pages */}
        <div className="shrink-0 h-full">
          <PagesSelector />
        </div>
      </ScrollableToolbar>

      {/* =========================================================
        TOOLS
        ========================================================= */}
      {/* <section
        className="
        min-w-0
        w-full
        h-full
        flex
        overflow-hidden
        bg-surface-tertiary
        p-1
        rounded-lg
      "
      > */}
      <ScrollableToolbar
        innerClassName="w-full flex justify-between  bg-surface-tertiary p-1 rounded-lg [&_svg]:!w-[19px] [&_svg]:!h-[19px]"
        className="h-[calc(100%-8px)]"
      >
        {tools.map((tool, i) => {
          return <React.Fragment key={i}>{tool}</React.Fragment>;
        })}
      </ScrollableToolbar>

      {/* </section> */}

      {/* =========================================================
        WORDPRESS
        ========================================================= */}
      <Wordpress>
        <section
          className="
          w-[140px]
          min-w-[140px]
          max-w-[200px]
          !h-full
          py-1
        "
        >
          <Button
            refForward={animatedRefForPublishBtn}
            disabled={storeLoad || !publish}
            onClick={() => {
              publishToWp();
            }}
            className="
            font-bold
            capitalize
            flex
            items-center
            justify-center
            gap-1
            w-full
            !h-full
          "
          >
            {storeLoad && (
              <section className="w-[15px] h-[15px] shrink-0">
                <Loader width={15} height={15} loaderClassName="border-white" />
              </section>
            )}

            {storeLoad ? <p>Process</p> : <p>Publish</p>}
          </Button>
        </section>
      </Wordpress>
    </header>
  );
});
