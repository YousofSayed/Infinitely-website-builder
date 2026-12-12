
/**
 * GrapesJS Direction-Aware Drag & Drop
 *
 * Fixes horizontal insertion positions for reversed flex layouts:
 * - direction: rtl + flex-direction: row
 * - direction: ltr + flex-direction: row-reverse
 *  @param {import('grapesjs').Editor} editor
 * Target: GrapesJS 0.22.13
 */
export default function rtlSorterPlugin(editor) {
  const utils = editor.Utils;
  const restorers = new Set();

  const OriginalComponentSorter = utils.ComponentSorter;

  if (typeof OriginalComponentSorter !== 'function') {
    throw new Error(
      '[rtlSorterPlugin] ComponentSorter is unavailable.'
    );
  }

  /**
   * Check whether the parent reverses horizontal visual order
   * relative to the component collection.
   */
  function isReversedHorizontalFlex(parent) {
    if (!parent || !parent.isConnected) return false;

    const win = parent.ownerDocument?.defaultView;
    if (!win) return false;

    const style = win.getComputedStyle(parent);

    if (
      style.display !== 'flex' &&
      style.display !== 'inline-flex'
    ) {
      return false;
    }

    if (
      style.writingMode &&
      !style.writingMode.startsWith('horizontal')
    ) {
      return false;
    }

    const isRow =
      style.flexDirection === 'row' ||
      style.flexDirection === 'row-reverse';

    // Wrapped rows require separate visual-row mapping.
    if (!isRow || style.flexWrap !== 'nowrap') {
      return false;
    }

    const isRtl = style.direction === 'rtl';
    const isRowReverse = style.flexDirection === 'row-reverse';

    return isRtl !== isRowReverse;
  }

  /**
   * Patch one ComponentSorter instance.
   */
  function patchSorter(sorter) {
    const determiner = sorter?.dropLocationDeterminer;

    if (!determiner) return;

    if (
      typeof determiner.getDropPosition !== 'function' ||
      typeof determiner.getIndexInParent !== 'function'
    ) {
      return;
    }

    if (determiner.__directionAwareDragPatched) return;

    determiner.__directionAwareDragPatched = true;

    const originalGetDropPosition =
      determiner.getDropPosition;

    const originalGetIndexInParent =
      determiner.getIndexInParent;

    /**
     * Correct the drop position for reversed horizontal flex.
     */
    determiner.getDropPosition = function (
      node,
      mouseX,
      mouseY
    ) {
      const parent = node?.element;

      if (!isReversedHorizontalFlex(parent)) {
        return originalGetDropPosition.call(
          this,
          node,
          mouseX,
          mouseY
        );
      }

      const children = node.getChildren();

      if (!children?.length) {
        return originalGetDropPosition.call(
          this,
          node,
          mouseX,
          mouseY
        );
      }

      const originalDimensions =
        node.childrenDimensions || this.getChildrenDim(node);

      if (
        !originalDimensions ||
        originalDimensions.length === 0 ||
        originalDimensions.length !== children.length
      ) {
        return originalGetDropPosition.call(
          this,
          node,
          mouseX,
          mouseY
        );
      }

      // Sort dimensions into their visual left-to-right order.
      const visualDimensions = [...originalDimensions].sort(
        (a, b) => a.left - b.left
      );

      node.childrenDimensions = visualDimensions;

      try {
        const result = originalGetDropPosition.call(
          this,
          node,
          mouseX,
          mouseY
        );

        if (!result) return result;

        const visualIndex = result.index;
        const targetDimension = visualDimensions[visualIndex];

        if (!targetDimension) return result;

        const originalIndex =
          originalDimensions.indexOf(targetDimension);

        if (originalIndex < 0) return result;

        result.index =
          originalIndex +
          (result.placement === 'before' ? 1 : 0);

        return result;
      } finally {
        // Restore the original cached dimensions.
        node.childrenDimensions = originalDimensions;
      }
    };

    /**
     * Correct index calculations when traversing to a parent.
     */
    determiner.getIndexInParent = function (
      targetNode,
      nodeDimensions,
      mouseX,
      mouseY
    ) {
      const parentNode = targetNode?.getParent();
      const parentElement = parentNode?.element;

      if (!isReversedHorizontalFlex(parentElement)) {
        return originalGetIndexInParent.call(
          this,
          targetNode,
          nodeDimensions,
          mouseX,
          mouseY
        );
      }

      const originalIndex =
        parentNode.indexOfChild(targetNode);

      const index = originalGetIndexInParent.call(
        this,
        targetNode,
        nodeDimensions,
        mouseX,
        mouseY
      );

      if (
        typeof index !== 'number' ||
        nodeDimensions?.dir !== false
      ) {
        return index;
      }

      return index === originalIndex
        ? originalIndex + 1
        : originalIndex;
    };

    restorers.add(() => {
      determiner.getDropPosition = originalGetDropPosition;
      determiner.getIndexInParent = originalGetIndexInParent;

      delete determiner.__directionAwareDragPatched;
    });
  }

  /**
   * Intercept ComponentSorter construction.
   *
   * This ensures every sorter is patched BEFORE GrapesJS
   * calls startSort() for the first time.
   */
  const PatchedComponentSorter = new Proxy(
    OriginalComponentSorter,
    {
      construct(target, args, newTarget) {
        const sorter = Reflect.construct(
          target,
          args,
          newTarget
        );

        patchSorter(sorter);

        return sorter;
      },
    }
  );

  utils.ComponentSorter = PatchedComponentSorter;

  /**
   * Plugin cleanup.
   */
  return () => {
    // Restore the original constructor.
    if (utils.ComponentSorter === PatchedComponentSorter) {
      utils.ComponentSorter = OriginalComponentSorter;
    }

    // Restore all patched sorter methods.
    restorers.forEach((restore) => restore());
    restorers.clear();
  };
}



/**
 * GrapesJS RTL horizontal sorting correction.
 *
 * Target: GrapesJS 0.22.x
 *
 * Behavior:
 * - RTL + horizontal Flexbox row: reverse before/after.
 * - LTR + horizontal Flexbox row: unchanged.
 * - Vertical containers: unchanged.
 * - Direction is detected dynamically from the actual Flexbox container.
 *
 * @param {import('grapesjs').Editor} editor
 */
// export default function rtlSorterPlugin(editor) {
//   const patchedSorters = new WeakSet();

  

//   function getRTLRowContainer(sorter) {
//     const candidates = [
//       sorter.targetP,
//       sorter.target,
//       sorter.target?.parentElement,
//     ];

//     for (const candidate of candidates) {
//       let element = candidate;

//       while (element && element.nodeType === 1) {
//         const style = element.ownerDocument.defaultView
//           .getComputedStyle(element);

//         const isFlex =
//           style.display === "flex" ||
//           style.display === "inline-flex";

//         const isHorizontal =
//           style.flexDirection === "row" ||
//           style.flexDirection === "row-reverse";

//         if (isFlex && isHorizontal) {
//           return style.direction === "rtl" ? element : null;
//         }

//         element = element.parentElement;
//       }
//     }

//     return null;
//   }

//   function patchSorter(Sorter) {
//     if (!Sorter?.prototype) return false;

//     const prototype = Sorter.prototype;

//     if (patchedSorters.has(prototype)) return true;

//     const originalFindPosition = prototype.findPosition;

//     if (typeof originalFindPosition !== "function") {
//       console.warn("[RTL Sorter] findPosition was not found.");
//       return false;
//     }

//     prototype.findPosition = function (...args) {
//       const position = originalFindPosition.apply(this, args);

//       // Only horizontal sorting.
//       if (this.direction !== "h") {
//         return position;
//       }

//       // Only RTL horizontal Flexbox containers.
//       const rtlContainer = getRTLRowContainer(this);

//       if (!rtlContainer || !position) {
//         return position;
//       }

//       // Reverse before/after without changing the index.
//       if (position.method === "before") {
//         return {
//           ...position,
//           method: "after",
//         };
//       }

//       if (position.method === "after") {
//         return {
//           ...position,
//           method: "before",
//         };
//       }

//       return position;
//     };

//     patchedSorters.add(prototype);

//     return true;
//   }
 
//   editor.onReady(() => {
//     const Sorter = editor.Utils?.Sorter;

//     if (!patchSorter(Sorter)) {
//       console.error(
//         "[RTL Sorter] Unable to patch GrapesJS Sorter.",
//         "Check editor.Utils.Sorter for your installed version."
//       );
//     }
//   });
// }
