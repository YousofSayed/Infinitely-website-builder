import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { editorContainerInstance } from "@/constants/InfinitelyInstances";
import { CANVAS_TRANSITION_DURATION } from "@/constants/shared";
import { restartGSAPMotions } from "@/helpers/functions";

export let editorObserver;

/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export const addDevices = (editor) => {
  let resizerObserver, mutationsObserver;
  let manuallyZoomed = false;
  let isOutlined = null;
  const deviceManager = editor.DeviceManager;

  let timeout;
  let removedTransitionClassesTimeout;
  let runId = 0;
  let isTransitionStarted = false;

  // 🔥 Memory-based guard. No DOM attributes.
  let lastAppliedZoom = -1;
  let lastAppliedWidth = "";
  let lastObservedWidth = -1;

  // Manual zoom session (a zoom typed in the header zoom input).
  // `manualZoomBaseWidth` is the canvas width when the manual zoom started:
  // a resize observer event with that same width was caused by our own zoom
  // change, not by the user resizing a panel.
  let manualZoomBaseWidth = -1;
  let manualZoomGuardUntil = 0;

  // 🔥 Stable element to observe. Do NOT observe the element we zoom.
  let resizeTarget = null;

  let zoomObserver = null;

  const container = editor?.getContainer?.();

  function getCanvasWrapper() {
    return typeof editor.getContainer === "function"
      ? editor.getContainer()
      : null;
  }

  function emitEditorContainerZoom() {
    const canvasWrapper = getCanvasWrapper();

    editorContainerInstance.emit(InfinitelyEvents.editorContainer.update, {
      value: canvasWrapper ? canvasWrapper.style.zoom : "1",
    });
  }

  function getResizeTarget() {
    const canvasWrapper = getCanvasWrapper();
    if (!canvasWrapper) return null;

    if (resizeTarget && resizeTarget.isConnected) {
      return resizeTarget;
    }

    // IMPORTANT:
    // Observe the parent/host if possible.
    // The zoomed container must not be the resize source,
    // otherwise changing zoom triggers ResizeObserver again.
    resizeTarget = canvasWrapper.parentElement || canvasWrapper;

    return resizeTarget;
  }

  let cachedPaddingTarget = null;
  let cachedPaddingLeft = 0;
  let cachedPaddingRight = 0;

  function getStableWidth() {
    const canvasWrapper = getCanvasWrapper();
    const target = getResizeTarget();

    if (!canvasWrapper || !target) return 0;

    // If there is no parent fallback, normalize by current zoom.
    // This prevents the element's own zoom from feeding back into itself.
    if (target === canvasWrapper) {
      const currentZoom = parseFloat(canvasWrapper.style.zoom) || 1;
      const rectWidth = canvasWrapper.getBoundingClientRect().width;

      return currentZoom ? rectWidth / currentZoom : rectWidth;
    }

    // Re-use the width ResizeObserver just measured (contentRect excludes
    // padding). This avoids a forced getComputedStyle/read per resize frame,
    // which was a big part of the panel-resize jank.
    if (lastObservedWidth > 0) return lastObservedWidth;

    // Cold path (before the observer has fired): measure once and cache padding.
    if (cachedPaddingTarget !== target) {
      const styles = window.getComputedStyle(target);
      cachedPaddingLeft = parseFloat(styles.paddingLeft) || 0;
      cachedPaddingRight = parseFloat(styles.paddingRight) || 0;
      cachedPaddingTarget = target;
    }

    return target.clientWidth - cachedPaddingLeft - cachedPaddingRight;
  }

  // Remove all predefined devices
  [
    "desktop",
    "Desktop",
    "tablet",
    "Tablet",
    "mobile",
    "Mobile",
    "mobilePortrait",
    "Mobile portrait",
    "mobileLandscape",
    "Mobile landscape",
  ].forEach((device) => deviceManager.remove(device));

  // Add device presets
  deviceManager.add({
    id: "desktop",
    name: "desktop",
    width: "",
    widthMedia: window.outerWidth + "px", // 🔥 FIX 1: Empty means fluid/base. Do NOT lock to window.outerWidth!
    priority: 1,
  });

  deviceManager.add({
    id: "tablet",
    name: "tablet",
    width: "900px",
    widthMedia: "900px",
    priority: 2,
  });

  deviceManager.add({
    id: "mobile",
    name: "mobile",
    width: "480px",
    widthMedia: "480px",
    priority: 3,
  });

  editor.onReady(() => {
    editor.trigger(InfinitelyEvents.devices.update);
  });

  let rafId = null;
  const zoomToFit = (immediate = false, opts = {}) => {
    const restartMotionsOnApply = !!opts.restartMotions;
    if (manuallyZoomed) return;

    timeout && clearTimeout(timeout);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    const thisRun = ++runId;

    const apply = () => {
      // If another zoomToFit was triggered while awaiting, abort this stale run.
      if (thisRun !== runId) return;

      if (!editor.Canvas) {
        resizerObserver && resizerObserver.disconnect();
        mutationsObserver && mutationsObserver.disconnect();
        resizerObserver = null;
        mutationsObserver = null;
        return;
      }

      const iframe = editor.Canvas.getFrameEl();
      const canvasWrapper = getCanvasWrapper();
      const target = getResizeTarget();

      if (!iframe || !canvasWrapper || !target) return;

      const wrapperWidth = getStableWidth();

      // 🔥 Startup guard:
      // If panel is not laid out yet, do nothing.
      // ResizeObserver will call again when it has real size.
      if (!wrapperWidth || wrapperWidth <= 0) return;

      const device = editor.getDevice();
      const deviceDef = deviceManager.get(device)?.attributes;

      // const isDesktop = device === 'desktop';
      let targetWidth = parseFloat(deviceDef?.widthMedia);

      // Safety only. Prevents "NaNpx" if widthMedia is missing.
      if (!isFinite(targetWidth) || targetWidth <= 0) {
        targetWidth = wrapperWidth;
      }

      let desiredZoom = 1;
      let desiredIframeWidth = `${targetWidth}px`;

      // If desktop or widthMedia is missing, target width is the available wrapper width
      // if (isDesktop || isNaN(targetWidth)) {
      //   targetWidth = wrapperWidth;
      // }

      // 🔥 FIX 2: Properly handle Desktop vs Tablet/Mobile scaling
      // if (isDesktop) {
      //   // Desktop always fills 100% of the available space without zooming
      //   iframe.style.width = `100%`;
      //   editor.getContainer().style.zoom = `1`;
      // } else if (wrapperWidth < targetWidth) {
      //   // Tablet/Mobile: scale down if wrapper is smaller than device width
      //   const scale = wrapperWidth / targetWidth;
      //   iframe.style.width = `${targetWidth}px`; // Set exact device width so CSS media queries trigger correctly
      //   editor.getContainer().style.zoom = `${scale}`;
      // } else {
      //   // Tablet/Mobile: wrapper is larger than device, center it with fixed width
      //   iframe.style.width = `${targetWidth}px`;
      //   editor.getContainer().style.zoom = `1`;
      // }

      if (wrapperWidth < targetWidth) {
        // Tablet/Mobile: scale down if wrapper is smaller than device width
        const scale = wrapperWidth / targetWidth;
        desiredZoom = scale;
        desiredIframeWidth = `100%`; //`${targetWidth}px`; // Set exact device width so CSS media queries trigger correctly
      } else {
        // Tablet/Mobile: wrapper is larger than device, center it with fixed width
        desiredZoom = 1;
        desiredIframeWidth = `${targetWidth}px`;
      }

      // Invalid state guard
      if (!isFinite(desiredZoom) || desiredZoom <= 0) return;

      // 🔥 If already applied, stop.
      // This is the real infinite-loop breaker.
      if (
        Math.abs(lastAppliedZoom - desiredZoom) < 0.001 &&
        lastAppliedWidth === desiredIframeWidth
      ) {
        return;
      }

      lastAppliedZoom = desiredZoom;
      lastAppliedWidth = desiredIframeWidth;

      // 🔥 Disconnect while mutating layout.
      // This prevents our own style change from immediately re-triggering RO.
      editorObserver && editorObserver.disconnect();

      // canvasWrapper.style.willChange = "zoom";

      // IMPORTANT:
      // Removed `size` from contain.
      // `contain: size` on an auto-sized editor root can collapse it
      // and cause ResizeObserver loops at startup.
      // isOutlined = iframe.contentDocument.body.classList.contains("gjs-dashed");
      // isOutlined && (iframe.contentDocument.body.style.visibility = 'hidden');

      // Isolate the repaint of the canvas while the width/zoom changes.
      // `contain` keeps the layout/paint work inside the canvas box.
      if (canvasWrapper.style.contain !== "layout paint") {
        canvasWrapper.style.contain = "layout paint";
      }

      // NOTE: the iframe must stay interactive here. Disabling its pointer
      // events for one frame (an old "optimization") made the hover
      // outline / badge blink for a frame on every device switch and zoom,
      // which is exactly the "cut" the user sees.

      const isDesktopDevice = device === "desktop";

      // iframe.contentDocument.body.classList.add("hide-while-zoom");

      const addTransitionClasses = () => {
        iframe.contentDocument.body.classList.add("hide-while-zoom");
      };

      const transitionStartHandler = () => {
        isTransitionStarted = true;
        iframe.removeEventListener("transitionstart", transitionStartHandler);
        addTransitionClasses();
      };

      iframe.addEventListener("transitionstart", transitionStartHandler);
      !isTransitionStarted && addTransitionClasses();

      if (iframe.style.width !== desiredIframeWidth) {
        iframe.style.width = desiredIframeWidth;
      }
      const nextZoom = `${desiredZoom}`;
      const zoomChanged = canvasWrapper.style.zoom !== nextZoom;
      if (zoomChanged) {
        canvasWrapper.style.zoom = nextZoom;
      }

      // Only emit when the value actually changed; emitting on every resize
      // frame re-rendered the header and caused the remaining resize lag.
      if (zoomChanged) emitEditorContainerZoom();

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (target.isConnected) {
            editorObserver && editorObserver.observe(target);
          }
          // Only restart motions on actual device switch (heavy). Panel resize / zoom
          // should not kill+restart all motions or it will freeze the editor.
          if (restartMotionsOnApply) {
            const restartMotions = async () => {
              if (thisRun !== runId) return;
              try {
                // `restartGSAPMotions` is a cheap no-op unless animations are
                // actually running. Previously this killed every motion (and
                // read the project) on each device switch even when nothing
                // was running, which made the switch hitch.
                await restartGSAPMotions(editor);
              } catch (err) {
                console.warn("[addDevices] restart motions failed", err);
              }
            };

            setTimeout(() => {
              restartMotions();
            }, 0);
          }
        });
      });
    };

    const removeTransitionClasses = () => {
      const iframe = editor.Canvas.getFrameEl();
      if (!iframe) return;
      const transitionendHandler = () => {
        iframe.removeEventListener("transitionend", transitionendHandler);
        iframe.contentDocument.body.classList.remove("hide-while-zoom");
        isTransitionStarted = false;
        // alert("removeTransitionClasses");
      };

      isTransitionStarted &&
        iframe.addEventListener("transitionend", transitionendHandler);
      !isTransitionStarted && (removedTransitionClassesTimeout = setTimeout(transitionendHandler, 30));
    };

    if (immediate) {
      // Device switch: apply now so it feels instant.
      apply();
      removedTransitionClassesTimeout && clearTimeout(removedTransitionClassesTimeout);
      removeTransitionClasses();
    } else {
      // Panel/observer resize: throttle to one frame to avoid layout thrash.
      rafId = requestAnimationFrame(() => {
        rafId = null;
        apply();
        removedTransitionClassesTimeout && clearTimeout(removedTransitionClassesTimeout);
        removeTransitionClasses();
      });
    }
  };

  editorObserver = new ResizeObserver((entries) => {
    const entry = entries && entries[0];
    const width = entry ? entry.contentRect.width : 0;

    // 🔥 Ignore subpixel jitter / self-induced micro changes.
    if (Math.abs(width - lastObservedWidth) < 1) return;

    if (manuallyZoomed) {
      const causedByOurOwnZoom =
        Math.abs(width - manualZoomBaseWidth) < 1 ||
        performance.now() < manualZoomGuardUntil;

      // The observer fired because of our own zoom change -> keep the
      // manual zoom, there is nothing new to fit.
      if (causedByOurOwnZoom) return;

      // The panel really changed size -> the manual zoom is over and the
      // automatic zoom-to-fit takes over again.
      manuallyZoomed = false;
    }

    lastObservedWidth = width;
    // const iframe = editor.Canvas.getFrameEl();
    // iframe.contentDocument.body.classList.add("hide-while-zoom");
    zoomToFit();
  });

  const initialTarget = getResizeTarget();

  if (initialTarget) {
    editorObserver.observe(initialTarget);
  }

  editor.on("change:device", () => {
    // A device switch returns to automatic zoom-to-fit. A manual zoom typed
    // in the header is only kept until the next device change.
    manuallyZoomed = false;
    lastAppliedZoom = -1;
    lastAppliedWidth = "";
    // NOTE: `lastObservedWidth` is NOT reset here: the panel width did not
    // change, and resetting it forced a `getComputedStyle` + `clientWidth`
    // read (a forced layout) in the middle of the device switch.
    // Device switch: apply immediately and restart motions (only here).
    zoomToFit(true, { restartMotions: true });
  });

  editor.onReady(() => {
    // Set the containment ONCE, outside of any resize/zoom. Changing it
    // while the frame width animates re-rasterizes the whole canvas.
    const wrapper = getCanvasWrapper();
    if (wrapper && wrapper.style.contain !== "layout paint") {
      wrapper.style.contain = "layout paint";
    }

    zoomToFit();
  });

  window.addEventListener("resize", () => {
    const desktopDevice = deviceManager.get("desktop");

    if (desktopDevice) {
      desktopDevice.set({ widthMedia: window.outerWidth + "px" });
    }

    // A real window resize ends the manual zoom session.
    manuallyZoomed = false;
    lastAppliedZoom = -1;
    lastAppliedWidth = "";
    lastObservedWidth = -1;

    zoomToFit();
  });

  editor.on(InfinitelyEvents.devices.update_zoom, ({ value }) => {
    manuallyZoomed = !!value;

    if (manuallyZoomed) {
      // Remember the width we had when the manual zoom started, so the
      // resize observer can tell "our own zoom" from "the panel changed".
      manualZoomBaseWidth = lastObservedWidth;
      manualZoomGuardUntil = performance.now() + 400;
      return;
    }

    // Manual zoom released -> go back to the automatic zoom-to-fit.
    manualZoomBaseWidth = -1;
    manualZoomGuardUntil = 0;
    lastAppliedZoom = -1;
    lastAppliedWidth = "";
    zoomToFit();
  });
};
