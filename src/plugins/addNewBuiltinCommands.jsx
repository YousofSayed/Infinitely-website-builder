import { select_page } from "@/constants/InfinitelyCommands";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { current_page_id } from "@/constants/shared";
import { defineRoot, infinitelyCallback, toMB } from "@/helpers/bridge";
import {
  changePageName,
  killAllGsapMotions,
  runAllGsapMotions,
} from "@/helpers/customEvents";
import { pageSwitchLoadOptions } from "@/helpers/editorLoad";
import { getProjectData } from "@/helpers/functions";
import { opfs } from "@/helpers/initOpfs";

/**
 * Override GrapesJS toolbar clone/delete commands.
 *
 * @param {import('grapesjs').Editor} editor
 */
export function overrideToolbarCommands(editor) {
  // let busy = false;

  // editor.Commands.add("tlb-clone", {
  //   run(editor) {
  //     if (busy) return;

  //     const component = editor.getSelected();
  //     if (!component || !component.parent()) return;

  //     busy = true;

  //     requestAnimationFrame(() => {
  //       try {
  //         // Recheck that the component still belongs to the editor.
  //         const parent = component.parent();
  //         if (!parent) return;

  //         const index = component.index();
  //         const clone = component.clone();

  //         parent.append(clone, {
  //           at: index + 1,
  //           action: "clone-component",
  //         });

  //         editor.select(clone);
  //       } finally {
  //         busy = false;
  //       }
  //     });
  //   },
  // });

  // editor.Commands.add("tlb-delete", {
  //   run(editor) {
  //     if (busy) return;

  //     const component = editor.getSelected();
  //     if (!component || !component.parent()) return;

  //     busy = true;

  //     requestAnimationFrame(() => {
  //       try {
  //         const parent = component.parent();
  //         if (!parent) return;

  //         component.remove({
  //           action: "delete-component",
  //         });

  //         editor.select(parent);
  //       } finally {
  //         busy = false;
  //       }
  //     });
  //   },
  // });
}



/**
 *
 * @param {import('grapesjs').Editor} editor
 * @returns
 */
export const addNewBuiltinCommands = (editor) => {
  editor.Commands.add("open:symbols-manager", (editor, sender, options) => {
    editor.runCommand("open:symbols:modal");
  });

  editor.Commands.add("close:current:modal", (editor, sender, options) => {
    editor.runCommand("close:custom:modal");
  });
  // const originalRemove = editor.Commands.get('remove');

  // overrideToolbarCommands(editor);

  editor.Commands.add(select_page, async (editor, sender, options) => {
    const pageId = options.pageId;
    if (pageId == localStorage.getItem(current_page_id)) return;
    if (!pageId) return;
    if (editor.getDirtyCount()) {
      const confirmChange = confirm(
        "You have unsaved changes, are you sure you want to switch pages and lose those changes?",
      );
      if (!confirmChange) return;
    }
    // The command is the typed MCP/navigation entry point, so it must bind the
    // target page before loading. Otherwise editor.load() reloads the old page.
    localStorage.setItem(current_page_id, pageId);
    window.dispatchEvent(changePageName({ pageName: pageId }));
    editor.load(pageSwitchLoadOptions());
  });

  editor.Commands.add("toggle-preview", {
    run(editor) {
      const isPreview = editor.Commands.isActive("preview");
      const isOutline = editor.Commands.isActive("core:component-outline");
      if (isOutline) {
        sessionStorage.setItem("inf_ui_outline", "true");
      }
      if (isPreview) {
        // Stop preview and restore outline
        editor.stopCommand("preview");
        const isOutline = sessionStorage.getItem("inf_ui_outline");
        if (isOutline) {
          editor.runCommand("core:component-outline");
          sessionStorage.removeItem("inf_ui_outline");
        }
      } else {
        // Start preview
        editor.stopCommand("core:component-outline");
        editor.runCommand("preview");
      }
    },
  });

  editor.Commands.add("store", {
    run(editor) {
      editor.store();
    },
  });

  editor.Commands.add("ui:outline", {
    run(editor) {
      if (editor.Commands.isActive("preview")) return;
      const command = `core:component-outline`;
      const isActive = editor.Commands.isActive(command);
      isActive ? editor.stopCommand(command) : editor.runCommand(command);
      // console.log("isActive : ", isActive);
    },
  });

  editor.Commands.add("gsap:run-all", {
    run() {
      // Defer so the click/hover paints before any async/storage/event work.
      requestAnimationFrame(() => {
        setTimeout(async () => {
          try {
            const projectData = await getProjectData();
            const motions = projectData?.motions || {};
            runAllGsapMotions(motions);
          } catch (err) {
            console.error("[gsap] run-all command failed", err);
          }
        }, 0);
      });
    },
  });

  editor.Commands.add("gsap:kill-all", {
    run() {
      requestAnimationFrame(() => {
        setTimeout(async () => {
          try {
            const projectData = await getProjectData();
            const motions = projectData?.motions || {};
            killAllGsapMotions(motions);
          } catch (err) {
            console.error("[gsap] kill-all command failed", err);
          }
        }, 0);
      });
    },
  });
};
