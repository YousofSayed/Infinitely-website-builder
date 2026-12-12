import { modalDataState } from "@/helpers/atoms";
import { addClickClass } from "@/helpers/cocktail";
import { Icons } from "@/components/Icons/Icons";
import { BusyProvider } from "@/components/Protos/BusyProvider";
import { Button } from "@/components/Protos/Button";
import { P } from "@/components/Protos/P";
import { LibraryInstallerModal } from "@/components/Editor/Modals/LibraryInstallerModal";
import { RestAPIModels } from "@/components/Editor/Modals/RestAPIModels";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { LibraryInstaller } from "@/components/Editor/Protos/LibraryInstaller";
import Portal from "@/components/Editor/Portal";
import { useEditorMaybe } from "@grapesjs/react";
import React, { memo, useEffect, useLayoutEffect, useState } from "react";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { getProjectSettings } from "@/helpers/functions";
import { useProjectSettings } from "@/hooks/useProjectSettings";

const mcpScopeFromModal = (modalData) => {
  // Titles are often React elements; only primitives are safe as attributes.
  // Visible titles are intentionally excluded: scopes must not change when
  // copy changes or when a title is a React element.
  const candidates = [
    modalData?.mcpId,
    modalData?.id,
    modalData?.modalId,
    modalData?.name,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" || typeof candidate === "number") {
      const text = String(candidate).replace(/\s+/g, " ").trim().slice(0, 80);
      if (text) {
        const stable = text.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80);
        return stable || "modal";
      }
    }
  }
  return "modal";
};

export const CustomModals = () => {
  const editor = useEditorMaybe();
  const modalData = useRecoilValue(modalDataState);
  const setModalData = useSetRecoilState(modalDataState);
  const [isClose, setClose] = useState(false);
  const [modalProps, setModalProps] = useState({});
  const [projectSettings, setProjectSetting] = useProjectSettings();
  const modalScope = mcpScopeFromModal(modalData);

  useLayoutEffect(() => {
    if (!editor) return;
    const oldPreventAnimationsValue =
      projectSettings.stop_all_animation_on_page;

    editor.Storage.setAutosave(false);
    const wrapper = editor.getWrapper();
    const body = editor.Canvas.getBody();
    if(!body) return;
    const isOutLine = body.classList.contains("gjs-dashed");

    if(!wrapper.getEl())return;
    wrapper.getEl().classList.add(`inf-stop-all-animations`);
    isOutLine && body.classList.remove("gjs-dashed");
    editor.clearDirtyCount();
    editor.Storage.setAutosave(projectSettings.enable_auto_save);

    return () => {
      editor.Storage.setAutosave(false);
      oldPreventAnimationsValue
        ? wrapper.getEl().classList.add(`inf-stop-all-animations`)
        : wrapper.getEl().classList.remove(`inf-stop-all-animations`);

      isOutLine && body.classList.add("gjs-dashed");
      editor.clearDirtyCount();
      editor.Storage.setAutosave(projectSettings.enable_auto_save);
    };
  }, [editor, projectSettings]);

  return (
    <Portal container={document.querySelector("#root")}>
      <section
        id="main-modal"
        data-mcp-active-modal=""
        role="dialog"
        aria-label={modalScope}
        data-mcp-scope={modalScope}
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) {
            editor.Commands.run("close:custom:modal");
          }
        }}
        style={{ zIndex: 1000 }}
        className={`
          auto-animate
          fixed ${window?.electron?.isDesktop ? "top-[40px]" : "top-0"} left-0 transition-all bg-blue-950/40  w-full h-full flex justify-center items-center
          animate-go-to`}
      >
        <main
          style={{ ...modalProps }}
          onClick={(ev) => {
            ev.stopPropagation();
          }}
          className="auto-animate container m-auto [&:not(:has(.fit-modal))]:h-[75%] rounded-lg flex flex-col justify-between bg-surface-secondary shadow-md shadow-[#020617]"
        >
          <header className="w-full flex items-center rounded-lg rounded-br-none h-[60px] border-b-2 bg-surface-secondary border-b-slate-600">
            <section className="w-full flex justify-between items-center p-2">
              <FitTitle className="flex items-center gap-2">
                {modalData.title}
              </FitTitle>
              <section className="flex items-center gap-2 auto-animate">
                {/* <button
                  className="cursor-pointer flex items-center justify-center w-[27px] h-[27px] bg-yellow-600 rounded-full"
                  onClick={(ev) => {
                    addClickClass(ev.currentTarget, "click");
                    if (modalProps.width || modalProps.height) {
                      setModalProps({});
                    } else {
                      setModalProps({
                        width: "100%",
                        height: "100%",
                        margin: "unset",
                      });
                    }
                  }}
                >
                  {Icons.fullscreen({ fill: "white", height: 17, width: 17 })}
                </button> */}
                <button
                  data-mcp-control="modal.close"
                  onClick={(ev) => {
                    addClickClass(ev.currentTarget, "click");
                    editor.Commands.run("close:custom:modal");
                  }}
                  className="cursor-pointer flex items-center justify-center w-[27px] h-[27px] bg-brand-primary rounded-full"
                >
                  {Icons.close("white", 2, "blue")}
                </button>
              </section>
            </section>
          </header>

          <section className="animate-go-to p-2 h-full max-h-full overflow-auto rounded-bl-lg rounded-br-lg bg-surface-secondary auto-animate">
            <BusyProvider>{modalData.JSXModal}</BusyProvider>
          </section>
        </main>
      </section>
    </Portal>
  );
};
