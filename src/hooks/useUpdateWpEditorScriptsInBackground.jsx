import React from "react";
import { useWordpress } from "./useWordpress";
import { initMainAndGlobalFilesForWp } from "@/helpers/bridge";
import { db } from "@/helpers/db";
import {
  doInWordpressAsync,
  getProjectId,
  getProjectSettings,
  wpWorkerCallbackMaker,
} from "@/helpers/functions";
import { offlineInstallerWorker } from "@/helpers/defineWorkers";
import { toast } from "react-toastify";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useLiveQuery } from "dexie-react-hooks";
import {
  buildWpHeaderScripts,
  buildWpScripts,
  buildWpStyles,
  getExternalWpScriptConfigs,
  SCRIPT_DEFINITIONS,
  SPLINE_VIEWER_CDN_URL,
} from "@/constants/shared";

export const useUpdateWpEditorScriptsInBackground = () => {
  useWordpress(() => {
    doInWordpressAsync(async () => {
      const projectData = await db.projects.get(getProjectId());
      const { projectSettings } = getProjectSettings();

      const wpScriptDefinitions = buildWpScripts({
        projectSetting: projectSettings,
      });
      const externalScriptConfigs = getExternalWpScriptConfigs({
        projectSetting: projectSettings,
      });
      const expectedFooterCount = wpScriptDefinitions.filter(
        (script) => !script.external,
      ).length;
      const expectedHeaderCount =
        buildWpHeaderScripts({ projectSetting: projectSettings }).length +
        externalScriptConfigs.length;
      const expectedStyleCount =
        buildWpStyles({ projectSetting: projectSettings }).length + 1; // fonts.css

      const configuredScripts = [
        ...(projectData.mainEditorScripts?.footer || []),
        ...(projectData.mainEditorScripts?.header || []),
      ];
      const configuredSplineUrls = configuredScripts
        .filter((script) =>
          /spline/i.test(
            `${script?.slug || ""} ${script?.name || ""} ${script?.source_url || ""}`,
          ),
        )
        .map((script) =>
          String(script?.source_url || script?.fileUrl || "").toLowerCase(),
        );

      const expectedSplineUrl = SPLINE_VIEWER_CDN_URL.toLowerCase();
      const splineIsCurrent = projectSettings.enable_spline_viewer
        ? configuredSplineUrls.some((url) => url.includes(expectedSplineUrl)) &&
          !configuredSplineUrls.some((url) => url.includes("spline-js.js"))
        : configuredSplineUrls.length === 0;

      if (
        (projectData.mainEditorScripts?.footer || []).length ===
          expectedFooterCount &&
        (projectData.mainEditorScripts?.header || []).length ===
          expectedHeaderCount &&
        (projectData.mainEditorStyles || []).length === expectedStyleCount &&
        splineIsCurrent
      )
        return;

      const tid = toast.loading(
        <ToastMsgInfo msg={`Updating editor scripts in background...`} />,
      );

      wpWorkerCallbackMaker(
        offlineInstallerWorker,
        "initMainAndGlobalFilesForWp",
        {
          data: {
            projectData: await db.projects.get(getProjectId()),
            projectSetting: getProjectSettings().projectSettings,
            id: getProjectId(),
          },
        },
        async ({ done, res }) => {
          console.log(
            "res config from useUpdateWpEditorScriptsInBackground : ",
            res,
            res.config,
          );

          if (res.config) {
            await db.projects.update(getProjectId(), {
              ...res.config,
              scripts_need_to_publish: false,
            });

            wpWorkerCallbackMaker(
              offlineInstallerWorker,
              "wp_update_option",
              {
                optionName: "inf_config",
                projectId: getProjectId(),
                value: await db.projects.get(getProjectId()),
                merge: true,
              },
              (res) => {
                toast.done(tid);
                if (res.success) {
                  toast.success(
                    <ToastMsgInfo msg={`Editor scripts up to date 💙`} />,
                  );
                }
              },
            );
          }
        },
      );
    });
  }, [getProjectId()]);
};
