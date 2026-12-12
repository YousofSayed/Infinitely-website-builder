import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { current_project_id } from "@/constants/shared";
import { defineRoot, isDaysAgo } from "@/helpers/bridge";
import { db } from "@/helpers/db";
import { pageBuilderWorker } from "@/helpers/defineWorkers";
import {
  getImgAsBlob,
  getProjectData,
  workerCallbackMaker,
  workerCallbackMakerWithProps,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { opfs } from "@/helpers/initOpfs";
import { snapdom } from "@zumer/snapdom";
import { isFunction } from "lodash";
import { toast } from "react-toastify";

export let updateThumbnailTimeout;

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {boolean} calcDays
 * @param {(()=>void)|undefined} callback
 * @returns
 */
export const takeScreenShot = async (editor, calcDays = true, callback) => {
  let tId;

  // NEVER rasterize the page while the user is leaving the project.
  // snapdom clones and paints the WHOLE canvas - on a big page that is
  // seconds of blocked main thread, and it is exactly the moment where the
  // user wants to get out of the editor.
  if (editor?.leaving) return;

  const projectID = localStorage.getItem(current_project_id);

  const projectData = await getProjectData();

  const is5DaysAgo = isDaysAgo(projectData.lastScreenshot, 3);
  if (calcDays) {
    if (!is5DaysAgo && projectData.lastScreenshot) return;
  }
  updateThumbnailTimeout && clearTimeout(updateThumbnailTimeout);
  updateThumbnailTimeout = setTimeout(async () => {
    try {
      if (editor?.leaving) return;
      const iframe = editor.Canvas.getFrameEl();
      const canvasWrapper = editor.getContainer();
      const el = editor.Canvas.getBody();
      if (!iframe || !canvasWrapper) return;
      tId = toast.loading(
        <ToastMsgInfo msg={"Taking project screenshot..."} />,
      );
      // iframe.contentDocument.body
      //   .querySelectorAll("img , audio , video")
      //   .forEach((el) => {
      //     el.crossOrigin = "anonymous";
      //   });
      // fixBackgroundImages(editor.getWrapper().getEl());

      const doc = el.ownerDocument;
      const win = doc.defaultView;
      const root = doc.documentElement;
      const body = doc.body;

      // Use the actual iframe document's full dimensions.
      const windowWidth = Math.max(
        root.scrollWidth,
        body.scrollWidth,
        win.innerWidth,
      );

      const windowHeight = Math.max(
        root.scrollHeight,
        body.scrollHeight,
        win.innerHeight,
      );

      const blob = await getImgAsBlob(el, "image/webp", {
        // scale: 2,
        logging: true,
        // width:iframe.contentWindow.innerWidth,
        // foreignObjectRendering: true,
        // height:iframe.contentWindow.innerHeight,
        windowWidth: el.scrollWidth,
        windowHeight: el.scrollHeight,
        normalizeDom: false,
        onclone: (clonedDoc) => {
          // Apply globally to the cloned page, never the live editor.
          clonedDoc.querySelectorAll("*").forEach((element) => {
            const style = element.style;

            // Reveal elements explicitly hidden inline.
            if (style.visibility === "hidden") {
              style.setProperty("visibility", "visible", "important");
            }

            // Prevent animation timing from leaving elements invisible.
            if (style.opacity === "0") {
              style.setProperty("opacity", "1", "important");
            }
          });

          // Disable CSS animations and transitions in the clone.
          const resetStyles = clonedDoc.createElement("style");

          resetStyles.textContent = `
        *,
        *::before,
        *::after {
          animation: none !important;
          transition: none !important;
          caret-color: transparent !important;
        }
      `;

          clonedDoc.head.appendChild(resetStyles);
        },
      });

      editor.Canvas.getBody().classList.remove("screenshot-mode");

      console.log("blob : ", blob);

      //  workerCallbackMaker(
      //   pageBuilderWorker,
      //   "writeFilesToOPFS",
      //   async ({ done }) => {
      //     console.log('recived message from take screenshot' , done);

      //     if (!done) {
      //       toast.dismiss(tId);
      //       toast.error(<ToastMsgInfo msg={`Error taking screenshot`} />);
      //       throw new Error(`Error when updating screenshot`);
      //     } else {
      //       await db.projects.update(+projectID, {
      //         lastScreenshot: new Date(),
      //       });

      //       toast.done(tId);
      //       toast.success(
      //         <ToastMsgInfo msg={`Screenshot updated successfully👍`} />
      //       );
      //       isFunction(callback) && (await callback());
      //       console.log("after all done");
      //     }
      //   }
      // );

      workerCallbackMakerWithProps(
        pageBuilderWorker,
        "writeFilesToOPFS",
        {
          files: [
            {
              path: defineRoot(`screenshot.webp`),
              content: blob,
            },
          ],
        },
        async ({ done }) => {
          console.log("recived message from take screenshot", done);

          if (!done) {
            toast.dismiss(tId);
            toast.error(<ToastMsgInfo msg={`Error taking screenshot`} />);
            throw new Error(`Error when updating screenshot`);
          } else {
            await db.projects.update(+projectID, {
              lastScreenshot: new Date(),
            });

            toast.done(tId);
            toast.success(
              <ToastMsgInfo msg={`Screenshot updated successfully👍`} />,
            );
            isFunction(callback) && (await callback());
            console.log("after all done");
          }
        },
      );

      // pageBuilderWorker.postMessage({
      //   command: "writeFilesToOPFS",
      //   props: {
      //     files: [
      //       {
      //         path: defineRoot(`screenshot.webp`),
      //         content: blob,
      //       },
      //     ],
      //   },
      // });

      // localStorage.setItem("last-screenshot", new Date());
    } catch (error) {
      toast.dismiss(tId);
      toast.error(<ToastMsgInfo msg={`Error taking screenshot: ${error}`} />);
      console.error("Error taking screenshot: ", error);
    }
  }, 700);
};
/**
 *
 * @param {import('grapesjs').Editor} editor
 */
export const updateProjectThumbnail = (editor) => {
  editor.on("storage:after:store", async () => {
    if (editor?.leaving) return;

    await takeScreenShot(editor);
  });

  // The user is leaving: drop a pending screenshot instead of rasterizing the
  // whole page while the route is changing.
  editor.on("inf:leaving", () => {
    if (updateThumbnailTimeout) {
      clearTimeout(updateThumbnailTimeout);
      updateThumbnailTimeout = null;
    }
  });
};
