import { AssetsManager } from "@/components/Editor/AssetsManager";
import { CodeManagerModal } from "@/components/Editor/Modals/CodeManagerModal";
import { CodeManagerSharedModal } from "@/components/Editor/Modals/CodeManagerSharedModal";
import { CustomFontsModal } from "@/components/Editor/Modals/CustomFontsModal";
import { DeployModal } from "@/components/Editor/Modals/DeployModal";
import { DynamicTemplatesManager } from "@/components/Editor/Modals/DynamicTemplatesManager";
import { ErrorModal } from "@/components/Editor/Modals/ErrorModal";
import { FileEditorModal } from "@/components/Editor/Modals/FileEditorModal";
import { LibraryInstallerModal } from "@/components/Editor/Modals/LibraryInstallerModal";
import { MediaManager } from "@/components/Editor/Modals/MediaManagerModel";
import { PageHelmetModal } from "@/components/Editor/Modals/PageHelmetModal";
import { PagesManager } from "@/components/Editor/Modals/PagesManager";
import { RestAPIModels } from "@/components/Editor/Modals/RestAPIModels";
import { SettingsModal } from "@/components/Editor/Modals/SettingsModal";
import { SymbolCodeEditor } from "@/components/Editor/Modals/SymbolCodeEditor";
import { SymbolsAndTemplatesManager } from "@/components/Editor/Modals/SymbolsAndTemplatesManager";
import { WpCodeManagerModal } from "@/components/Editor/Modals/wordpress/CodeManagerModal";
// import { MediaManager } from "@/components/Editor/Modals/wordpress/MediaManager";
import { Icons } from "@/components/Icons/Icons";
import {
  open_code_manager_modal,
  open_custom_font_installer_modal,
  open_deploy_modal,
  open_file_editor_modal,
  open_files_manager_modal,
  open_library_installer_modal,
  open_page_helmet_modal,
  open_pages_manager_modal,
  open_rest_models_modal,
  open_settings_modal,
  open_symbol_code_editor_modal,
  open_symbols_and_templates_manager_modal,
  open_symbols_manager,
} from "@/constants/InfinitelyCommands";
import { closeCustomModal, openCustomModal } from "@/helpers/customEvents";
import { isNormal, isWordpress } from "@/helpers/functions";
import React from "react";

export const ModalTitle = ({ icon, title }) => {
  return (
    <>
      {icon}
      <span className="capitalize w-full">{title}</span>
    </>
  );
};

// Stable, serializable metadata for MCP modal identity. Never pass JSX or
// component instances through this map.
const MCP_MODAL_META = Object.freeze({
  [open_files_manager_modal]: { id: "filesManager", title: "Media Manager" },
  [open_pages_manager_modal]: { id: "pagesManager", title: "Pages Manager" },
  [open_symbol_code_editor_modal]: { id: "symbolCodeEditor", title: "Symbol Code Editor" },
  [open_library_installer_modal]: { id: "libraryInstaller", title: "Library Installer" },
  [open_rest_models_modal]: { id: "restApiModels", title: "REST API Models" },
  [open_custom_font_installer_modal]: { id: "customFontInstaller", title: "Custom font Installer" },
  [open_settings_modal]: { id: "settings", title: "Settings" },
  [open_deploy_modal]: { id: "deploy", title: "Deploy website" },
  [open_page_helmet_modal]: { id: "pageHelmet", title: "Page Helmet" },
  [open_code_manager_modal]: { id: "codeManager", title: "Code Manager" },
  [open_file_editor_modal]: { id: "fileEditor", title: "File Editor" },
  [open_symbols_and_templates_manager_modal]: { id: "symbolsAndTemplates", title: "Symbols & Templates Manager" },
  [open_symbols_manager]: { id: "symbolsManager", title: "Symbols Manager" },
});

function openMcpModal(editor, command, options) {
  const meta = MCP_MODAL_META[command];
  editor.runCommand("open:custom:modal", {
    ...options,
    mcpId: meta?.id || "",
    mcpTitle: meta?.title || "",
    mcpCommand: command,
  });
}

/**
 *
 * @param {import("grapesjs").Editor} editor
 */
export function customModal(editor) {
  editor.Commands.add("open:custom:modal", (editor, sender, options) => {
    window.dispatchEvent(
      openCustomModal({
        JSXModal: options.JSXModal,
        title: options.title,
        width: options.width || "65%",
        height: options.height || "calc(100%-70px)",
        mcpId: options.mcpId,
        mcpTitle: options.mcpTitle,
        mcpCommand: options.mcpCommand,
      })
    );
  });

  editor.Commands.add("close:custom:modal", (editor, sender, options) => {
    window.dispatchEvent(
      closeCustomModal({
        JSXModal: options.JSXModal,
        title: options.title,
      })
    );
  });

  editor.Commands.add(open_files_manager_modal, (editor, sender, options) => {
    openMcpModal(editor, open_files_manager_modal, {
      title: <ModalTitle icon={Icons.gallery('white')} title={"Media Manager"} />,
      JSXModal:<MediaManager />,
      // JSXModal: isWordpress() ? <MediaManager /> : <AssetsManager editor={editor} />,
      height: '90%'
    });
  });

  editor.Commands.add(open_pages_manager_modal, (editor, sender, options) => {
    openMcpModal(editor, open_pages_manager_modal, {
      title: <ModalTitle icon={Icons.stNote('white')} title={`${isNormal() ? 'Pages' : 'Posts'} Manager`} />,
      JSXModal: <PagesManager />,
      height: "90%",
    });
  });

  editor.Commands.add("open:error:modal", (editor, sender, options) => {
    openMcpModal(editor, "open:error:modal", {
      title: options.errMsg,
      JSXModal: <ErrorModal>{options.content}</ErrorModal>,
    });
  });

  // editor.Commands.add(
  //   open_dynamic_templates_modal,
  //   (editor, sender, options) => {
  //     openMcpModal(editor, open_dynamic_templates_modal, {
  //       title: (
  //         <ModalTitle
  //           icon={Icons.dynamicTemp({})}
  //           title={"Dynamic Templates Manager"}
  //         />
  //       ),
  //       JSXModal: <DynamicTemplatesManager />,
  //     });
  //   }
  // );

  editor.Commands.add(open_symbol_code_editor_modal, (editor, sender, options) => {
    openMcpModal(editor, open_symbol_code_editor_modal, {
      title: <ModalTitle icon={Icons.code({ strokeColor: 'white' })} title={"Symbol Code Editor"} />,
      JSXModal: <SymbolCodeEditor />,
      width: "90%",
      height: "93%",
    });
  });

  editor.Commands.add(
    open_library_installer_modal,
    (editor, sender, options) => {
      openMcpModal(editor, open_library_installer_modal, {
        title: (
          <ModalTitle
            icon={Icons.installLibrary({ strokeColor: 'white' })}
            title={"Library Installer"}
          />
        ),
        JSXModal: <LibraryInstallerModal />,
        width: "70%",
        height: "90%",
      });
    }
  );

  editor.Commands.add(open_rest_models_modal, (editor, sender, options) => {
    openMcpModal(editor, open_rest_models_modal, {
      title: <ModalTitle icon={Icons.db('white')} title={"Rest API Models"} />,
      JSXModal: <RestAPIModels />,
      width: "70%",
      height: "90%",
    });
  });

  editor.Commands.add(
    open_custom_font_installer_modal,
    (editor, sender, options) => {
      openMcpModal(editor, open_custom_font_installer_modal, {
        title: (
          <ModalTitle
            icon={Icons.fonts({ width: 30, height: 30, strokeColor: 'white' })}
            title={"Custom font Installer"}
          />
        ),
        JSXModal: <CustomFontsModal />,
        width: "65%",
        height: "80%",
      });
    }
  );

  editor.Commands.add(open_settings_modal, (editor, sender, options) => {
    openMcpModal(editor, open_settings_modal, {
      title: <ModalTitle icon={Icons.setting('white')} title={"Settings"} />,
      JSXModal: <SettingsModal />,
      width: "65%",
      height: "80%",
    });
  });

  editor.Commands.add(open_deploy_modal, (editor, sender, options) => {
    openMcpModal(editor, open_deploy_modal, {
      title: (
        <ModalTitle
          icon={Icons.deploy({ strokeColor: "white", width: 20, height: 20 })}
          title={"Deploy website"}
        />
      ),
      JSXModal: <DeployModal />,
      width: "70%",
      height: "88%",
    });
  });

  editor.Commands.add(open_page_helmet_modal, (editor, sender, options) => {
    openMcpModal(editor, open_page_helmet_modal, {
      title: <ModalTitle icon={Icons.helmet({ fill: 'white' })} title={`${isNormal() ? 'Page' : 'Post'} Helmet`} />,
      JSXModal: <PageHelmetModal />,
      width: "55%",
      height: "90%",
    });
  });

  editor.Commands.add(open_code_manager_modal, (editor, sender, options) => {
    openMcpModal(editor, open_code_manager_modal, {
      title: (
        <ModalTitle
          icon={Icons.code({ strokeWidth: 3, strokeColor: 'white' })}
          title={"Code Manager"}
        />
      ),
      JSXModal: <CodeManagerSharedModal />,
      // JSXModal: isWordpress() ? <WpCodeManagerModal /> : <CodeManagerModal />,
      width: "90%",
      height: "80%",
    });
  });

  editor.Commands.add(open_file_editor_modal, (editor, sender, options) => {
    openMcpModal(editor, open_file_editor_modal, {
      title: (
        <ModalTitle
          icon={Icons.file({ strokeWidth: 3, width: 24, height: 24, fill: "white" })}
          title={"File Editor"}
        />
      ),
      JSXModal: <FileEditorModal />,
      width: "90%",
      height: "93%",
    });
  });

  editor.Commands.add(open_symbols_and_templates_manager_modal, (editor, sender, options) => {
    openMcpModal(editor, open_symbols_and_templates_manager_modal, {
      title: (
        <ModalTitle
          icon={Icons.components('white')}
          title={"Symbols & Templates Manager"}
        />
      ),
      JSXModal: <SymbolsAndTemplatesManager />,
      width: "60%",
      height: "75%",
    });
  });
}
