import { DynamicTemplatesCreator } from "@/components/Editor/Modals/DynamicTemplatesCreator";
import { ReusableSympol } from "@/components/Editor/Modals/ReusableSympol";
import { editorIcons } from "@/components/Icons/editorIcons";
import { dynamic_container } from "@/constants/cmpsTypes";
import { addItemInToolBarForEditor } from "@/helpers/functions";
import React from "react";

export const createDynamicTemplate = (editor) => {
  addItemInToolBarForEditor({
    cmpType:dynamic_container,
    forAll:false,
    showInDynamic:true,
    commandCallback: (ed) => {
      ed.runCommand("open:custom:modal", {
        mcpId: "dynamicTemplateCreator",
        mcpCommand: "open:dynamic-templates-creator:modal",
        title: `Create Dynamic Template For Rest API`,
        JSXModal: <DynamicTemplatesCreator  />,
      });
    },
    label: editorIcons.dynamicTemp,
    id: "create-dynamic-template-tool",
    toolId: dynamic_container,
    commandName: "open:dynamic-templates-creator:modal",
    editor: editor,
    
  });
};
