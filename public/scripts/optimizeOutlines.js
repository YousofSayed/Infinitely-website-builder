/*
 * Canvas "optimize outlines" helper (editor-only, loaded into the canvas).
 *
 * HISTORY: this script used to observe EVERY element of the page with an
 * IntersectionObserver and toggle `style.visibility = "hidden"` on the
 * off-screen ones. On a big page that is thousands of observed nodes and
 * hundreds of inline-style writes per scroll frame - it was a direct cause of
 * the scroll lag in the editor, and it also broke the page semantics
 * (visibility:hidden elements are still laid out and still painted by the
 * browser when they come back).
 *
 * NOW: the only thing this script does is pause CSS animations/transitions
 * while the user scrolls (that part is cheap and useful) and stop all
 * animations while dragging a component. The "element edges" and the hover
 * highlight live in src/plugins/performance/infOutlineOptimizer.js.
 */
(() => {
  if (window.__infOptimizeOutlines) return;
  window.__infOptimizeOutlines = true;

  let scrolling = false;
  let timeout = 0;

  const body = document.body;

  if (!body) return;

  const endScroll = () => {
    if (!scrolling) return;
    scrolling = false;
    body.classList.remove("preventWhenScroll");
  };

  const startScroll = () => {
    if (!scrolling) {
      scrolling = true;
      body.classList.add("preventWhenScroll");
    }

    clearTimeout(timeout);
    timeout = setTimeout(endScroll, 150);
  };

  document.addEventListener(
    "scroll",
    () => {
      startScroll();
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "pointerenter",
    () => {
      body.classList.remove("preventWhenScroll");
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "pointerleave",
    () => {
      body.classList.add("preventWhenScroll");
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "dragover",
    () => {
      body.classList.remove("preventWhenScroll");
      body.classList.add("inf-stop-all-animations");
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "drop",
    () => {
      body.classList.remove("inf-stop-all-animations");
    },
    { capture: true, passive: true },
  );

  console.log("Outlines helper ready (CSS outlines, no per-element observers)");
})();
