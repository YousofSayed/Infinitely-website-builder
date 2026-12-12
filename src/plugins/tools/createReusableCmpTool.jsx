import { ReusableCmb } from "@/components/Editor/Modals/ReusableCmb";
import { editorIcons } from "@/components/Icons/editorIcons";
import { Icons } from "@/components/Icons/Icons";
import { addItemInToolBarForEditor, getInfinitelySymbolInfo } from "@/helpers/functions";
import { ModalTitle } from "@/plugins/cutomModal";
import React from "react";

export const createReusableCmpTool = (editor) => {
  const symbolInfo = getInfinitelySymbolInfo(editor.getSelected());

return  addItemInToolBarForEditor({
    forAll:true,
    cond:!symbolInfo.isSymbol,
    commandCallback: (ed) => {
      ed.runCommand("open:custom:modal", {
        mcpId: "templateCreator",
        mcpCommand: "open:reusable-creator:modal",
        title: <ModalTitle icon={Icons.templates({fill:'white'})} title={"Create Template"} />,
        JSXModal: <ReusableCmb editor={ed} />,
      });
    },
    label: editorIcons.save,
    commandName: "open:reusable-creator:modal",
    id:`create-template-tool`,
    editor: editor,
  });
};
