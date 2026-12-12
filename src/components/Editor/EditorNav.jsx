import { config } from "@/config/brand";
import {
  open_custom_font_installer_modal,
  open_dynamic_templates_modal,
  open_files_manager_modal,
  open_library_installer_modal,
  open_pages_manager_modal,
  open_rest_models_modal,
  open_settings_modal,
  open_symbols_and_templates_manager_modal,
} from "@/constants/InfinitelyCommands";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { globalInstance } from "@/constants/InfinitelyInstances";
import {
  current_page_helmet,
  current_page_id,
  current_project_id,
  current_symbol_id,
  current_symbol_rule,
  current_template_id,
  current_wp_page_helmet_id,
} from "@/constants/shared";
import { addClickClass } from "@/helpers/cocktail";
import { db } from "@/helpers/db";
import {
  checkDropBoxSignInState,
  getDropboxFileBlob,
  getDropboxFileMeta,
  pullProject,
  shareLink,
  uploadDbxFileWithToastProgress,
  uploadDropboxFile,
} from "@/helpers/dropboxHandlers";
import {
  getAppType,
  getLogoAppNavLink,
  getProject,
  getProjectData,
  getProjectId,
  isWordpress,
  loadProject,
  workerCallbackMaker,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { markEditorLeaving } from "@/helpers/editorLeave";
import { opfs } from "@/helpers/initOpfs";
import { dropBoxFilesMeta, refType } from "@/helpers/jsDocs";
import { Icons } from "@/components/Icons/Icons";
import { Button } from "@/components/Protos/Button";
import { Li } from "@/components/Protos/Li";
import { OptionsButton } from "@/components/Protos/OptionsButton";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useEditorMaybe } from "@grapesjs/react";
import { minify } from "csso";
import { useLiveQuery } from "dexie-react-hooks";
import React, { useEffect, useRef } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ShowIf } from "../ShowIf";
import { Wordpress } from "../Protos/wordpress/Wordpress";
import { useRecoilState } from "recoil";
import {
  consoleLogsNotification,
  isAnimationsChangedState,
  showComponentsInLeftPanelState,
  showUpdateDialogState,
  viewsKeyState,
} from "@/helpers/atoms";
import { animationsSavingMsg } from "@/constants/confirms";
import { useBusyCallback } from "@/hooks/useBusyCallback";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { useActivateDialog } from "@/hooks/useActivateDialog";
import { getCurrentPlan } from "@/api/license.api";
import { usePlanLimitDialog } from "@/hooks/usePlanLimitDialog";
import { electronApi } from "@/utils/electronApi";

export const HomeNav = () => {
  const editor = useEditorMaybe();
  const navigate = useNavigate();
  const pushRef = useRef(refType);
  const pullRef = useRef(refType);
  const { isDesktop, status, isUpdateAvailable, update } = useAppUpdate();
  const { showActivateDialog } = useActivateDialog();
  const plan = getCurrentPlan();

  const projectData = useLiveQuery(async () => {
    return await getProjectData();
  });

  const [showsComponents, setShowsComponents] = useRecoilState(
    showComponentsInLeftPanelState,
  );

  const [logsNotification, setLogsNotification] = useRecoilState(
    consoleLogsNotification,
  );

  const [viewsKey, setViewKey] = useRecoilState(viewsKeyState);

  const [isAnimationsChanged, setAnimationsChanged] = useRecoilState(
    isAnimationsChangedState,
  );

  const [showUpdateDialog, setShowUpdateDialog] = useRecoilState(
    showUpdateDialogState,
  );

  const { showPlanLimitDialog } = usePlanLimitDialog();

  // const isDropboxHitLimits =
  //   projectData?.dbx_pull_times >= plan?.integrations?.dropbox?.times;

  useEffect(() => {
    const callback = async ({ detail }) => {
      console.log("req :", detail);

      if (detail.req) {
        await db.projects.update(+projectData.id, {
          dbx_pull_requried: true,
        });
      }
    };

    globalInstance.on(InfinitelyEvents.global.pull_require, callback);

    return () => {
      globalInstance.off(InfinitelyEvents.global.pull_require, callback);
    };
  }, [projectData]);

  const [handleDBXInit, { isLoading: isDBXInitLoading }] = useBusyCallback(
    async () => {
      const tid = toast.loading(
        <ToastMsgInfo msg={`Initializing dropbox project...`} />,
      );
      const dataMeta = await uploadDbxFileWithToastProgress(
        `/${projectData.name}.zip`,
        await getProject(),
        "",
      );
      if (!dataMeta) {
        throw new Error(`No data meta founded`);
      }
      console.log("data meta : ", dataMeta);
      await db.projects.update(getProjectId(), {
        dbx_pull_requried: false,
        dropboxFileMeta: dataMeta,
        dbx_pull_times: 0,
        dbx_push_times: 0,
      });
      toast.dismiss(tid);
      toast.success(<ToastMsgInfo msg={`Dropbox project initialized! 🎉`} />);
    },
  );

  const [pushToDBX, { isLoading: isDBXPushLoading }] = useBusyCallback(
    async () => {
      const cnfrm = confirm(
        `Are you sure you want to push to dropbox? This will overwrite your dropbox project files.`,
      );
      if (!cnfrm) {
        return;
      }
      const tid = toast.loading(
        <ToastMsgInfo msg={`Pushing dropbox project...`} />,
      );
      const dataMeta = await uploadDbxFileWithToastProgress(
        projectData.dropboxFileMeta.path_lower,
        await getProject(),
        projectData.dropboxFileMeta.rev,
      );
      if (!dataMeta) {
        throw new Error(`No data meta founded` );
      }
      console.log("data meta : ", dataMeta,(projectData?.dbx_push_times || 0) + 1,projectData?.dbx_push_times);
      // const projectData = await getProjectData();
      await db.projects.update(getProjectId(), {
        dbx_pull_requried: false,
        dropboxFileMeta: dataMeta,
        dbx_push_times: (projectData?.dbx_push_times || 0) + 1,
      });
      toast.dismiss(tid);
      toast.success(<ToastMsgInfo msg={`Dropbox project pushed! 🎉`} />);
    },
  );

  const [pullFromDBX, { isLoading: isDBXPullLoading }] = useBusyCallback(
    async () => {
      const tid = toast.loading(
        <ToastMsgInfo msg={`Pulling dropbox project...`} />,
      );

      const cnfrm = confirm(
        `Are you sure you want to pull from dropbox? This will overwrite your local project files.`,
      );

      if (!cnfrm) return;

      try {
        await pullProject(projectData);
        toast.success(<ToastMsgInfo msg={`Dropbox project pulled! 🎉`} />);
      } catch (error) {
        toast.error(<ToastMsgInfo msg={`Failed to pull from dropbox 😩`} />);
        throw new Error(error);
      } finally {
        toast.dismiss(tid);
      }
    },
  );

  /**
   * Leaving a big project must be INSTANT.
   *
   * The editor is marked as "leaving" BEFORE the route change, so every
   * background plugin (project thumbnail rasterization, motion handlers, ...)
   * skips its work, and the navigation happens in the same tick - no
   * stylesheet serialization, no screenshot, no store on the critical path.
   *
   * The GrapesJS teardown (O(page)) and the save of the unsaved changes run
   * AFTER the route was painted (see helpers/editorLeave.js). The save stays
   * bound to the project captured here, so it can never write into the next
   * project.
   */
  const leaveTo = (target) => {
    const startedAt = performance.now();

    // Capture the project/page BEFORE navigating: the deferred save has to
    // write into the project we are leaving, never into the next one.
    const projectId = editor.infProjectId ?? getProjectId();
    const pageName = editor.infPageName ?? localStorage.getItem(current_page_id);

    markEditorLeaving(editor, { projectId, pageName });

    navigate(target, { viewTransition: true });

    console.info(
      `[Infinitely] leave: navigate() returned after ${(
        performance.now() - startedAt
      ).toFixed(1)}ms`,
    );
  };

  const leave = () => {
    if (editor.getDirtyCount()) {
      const cnfrm = confirm(
        `Unsaved changes will be lost. Are you sure you want to leave?`,
      );

      if (!cnrfm) return;

      leaveTo(getLogoAppNavLink());
      return;
    }

    if (editor.infStore) {
      alert(`Hang tight, saving your work! 😍`);
      return;
    }

   

    [
      !isWordpress() && current_project_id,
      current_page_id,
      current_page_helmet,
      current_template_id,
      current_symbol_id,
      current_wp_page_helmet_id,
      current_symbol_rule,
    ]
    .filter(Boolean)
    .forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });

    leaveTo(getLogoAppNavLink());
  };

  return (
    <nav className="disable-when-load h-full  w-[55px] [&_svg]:!w-[20px] [&_svg]:!aspect-square border-r border-r-slate-600  p-2 flex flex-col justify-between items-center bg-surface-secondary auto-animate animate-go-to ">
      {/* <iframe ref={testRef} className="z-[15000] bg-white fixed top-0 left-0 w-full h-full border-2 border-border-default" ></iframe> */}
      <div className="flex flex-col items-center gap-3">
        <figure className="">
          {/* {Icons.logo({})} */}
          <button onClick={leave} className="cursor-pointer">
            <img src={config.logo} alt="logo" />
          </button>
        </figure>

        <section className="flex flex-col gap-2">
          <ul className="flex flex-col gap-5 items-center p-1.5 bg-surface-tertiary rounded-lg">
            {/* <Li>{Icons.plus()}</Li> */}
            <Li
              title="Pages"
              icon={Icons.stNote}
              onClick={(ev) => {
                // console.log(minify(``));

                // return;
                editor.runCommand(open_pages_manager_modal);
              }}
            />

            <Li
              title="Sympols & Templates"
              icon={Icons.components}
              onClick={() => {
                editor.runCommand(open_symbols_and_templates_manager_modal);
              }}
            />
            <Li
              title="Rest API Models"
              icon={Icons.db}
              onClick={() => {
                editor.runCommand(open_rest_models_modal);
              }}
            />
            <Li
              title="Library Installer"
              onClick={() => {
                editor.runCommand(open_library_installer_modal);
              }}
            >
              {Icons.installLibrary({ width: 25, height: 25 })}
            </Li>

            <Li
              title="Fonts Installer"
              onClick={() => {
                editor.runCommand(open_custom_font_installer_modal);
              }}
            >
              {Icons.fonts({ width: 22.5, height: 22.5 })}
            </Li>

            <Li
              title="Files Manager"
              icon={Icons.gallery}
              onClick={() => {
                editor.runCommand(open_files_manager_modal);
              }}
            />

            {/* <Li title="Github" icon={Icons.git} /> */}
          </ul>

          <ul className="flex flex-col  gap-5 items-center p-1.5 bg-surface-tertiary rounded-lg empty:hidden">
            <Li
              className="shrink-0"
              icon={Icons.layers}
              title="layers"
              onClick={(ev) => {
                setShowsComponents((old) => ({
                  ...old,
                  layers: !old.layers,
                  animationsBuilder: false,
                  viewPanel: false,
                }));
              }}
            />

            <Li
              // linkClassName="flex items-center justify-center"
              className="shrink-0"
              title="Animation Builder"
              onClick={(ev) => {
                // console.log(showPreview, isAnimationsChanged);

                if (isAnimationsChanged && showsComponents.animationsBuilder) {
                  const cnfrm = confirm(animationsSavingMsg);
                  if (cnfrm) {
                    setAnimationsChanged(false);
                    setAnimations([]);
                    // setShowAnimBuilder(false);
                    setShowsComponents((old) => ({
                      ...old,
                      layers: false,
                      animationsBuilder: false,
                      viewPanel: false,
                    }));
                  }
                } else {
                  // setShowAnimBuilder(!showAnimBuilder);
                  // setShowLayers(false);
                  setShowsComponents((old) => ({
                    ...old,
                    layers: false,
                    animationsBuilder: !old.animationsBuilder,
                    viewPanel: false, // old?.viewPanel,
                  }));
                  navigate("edite/styling");
                }
                // setShowAnimBuilder((old) => !old);
              }}

              // icon={Icons.animation}
            >
              {Icons.animation()}
            </Li>

            <Wordpress>
              <Li
                title="Wordpress"
                // icon={}
                onClick={() => {
                  setShowsComponents((old) => ({
                    ...old,
                    animationsBuilder: false,
                    layers: false,
                    stylesBuilder: false,
                    viewPanel:
                      showsComponents.views.viewKey === "wordpress"
                        ? !old?.viewPanel
                        : true,
                    // showsComponents.views.viewKey === "wordpress"
                    //   ? !old?.viewPanel
                    //   : true,
                    views: {
                      ...old?.views,
                      viewKey: "wordpress",
                    },
                  }));
                }}
              >
                <Icons.wordpress />
              </Li>
            </Wordpress>

            <Li
              title="Infinitely AI"
              // icon={}
              onClick={() => {
                setShowsComponents((old) => ({
                  ...old,
                  animationsBuilder: false,
                  layers: false,
                  stylesBuilder: false,
                  viewPanel:
                    showsComponents.views.viewKey === "aiBuilder"
                      ? !old?.viewPanel
                      : true,
                  views: {
                    ...old?.views,
                    viewKey: "aiBuilder",
                  },
                }));
              }}
            >
              <i className="[&_path]:transition-all [&:hover_path]:fill-white  w-full h-full flex justify-center items-center">
                <Icons.ai />
              </i>
            </Li>

            <Li
              title="themes"
              // icon={}
              onClick={() => {
                setShowsComponents((old) => ({
                  ...old,
                  animationsBuilder: false,
                  layers: false,
                  stylesBuilder: false,
                  viewPanel:
                    showsComponents.views.viewKey === "themesBuilder"
                      ? !old?.viewPanel
                      : true,
                  views: {
                    ...old?.views,
                    viewKey: "themesBuilder",
                  },
                }));
              }}
            >
              <i className="[&_path]:transition-all! [&:hover_path]:fill-white! [&:hover_path]:stroke-white!  w-full h-full flex justify-center items-center">
                <Icons.themes />
              </i>
            </Li>

            <Li
              title="console"
              notify={logsNotification}
              onClick={() => {
                setShowsComponents((old) => ({
                  ...old,
                  animationsBuilder: false,
                  layers: false,
                  stylesBuilder: false,
                  viewPanel:
                    showsComponents.views.viewKey === "console"
                      ? !old?.viewPanel
                      : true,
                  views: {
                    ...old?.views,
                    viewKey: "console",
                  },
                }));
              }}
            >
              <i className="[&_path]:transition-all [&:hover_path]:fill-white [&:hover_path]:stroke-white  w-full h-full flex justify-center items-center">
                <Icons.console />
              </i>
            </Li>

            {/* <Li title="Github" icon={Icons.git} /> */}
          </ul>
        </section>
      </div>

      <div>
        <ul className="flex flex-col gap-5 items-center p-1.5 py-2 bg-surface-tertiary rounded-lg ">
          <ShowIf condition={electronApi?.isDesktop}>
            <Li title="License Activation" onClick={showActivateDialog}>
              <i className="[&_path]:transition-all [&:hover_path]:fill-white   w-full h-full flex justify-center items-center">
                <Icons.licenseKey />
              </i>
            </Li>
          </ShowIf>

          <ShowIf condition={isDesktop}>
            <Li
              title={
                !isDesktop
                  ? "Check for updates"
                  : status === "checking"
                    ? "Checking for updates..."
                    : status === "installing"
                      ? "Installing update..."
                      : status === "downloading"
                        ? `Downloading update: ${Math.round(progress)}%`
                        : status === "error"
                          ? "Updates unavailable in development"
                          : isUpdateAvailable
                            ? `Update available: v${update?.version}`
                            : "Check for updates"
              }
              notify={isUpdateAvailable}
              onClick={(e) => {
                setShowUpdateDialog(!showUpdateDialog);
              }}
            >
              <i className="[&_path]:transition-all  [&:hover_path]:stroke-white  w-full h-full flex justify-center items-center">
                <Icons.needUpdate />
              </i>
            </Li>
          </ShowIf>

          <ShowIf condition={checkDropBoxSignInState()}>
            <Li title="Dropbox" className="!p-0" as="div">
              <OptionsButton
                className="!w-full aspect-square h-full "
                icon={
                  <i
                    className="
              w-full h-full flex justify-center items-center
              [&_path]:transition-all
              [&:hover_path]:fill-white
              "
                  >
                    {Icons.dropbox({})}
                  </i>
                }
              >
                <ShowIf condition={!projectData?.dropboxFileMeta?.path_lower}>
                  <Button
                    disabled={isDBXInitLoading}
                    onClick={async (ev) => {
                      if (!plan.integrations.dropbox.enabled) {
                        return showPlanLimitDialog();
                      }

                      await handleDBXInit();
                    }}
                  >
                    {Icons.initial({ strokeColor: "white" })} Init Project
                  </Button>
                </ShowIf>

                <ShowIf condition={projectData?.dropboxFileMeta?.path_lower}>
                  <menu className="flex flex-col gap-2 min-w-[100px]">
                    {projectData?.dropboxFileMeta?.path_lower && (
                      <>
                        <Button
                          refForward={pushRef}
                          disabled={isDBXPushLoading || isDBXPullLoading}
                          onClick={async (ev) => {
                            if (
                              projectData.dbx_push_times >=
                              plan.integrations.dropbox.times
                            ) {
                              return showPlanLimitDialog();
                            }

                            await pushToDBX();
                          }}
                        >
                          {Icons.upload({ strokeColor: "white" })}
                          <h1>Push</h1>
                        </Button>

                        <Button
                          refForward={pullRef}
                          // disabled={!projectData.dbx_pull_requried}
                          disabled={isDBXPullLoading || isDBXPushLoading}
                          onClick={async (ev) => {
                            if (
                              projectData.dbx_pull_times >=
                              plan.integrations.dropbox.times
                            ) {
                              return showPlanLimitDialog();
                            }

                            await pullFromDBX();
                          }}
                          style={{
                            backgroundColor: projectData.dbx_pull_requried
                              ? "crimson"
                              : null,
                          }}
                        >
                          {Icons.export("white")}
                          <h1>Pull</h1>
                        </Button>
                      </>
                    )}
                  </menu>
                </ShowIf>
              </OptionsButton>
            </Li>
          </ShowIf>

          <Li
            title="Settings"
            icon={Icons.setting}
            onClick={() => {
              editor.runCommand(open_settings_modal);
            }}
          />

          <Li
            title="Out to projects"
            icon={Icons.logOut}
            to=""
            onClick={() => {
              // Leaving a big project must be INSTANT.
              //
              // The editor is marked as "leaving" BEFORE the route change, so
              // every background plugin (project thumbnail rasterization,
              // motion handlers, ...) skips its work, and the navigation
              // happens in the same tick - no stylesheet serialization, no
              // screenshot, no store on the critical path.
              //
              // The GrapesJS teardown and the save of the unsaved changes
              // are deferred until the workspace was painted.
              const leave = () => leaveTo("workspace");

              if (editor.getDirtyCount()) {
                const cnfrm = confirm(
                  `There is changes not saved , are you sure to leave ?`,
                );

                if (!cnfrm) return;

                leave();
                return;
              }

              leave();
            }}
          />
        </ul>
      </div>
    </nav>
  );
};
