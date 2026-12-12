/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export const canvasDirDetection = (editor) => {
  editor.onReady(() => {
    const canvas = editor.Canvas.getDocument();
    const frame = editor.Canvas.getFrameEl();

    const updateDirection = () => {
      const wrapper = canvas.querySelector(`[data-gjs-type="wrapper"]`);
      if (!wrapper) return;

      const isRTL = getComputedStyle(wrapper).direction === "rtl";

      canvas.documentElement.dir = isRTL ? "rtl" : "ltr";
      frame.dir = isRTL ? "rtl" : "ltr";
    };

    const observer = new MutationObserver(updateDirection);

    observer.observe(canvas.body, {
      attributes: true,
      attributeFilter: ["dir", "class", "style"],
      subtree: true,
      childList: true,
    });

    updateDirection();
  });
};
