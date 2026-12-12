import { Icons } from "@/components/Icons/Icons";
import { open_symbol_code_editor_modal } from "@/constants/InfinitelyCommands";
import {
  addItemInToolBarForEditor,
  getComponentRules,
  getInfinitelySymbolInfo,
} from "@/helpers/functions";
import { reactToStringMarkup } from "@/helpers/reactToStringMarkup";
import React from "react";

// /**
//  *
//  * @param {import('grapesjs').Editor} editor
//  * @param {import('grapesjs').Component} cmp
//  */
// export function cloneComponent(editor, cmp) {
//   const clone = cmp.clone();
//   const parent = cmp.parent();
//   const all = cmp.find(`*`).length;
//   if (all <= 25) {
//     parent.append(clone, { at: cmp.index() + 1 });
//     console.log("clone is all <= 25:", clone ,all);
//   } else if (all > 25) {
//     clone.components([]);
//     console.log("clone is all > 25:", clone ,all);

//     parent.append(clone, { at: cmp.index() });

//     // const length = cmp.components().models.length;
//     for (const child of cmp.components().models) {
//       cloneComponent(editor, child);
//     }
//   }
// }

/**
 * Clone a GrapesJS component incrementally without blocking the editor.
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('grapesjs').Component} cmp
 */
export function cloneComponent(editor, cmp) {
  const parent = cmp.parent();

  if (!parent) return;

  const index = cmp.index();
  const descendantCount = cmp.find('*').length;

  // Keep native cloning for small components.
  if (descendantCount <= 25) {
    parent.append(cmp.clone(), { at: index + 1 });
    return;
  }

  const BATCH_SIZE = 50;

  /**
   * Create a clone without cloning its descendants.
   *
   * @param {import('grapesjs').Component} source
   * @returns {import('grapesjs').Component}
   */
  function cloneShallow(source) {
    return source.clone({ deep: false });
  }

  // Insert the root immediately.
  const clone = cloneShallow(cmp);
  parent.append(clone, { at: index + 1 });

  // Each task tracks a source component and its cloned counterpart.
  const queue = [
    { source: cmp, target: clone, offset: 0 },
  ];

  function processBatch() {
    let processed = 0;

    while (queue.length && processed < BATCH_SIZE) {
      const task = queue[0];
      const children = task.source.components();
      const remaining = children.length - task.offset;

      if (remaining <= 0) {
        queue.shift();
        continue;
      }

      const count = Math.min(
        BATCH_SIZE - processed,
        remaining
      );

      const originals = children.models.slice(
        task.offset,
        task.offset + count
      );

      task.offset += count;

      // Clone only this batch of children.
      const clonedChildren = originals.map(cloneShallow);

      // Add this batch in a single collection operation.
      task.target.components().add(clonedChildren);

      // Process their descendants in subsequent batches.
      for (let i = 0; i < originals.length; i++) {
        if (originals[i].components().length) {
          queue.push({
            source: originals[i],
            target: clonedChildren[i],
            offset: 0,
          });
        }
      }

      processed += count;
    }

    if (queue.length) {
      setTimeout(processBatch, 10);
    }
  }

  // Start asynchronously so the editor can render the root first.
  setTimeout(processBatch, 10);

  return clone;
}

/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export const cloneComponentTool = (editor) => {
  
//   if (!sle) return;

  return addItemInToolBarForEditor({
    editor,
    label: reactToStringMarkup(Icons.copy({ width: 18, height: 18 })),
    forAll: true,
    cond: true,
    id: `clone-tool`,
    commandName: "inf:clone-component",
    commandCallback: (editor) => {
        const sle = editor.getSelected();
      cloneComponent(editor, sle);
    },
  });
};
