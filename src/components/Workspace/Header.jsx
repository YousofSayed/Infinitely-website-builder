import { dbx_sign_in_state } from "@/constants/shared";
import { projectState, showCrtModalState } from "@/helpers/atoms";
import { restoreBlobs } from "@/helpers/bridge";
import { addClickClass, uniqueID } from "@/helpers/cocktail";
import { db } from "@/helpers/db";
import {
  authDropBox,
  checkDropBoxSignInState,
  getDropBoxAccessToken,
  getDropboxFileBlob,
  handleDropboxRedirect,
  listDropboxFiles,
  loadDropBoxProject,
  logOutFromDropBox,
  refreshDropboxToken,
} from "@/helpers/dropboxHandlers";
import { loadProject } from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { dropBoxFilesMeta, projectsType } from "@/helpers/jsDocs";
import { Input } from "@/components/Editor/Protos/Input";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { Icons } from "@/components/Icons/Icons";
import { Loader } from "@/components/Loader";
import { Button } from "@/components/Protos/Button";
import { OptionsButton } from "@/components/Protos/OptionsButton";
import JSZip from "jszip";
import { parseHTML } from "linkedom";
import { uniqueId } from "lodash";
import { For } from "million/react";
import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import { useBusyCallback } from "@/hooks/useBusyCallback";
import { ShowIf } from "@/components/ShowIf";
import { NoItemsHere } from "@/components/Protos/NoItemsHere";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { usePlanLimitDialog } from "@/hooks/usePlanLimitDialog";
import { isLimitHited } from "@/helpers/projectPlanLimit";
import { useMcpDialog } from "@/hooks/useMcpDialog";
import { electronApi } from "@/utils/electronApi";

export const Header = () => {
  const setShowCrtModal = useSetRecoilState(showCrtModalState);
  const [dbProjects, setDbProjects] = useRecoilState(projectState);
  const [dropboxFiles, setDropBoxFiles] = useState(dropBoxFilesMeta);
  const [uiRefresher, setUiRefresher] = useState(uniqueId(`${uniqueID()}-`));
  const inpFile = useRef();
  const {showPlanLimitDialog} = usePlanLimitDialog();
  const { showMcpDialog } = useMcpDialog();

  useEffect(() => {
    dbxHandler();

    const callback = ()=>{
      setUiRefresher(uniqueId(`${uniqueID()}-`));
      toast.success(<ToastMsgInfo msg={`Dropbox sign in successfully 💙`} />);
    }

    window.addEventListener(InfinitelyEvents.electronApp.updateDropBoxSignInState, callback);
    return () => {
      window.removeEventListener(InfinitelyEvents.electronApp.updateDropBoxSignInState, callback);
    };
    // (async () => {
    //   console.log("files list");
    // })();
  }, []);

  const dbxHandler = async () => {
    const isDropBoxInSignInState = Boolean(
      sessionStorage.getItem(dbx_sign_in_state),
    );
    if (isDropBoxInSignInState) {
      const res = await handleDropboxRedirect();
      res &&
        toast.success(<ToastMsgInfo msg={`Dropbox sign in successfully 💙`} />);
    }
  };

  const search = async (value = "") => {
    if (!value) return setDbProjects(await db.projects.toArray());

    const projects = await db.projects
      .filter((prjct) => prjct.name.includes(value))
      .toArray();
    setDbProjects(projects);
    // console.log(
    //   await db.projects.filter((prjct) => prjct.name.includes("d")).toArray()
    // );
  };

  /**
   *
   * @param {import("react").ChangeEvent} ev
   */
  const loadSite = async (ev) => {
    /**
     * @type {File}
     */
    const file = ev.target.files[0];
    console.log("load File start: ", file);

    // if(await isLimitHited()){
    //   showPlanLimitDialog();
    //   ev.target.value = "";
    //   return;
    // }

    loadProject(file);

    ev.target.value = "";
  };

  const [loadDBXProject, { isLoading: isLoadingDBX }] = useBusyCallback(
    async (ev, fileMeta) => {
      addClickClass(ev.currentTarget, "click");
      // if(await isLimitHited()){
      //   showPlanLimitDialog();
      //   return;
      // }
      await loadDropBoxProject(fileMeta.path_lower, {
        apps: "Dropbox",
        dropboxFileMeta: fileMeta,
      });
    },
  );

  const [getDropBoxFiles, { isLoading: isLoadingFiles }] = useBusyCallback(
    async (ev) => {
      // if (!checkDropBoxSignInState()) {
      //   toast.warn(<ToastMsgInfo msg={`You should sign in to dropbox`} />);
      //   return;
      // }
      const filesMeta = await listDropboxFiles("", true);
      console.log("files meta : ", filesMeta);

      setDropBoxFiles(filesMeta || []);
    },
  );



  // console.log(document.querySelectorAll('meta'));

  return (
    <header className="w-full   flex  text-text-primary font-semibold">
      <section className="container m-auto p-2 flex items-center justify-between gap-2 bg-surface-main  rounded-lg">
        <figure className="flex items-center gap-2 pr-2 ">
          {Icons.logo({})}
          <figcaption className="font-bold">Workspace</figcaption>
        </figure>

        <section className="flex rounded-lg overflow-hidden w-[50%] ">
          <figure className="flex items-center  px-3 bg-surface-secondary">
            {Icons.search({})}
          </figure>
          <Input
            onInput={(ev) => {
              search(ev.target.value);
            }}
            placeholder="Search..."
            className="bg-surface-secondary focus:border-none rounded-tl-none rounded-bl-none w-full"
          />
        </section>

        <section className="flex items-center gap-3">
          <OptionsButton
            onClick={getDropBoxFiles}
            icon={Icons.dropbox({ fill: "white" })}
          >
            <menu
              style={{ width: 300, height: 300 }}
              className={`overflow-hidden ${dropboxFiles.length && `grid grid-cols-2 grid-rows-[135px] gap-2 !overflow-x-hidden  overflow-y-auto  hideScrollBar rounded-lg   `}`}
            >
              <ShowIf
                condition={
                  Boolean(dropboxFiles.length) && checkDropBoxSignInState()
                }
              >
                {dropboxFiles.map((fileMeta, i) => (
                  <li key={i} className=" h-[135px]">
                    <figure className="p-2 h-full rounded-lg bg-surface-secondary flex flex-col items-center gap-3 w-full">
                      <i>
                        {Icons.file({ fill: "white", width: 30, height: 30 })}
                      </i>
                      <figcaption className="p-2 max-w-full bg-surface-tertiary rounded-md custom-font-size text-nowrap  overflow-hidden text-ellipsis">
                        {fileMeta.name}
                      </figcaption>
                      <SmallButton
                        disabled={isLoadingDBX}
                        tooltipTitle={`Export : ${fileMeta.name}`}
                        className="h-[35px] bg-surface-tertiary"
                        onClick={async (ev) => {
                          addClickClass(ev.currentTarget, "click");
                          // await loadDropBoxProject(fileMeta.path_lower, {
                          //   apps: "Dropbox",
                          //   dropboxFileMeta: fileMeta,
                          // });
                          await loadDBXProject(ev, fileMeta);
                        }}
                      >
                        {Icons.export("white")}
                      </SmallButton>
                    </figure>
                  </li>
                ))}
              </ShowIf>

              <ShowIf condition={isLoadingFiles  && !dropboxFiles.length}>
                <section className="w-full h-full">
                  <Loader />
                </section>
              </ShowIf>

              <ShowIf
                condition={
                  !isLoadingFiles && !dropboxFiles.length &&
                   !checkDropBoxSignInState()
                }
              >
               <section className="w-full h-full flex items-center justify-center">
                 <NoItemsHere
                  title={`You should to sign in to dropbox account`}
                />
               </section>
              </ShowIf>

              <ShowIf
                condition={
                 !isLoadingFiles && !Boolean(dropboxFiles.length) && checkDropBoxSignInState()
                }
              >
                <NoItemsHere title={`No Files Founded..!`} />
              </ShowIf>

             
            </menu>
          </OptionsButton>
          {/* </SmallButton> */}
          <Button
            onClick={(ev) => {
              setShowCrtModal(true);
            }}
          >
            {Icons.plus("white")} New site
          </Button>

          <Button
            onClick={(ev) => {
              inpFile.current.click();
            }}
          >
            {Icons.upload({ strokeColor: "white" })} Load site
          </Button>

          <ShowIf condition={electronApi?.isDesktop}>
            <Button title="Open MCP server panel" onClick={showMcpDialog}>
              {Icons.mcp("white")} MCP
            </Button>
          </ShowIf>

          <OptionsButton key={uiRefresher}>
            <menu>
              <li>
                {!checkDropBoxSignInState() ? (
                  <Button
                    onClick={(ev) => {
                      addClickClass(ev.currentTarget, "click");
                      authDropBox();
                    }}
                  >
                    <i>{Icons.dropbox({ fill: "white" })}</i>
                    <h1 className="capitalize">Sign in to dropbox</h1>
                  </Button>
                ) : (
                  <Button
                    style={{
                      backgroundColor: "crimson",
                    }}
                    className="bg-[crimson]"
                    onClick={(ev) => {
                      addClickClass(ev.currentTarget, "click");
                      logOutFromDropBox();
                      setUiRefresher(uniqueId(`${uniqueID()}-`));
                      toast.info(
                        <ToastMsgInfo msg={`You signed out from dropbox 👍`} />,
                      );
                    }}
                  >
                    <i>{Icons.dropbox({ fill: "white" })}</i>
                    <h1 className="capitalize font-medium">
                      Log out from dropbox
                    </h1>
                  </Button>
                )}
              </li>
            </menu>
          </OptionsButton>
          <input
            type="file"
            ref={inpFile}
            className="hidden"
            accept=".zip"
            onChange={loadSite}
          />
        </section>
      </section>
    </header>
  );
};
