import { decodeHtmlAttribute } from "@/helpers/bridge";

import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { commentRgx } from "@/constants/rgxs";
import { current_symbol_id } from "@/constants/shared";
import { currentElState } from "@/helpers/atoms";
import {
  clearCommnets,
  getAlpineContext,
  getDirectiveContext,
  parseForDirective,
} from "@/helpers/bridge";
import { parse } from "@/helpers/cocktail";
import { getInfinitelySymbolInfo } from "@/helpers/functions";
import { useCmdsContext } from "@/hooks/useCmdsContext";
import { useInfinitelyUndoRedo } from "@/hooks/useInfinitelyUndoRedo";
import { Icons } from "@/components/Icons/Icons";
import { Accordion } from "@/components/Protos/Accordion";
import { AccordionItem } from "@/components/Protos/AccordionItem";
import { Button } from "@/components/Protos/Button";
import { DetailsNormal } from "@/components/Protos/DetailsNormal";
import { InfAccordion } from "@/components/Protos/InfAccordion";
import { SearchHeader } from "@/components/Protos/SearchHeader";
import { SwitchButton } from "@/components/Protos/SwitchButton";
import { Choices } from "@/components/Editor/Protos/Choices";
import { ObjectInput } from "@/components/Editor/Protos/Commands/ObjectInput";
import { Details } from "@/components/Editor/Protos/Details";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { Input } from "@/components/Editor/Protos/Input";
import { MiniTitle } from "@/components/Editor/Protos/MiniTitle";
import { Select } from "@/components/Editor/Protos/Select";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useEditorMaybe } from "@grapesjs/react";
import { js_beautify } from "js-beautify";
import { cloneDeep } from "lodash";
import React, { memo, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Tooltip } from "react-tooltip";
import { useRecoilValue } from "recoil";
import { ShowIf } from "../ShowIf";
import { decode } from "he";
import { directives } from "@/constants/cmds";

//
//

export const Commands = () => {
  const editor = useEditorMaybe();
  const [cmds, setCmds] = useState(directives);
  const [dataObject, setDataObject] = useState({});
  const selectedEl = useRecoilValue(currentElState);
  const [selectedAttributes, setSelectedAttributes] = useState({});
  const [selectedType, setSelectedType] = useState("");
  const [cmdsContext, setCmdsContext] = useCmdsContext();
  const typingTimeout = useRef();
  const [customDirevtives, setCustomDirectives] = useState({
    "v-for": {
      varName: "",
      index: "",
      array: "",
    },
    "v-if": "",
    "x-teleport": "",
  });

  // useInfinitelyUndoRedo([cmds , setCmds])

  useEffect(() => {
    const sle = editor?.getSelected?.();
    if (!sle) return;
    const type = sle.get("type") == "template" ? sle.get("type") : "";
    setSelectedType(type);
    Object.entries(editor?.getSelected?.()?.getAttributes()).forEach(
      ([key, value]) => {
        key.startsWith("v-") && !value && sle.removeAttributes(key);
      },
    );
    const selectedAttributes = editor?.getSelected?.()?.getAttributes() || {};
    setSelectedAttributes(selectedAttributes);
    setCustomDirectives({
      ...customDirevtives,
      "v-if": selectedAttributes["v-if"],
      "v-for": {
        ...(parseForDirective(selectedAttributes["v-for"]) || {}),
      },
    });
    // console.log(parseForDirective(selectedAttributes["v-for"]));
    setCmdsContext();
  }, [selectedEl]);

  useEffect(() => {
    if (!editor) return;
    const callback = () => {
      const selectedAttributes = editor?.getSelected?.()?.getAttributes() || {};
      setSelectedAttributes(selectedAttributes);
      setCustomDirectives({
        ...customDirevtives,
        "v-if": decodeHtmlAttribute(selectedAttributes["v-if"], {
          isAttributeValue: true,
        }),
        "v-for": {
          ...(parseForDirective(selectedAttributes["v-for"]) || {}),
        },
      });
      // console.log({
      //   ...customDirevtives,
      //   'v-if': selectedAttributes['v-if'],
      //   "v-for": {
      //     ...customDirevtives["v-for"],
      //     ...(parseForDirective(selectedAttributes["v-for"]) || {}),
      //   },
      // });

      setCmdsContext();
    };
    editor.on(InfinitelyEvents.directives.update, callback);
    editor.on("component:update", setCmdsContext);
    // editor.on('undo', callback);
    // editor.on('redo', callback);
    return () => {
      editor.off(InfinitelyEvents.directives.update, callback);
      editor.off("component:update", setCmdsContext);
      // editor.off('redo', callback);
      // editor.off('undo', callback);
    };
  }, [editor]);

  const objectSplitter = (string = "") => {
    // string = clearCommnets(string);
    console.log(string);

    if (!string) return "";

    if (string.startsWith("(") && string.endsWith(")")) {
      string = string.slice(1, -1).trim();
      if (string.startsWith("{") && string.endsWith("}")) {
        return string;
      } else {
        toast.error(<ToastMsgInfo msg={`Object is not valid`} />);
      }
    } else {
      toast.error(<ToastMsgInfo msg={`Object is not valid`} />);
    }

    console.log(string);
  };

  const addValue = (value = "", i) => {
    const clone = cloneDeep(cmds);
    clone[i].value = value;
    setCmds(clone);
  };

  const addSuffixValue = (value = "", i) => {
    const clone = cloneDeep(cmds);
    clone[i].suffixValue = value;
    setCmds(clone);
  };

  const addModifierValue = (value = "", i) => {
    const clone = cloneDeep(cmds);
    clone[i].modifierValue = value;
    setCmds(clone);
  };

  const addModifier = (modifier = "", i) => {
    const clone = cloneDeep(cmds);
    clone[i].selectedModifiers = [
      ...(clone?.[i]?.selectedModifiers || []),
      modifier,
    ];
    setCmds(clone);
  };

  const removeModifier = (modifier = "", i) => {
    const clone = cloneDeep(cmds);
    clone[i].selectedModifiers = clone[i].selectedModifiers.filter(
      (key) => key.toLowerCase() != modifier,
    );
    setCmds(clone);
    return clone;
  };

  const removeAttribute = (attribute = "") => {
    if (!attribute) return;
    const sle = editor.getSelected();
    sle.removeAttributes([attribute]);
    editor.trigger(InfinitelyEvents.directives.update);
  };

  const handleAddingAttributes = (value = "", directive) => {
    typingTimeout.current && clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      const sle = editor.getSelected();
      if (!value) {
        sle.removeAttributes([directive]);
      } else {
        sle.addAttributes(
          {
            [directive]: value,
          },
          { avoidStore: true },
        );
      }
      // editor.trigger(InfinitelyEvents.directives.update);
      const symbolInfo = getInfinitelySymbolInfo(sle);
      if (symbolInfo.isSymbol) {
        sessionStorage.setItem(current_symbol_id, symbolInfo.mainId);
        editor.trigger(
          `${InfinitelyEvents.symbols.update}:${symbolInfo.mainId}`,
          symbolInfo.mainId,
          sle,
          JSON.stringify(symbolInfo.symbol),
        );
      }
      // editor.store();
      editor.trigger(InfinitelyEvents.directives.update);
    }, 300);
  };

  const isRequired = (string, bool) => {
    return bool ? `${string} (required)` : string;
  };

  const isStartsAndEndsWithParens = (string) => {
    return string.startsWith("(") && string.endsWith(")");
  };

  const setType = (type) => `/**\n* @type {${type}}\n*/`;

  const handleStyleAndClassAttributes = (
    mEditor,
    suffixes,
    value = "",
    isSetValue = true,
  ) => {
    console.log("suffixes from : ", suffixes);
    console.log("new Val before: ", value);

    value = clearCommnets(value);
    if (suffixes?.includes?.("class")) {
      if (value) {
        if (value.startsWith("(")) value = value.slice(1);
        if (value.endsWith(")")) value = value.slice(0, -1);
      }
      //?.replace(/\(|\)/gi, "")
      const newVal = `(${value || `{\n\n}`})`;
      isSetValue && mEditor.setValue(newVal);
      return newVal;
    } else if (suffixes?.includes?.("style")) {
      const newVal = `
                                  ${setType("CSSStyleDeclaration")}
                                  ${
                                    isStartsAndEndsWithParens(value)
                                      ? value
                                      : (value && `(${value})`) || `({\n\n})`
                                  }`;
      isSetValue && mEditor.setValue(newVal);
      return newVal;
    } else {
      const newVal = value;
      console.log("new Val : ", newVal);

      isSetValue && mEditor.setValue(newVal);
      return newVal;
    }
  };

  const search = (value = "") => {
    if (!value) {
      setCmds(directives);
      return;
    }
    const newArr = cmds.filter(
      (cmd) => cmd.directive.includes(value) || cmd.name.includes(value),
    );
    setCmds(newArr);
  };

  return (
    <section className="flex flex-col gap-2  animate-go-to auto-animate">
      <SearchHeader search={search} />
      <Accordion>
        {/* {selectedType && (
         
        )} */}

        {editor?.getSelected?.()?.parent?.()?.get?.("type") != "wrapper" &&
          editor?.getSelected?.()?.get?.("type") != "wrapper" && (
            <AccordionItem
              title={"for"}
              notify={Boolean(selectedAttributes["v-for"])}
            >
              <section className="mt-2 flex flex-col  gap-2 p-1 text-[14px] bg-surface-secondary rounded-lg">
                <FitTitle>Var </FitTitle>
                <Input
                  className="bg-surface-tertiary w-full"
                  placeholder="var"
                  value={customDirevtives["v-for"]?.varName || ""}
                  onInput={(ev) => {
                    // const value = !customDirevtives["v-for"].array ? '' : ev.target.value;
                    const value = ev.target.value;
                    // if(!value)handleAddingAttributes('' , 'v-for');
                    if (
                      !value &&
                      !customDirevtives["v-for"].index &&
                      !customDirevtives["v-for"].array
                    ) {
                      handleAddingAttributes("", "v-for");
                      return;
                    }

                    handleAddingAttributes(
                      `(${value} , ${customDirevtives["v-for"].index || ""}) in ${customDirevtives["v-for"].array || ""}`,
                      "v-for",
                    );

                    setCustomDirectives({
                      ...customDirevtives,
                      "v-for": {
                        ...customDirevtives["v-for"],
                        varName: value,
                      },
                    });
                  }}
                />
                <FitTitle>Index </FitTitle>
                <Input
                  className="bg-surface-tertiary w-full"
                  placeholder="index"
                  value={customDirevtives["v-for"]?.index || ""}
                  onInput={(ev) => {
                    const value = ev.target.value;
                    // const value = !customDirevtives["v-for"].array ? '' : ev.target.value;
                    // if(!value)handleAddingAttributes('' , 'v-for');

                    if (
                      !value &&
                      !customDirevtives["v-for"].varName &&
                      !customDirevtives["v-for"].array
                    ) {
                      handleAddingAttributes("", "v-for");
                      return;
                    }

                    handleAddingAttributes(
                      `(${customDirevtives["v-for"].varName || ""} , ${value || ""}) in ${customDirevtives["v-for"].array || ""}`,
                      "v-for",
                    );

                    setCustomDirectives({
                      ...customDirevtives,
                      "v-for": {
                        ...customDirevtives["v-for"],
                        index: value,
                      },
                    });
                  }}
                />
                <FitTitle>Array </FitTitle>
                <Select
                  placeholder="array"
                  isCode
                  allowCmdsContext
                  allowRestAPIModelsContext
                  value={customDirevtives["v-for"]?.array || ""}
                  codeProps={{
                    language: "javascript",
                    onMount(mEditor) {
                      mEditor.setValue(
                        js_beautify(customDirevtives["v-for"]?.array || ""),
                      );
                    },
                    onChange(value) {
                      // if (!value) {
                      //   editor.getSelected().removeAttributes(["v-for"]);
                      // } else {
                      //   editor.getSelected().addAttributes({
                      //     "v-for": `(${customDirevtives["v-for"].varName} , ${customDirevtives["v-for"].index}) in ${value}`,
                      //   });
                      // }
                      // editor.trigger(InfinitelyEvents.directives.update);
                      if (
                        (!customDirevtives["v-for"].varName ||
                          !customDirevtives["v-for"].index) &&
                        value
                      ) {
                        return toast.warn(
                          <ToastMsgInfo msg={`Fill all fields please`} />,
                        );
                      } else if (
                        !customDirevtives["v-for"].varName &&
                        !customDirevtives["v-for"].index &&
                        !value
                      ) {
                        return handleAddingAttributes("", "v-for");
                      }

                      // if (
                      //   (customDirevtives["v-for"].varName ||
                      //     customDirevtives["v-for"].index) &&
                      //   !value
                      // ) {
                      //   // return;
                      // } else {
                      //   handleAddingAttributes(
                      //     value
                      //       ? `(${customDirevtives["v-for"].varName} , ${customDirevtives["v-for"].index}) in ${value}`
                      //       : "",
                      //     "v-for"
                      //   );
                      // }

                      // console.log(
                      //   "update code v-for",
                      //   `(${customDirevtives["v-for"].varName} , ${customDirevtives["v-for"].index}) in ${value}`.match(
                      //     /^\(\s*(\w+)\s*,\s*(\w+)\s*\)\s+in\s+(.+)?$/,
                      //   ),
                      // );

                      handleAddingAttributes(
                        `(${customDirevtives["v-for"].varName} , ${customDirevtives["v-for"].index}) in ${value}`,
                        "v-for",
                      );
                    },
                  }}
                />
              </section>
            </AccordionItem>
          )}

        <ShowIf
          condition={
            // editor?.getSelected?.()?.parent?.()?.get?.("type") != "wrapper" &&
            editor?.getSelected?.()?.get?.("type") != "wrapper"
          }
        >
          {() => (
            <AccordionItem
              title={"if"}
              notify={Boolean(selectedAttributes["v-if"])}
            >
              <section className="mt-2 animate-go-to auto-animate">
                <Select
                  placeholder="Code"
                  isCode
                  allowCmdsContext
                  allowRestAPIModelsContext
                  className="p-[unset]"
                  value={selectedAttributes["v-if"]}
                  codeProps={{
                    language: "javascript",
                    onMount(mEditor) {
                      mEditor.setValue(js_beautify(selectedAttributes["v-if"]));
                    },
                    onChange(value) {
                      handleAddingAttributes(value, "v-if");
                      // editor.getSelected().addAttributes({
                      //   "v-if": value,
                      // });
                      // editor.trigger(InfinitelyEvents.directives.update);
                    },
                  }}
                />
              </section>
            </AccordionItem>
          )}
        </ShowIf>

        {/* <AccordionItem title={"teleport"}>
            <section className="mt-2">
              <Input
                placeholder="Selector"
                className="w-full bg-surface-tertiary"
                value={selectedAttributes["x-teleport"]}
                onInput={(ev) => {
                  // editor.getSelected().addAttributes({
                  //   "x-teleport": ev.target.value,
                  // });
                  // editor.trigger(InfinitelyEvents.directives.update);
                  handleAddingAttributes(ev.target.value, "x-teleport");
                }}
              />
            </section>
          </AccordionItem> */}

        {cmds.map((cmd, i) => {
          if (
            cmd.showInAllComponents ||
            (!cmd.showInAllComponents &&
              editor?.getSelected?.()?.get?.("type") != "wrapper" &&
              editor?.getSelected?.()?.parent?.()?.get?.("type") != "wrapper")
          ) {
            return (
              <AccordionItem
                title={cmd.name}
                notify={Boolean(
                  Object.keys(selectedAttributes).some((dv) =>
                    dv.startsWith(cmd.directive),
                  ),
                )}
                key={i}
                className={`${
                  Object.keys(selectedAttributes).includes(cmd.directive)
                    ? "border-l-2 border-l-blue-600"
                    : ""
                }`}
              >
                {cmd.type == "object" && (
                  <section className="flex gap-2 mt-2">
                    <Select
                      isCode
                      allowRestAPIModelsContext
                      allowCmdsContext
                      className="p-[unset]"
                      value={
                        getDirectiveContext(
                          selectedAttributes,
                          cmd.directive,
                        )?.[cmd.directive]?.value
                      }
                      placeholder="Code..."
                      codeProps={{
                        language: cmd.codeLang ? cmd.codeLang : "javascript",
                        value: (() => {
                          const attrVal = getDirectiveContext(
                            selectedAttributes,
                            cmd.directive,
                          )?.[cmd.directive]?.value;

                          const formatedVal = js_beautify(
                            `(${
                              attrVal && isStartsAndEndsWithParens(attrVal)
                                ? attrVal
                                : `{
                          
                          }`
                            })`,
                          );

                          console.log(formatedVal);

                          return formatedVal;
                        })(),
                        onChange(value) {
                          // typingTimeout.current &&
                          //   clearTimeout(typingTimeout.current);
                          // typingTimeout.current = setTimeout(() => {

                          //   console.log(objectSplitter(value));
                          // }, 300);
                          if (!value) {
                            cmd.callback({
                              value: "",
                              editor,
                            });
                            return;
                          }

                          cmd.callback({
                            value: isStartsAndEndsWithParens(value)
                              ? objectSplitter(value)
                              : objectSplitter(
                                  js_beautify(
                                    `(${
                                      value ||
                                      `{
                          
                          }`
                                    })`,
                                  ),
                                ),
                            editor,
                          });
                        },
                        onMount(monacEditor) {
                          monacEditor.setValue(
                            js_beautify(
                              `(${
                                getDirectiveContext(
                                  selectedAttributes,
                                  cmd.directive,
                                )?.[cmd.directive]?.value ||
                                `{
                          
                          }`
                              })`,
                            ),
                          );
                          monacEditor.setPosition({
                            lineNumber: 3, // Line 3 (1-based: "`" is line 1, empty line is line 2, "here" is line 3)
                            column: 1, // Column 1 (start of "here")
                          });

                          // Optional: Ensure the caret is visible by revealing the position
                          monacEditor.revealPosition({
                            lineNumber: 3,
                            column: 1,
                          });
                        },
                      }}
                    />
                  </section>
                )}

                {cmd.type == "code" && (
                  <section className="flex gap-2 mt-2">
                    <Select
                      isCode
                      allowCmdsContext
                      allowRestAPIModelsContext
                      className="p-[unset]"
                      placeholder="Code..."
                      value={
                        getDirectiveContext(
                          selectedAttributes,
                          cmd.directive,
                        )?.[cmd.directive]?.value
                      }
                      codeProps={{
                        value: `${
                          getDirectiveContext(
                            selectedAttributes,
                            cmd.directive,
                          )?.[cmd.directive]?.value || ""
                        }`,
                        language: cmd.codeLang ? cmd.codeLang : "javascript",
                        onChange(value) {
                          // typingTimeout.current &&
                          //   clearTimeout(typingTimeout.current);
                          // typingTimeout.current = setTimeout(() => {
                          //   // console.log(value);

                          //   // console.log(value);
                          // });

                          cmd.callback({
                            value: value,
                            editor,
                          });
                        },
                        onMount(mEditor) {
                          mEditor.setValue(
                            js_beautify(
                              `${
                                getDirectiveContext(
                                  selectedAttributes,
                                  cmd.directive,
                                )?.[cmd.directive]?.value || ""
                              }`,
                            ),
                          );
                          mEditor.setPosition({
                            lineNumber: 3, // Line 3 (1-based: "`" is line 1, empty line is line 2, "here" is line 3)
                            column: 1, // Column 1 (start of "here")
                          });

                          // Optional: Ensure the caret is visible by revealing the position
                          mEditor.revealPosition({
                            lineNumber: 3,
                            column: 1,
                          });
                        },
                      }}
                    />
                  </section>
                )}

                {cmd.type == "check" && (
                  <section className="flex items-center justify-between gap-2 p-1 bg-surface-secondary rounded-lg">
                    <FitTitle>{cmd.name}</FitTitle>
                    <SwitchButton
                      defaultValue={parse(
                        getDirectiveContext(
                          selectedAttributes,
                          cmd.directive,
                        )?.[cmd.directive]?.value,
                      )}
                      onActive={() => {
                        cmd.callback({
                          editor,
                          value: `true`,
                        });
                      }}
                      onUnActive={() => {
                        cmd.callback({
                          editor,
                          value: `false`,
                        });
                      }}
                    />
                  </section>
                )}

                {(cmd.type == "multi" || cmd.type == "multi-once") && (
                  <section className="flex flex-col gap-2  p-1 bg-surface-secondary rounded-lg animate-go-to auto-animate">
                    <ShowIf condition={cmd.keywordsForMulti?.length}>
                      <FitTitle>Suffix</FitTitle>
                      <Select
                        // label="Suffix"
                        keywords={cmd.keywordsForMulti}
                        placeholder={isRequired(
                          "Add Suffix",
                          cmd.isSuffixRequired,
                        )}
                        value={cmd.suffixValue}
                        onAll={(value) => {
                          addSuffixValue(value, i);
                        }}
                      />
                    </ShowIf>

                    <ShowIf condition={cmd.modifiers?.length}>
                      <FitTitle>Modifiers</FitTitle>
                      <section className="flex gap-2 ">
                        <Select
                          // label="modifier"
                          keywords={cmd.modifiers}
                          placeholder={isRequired(
                            "Add Modifier",
                            cmd.isModifiersRequired,
                          )}
                          value={cmd.modifierValue}
                          onAll={(value) => {
                            addModifierValue(value, i);
                          }}
                        />
                        <SmallButton
                          onClick={(ev) => {
                            addModifier(cmd.modifierValue, i);
                          }}
                        >
                          {Icons.plus("white")}
                        </SmallButton>
                      </section>
                    </ShowIf>

                    {cmd?.selectedModifiers &&
                      !!cmd.selectedModifiers.length && (
                        <Choices
                          keywords={cmd.selectedModifiers || []}
                          onCloseClick={(ev, keyword) => {
                            removeModifier(keyword, i);
                          }}
                        />
                      )}

                    <FitTitle>Value</FitTitle>
                    {cmd.valueInputType == "input" && (
                      <Input
                        placeholder={isRequired(
                          "Add Value",
                          cmd.isValueRequired,
                        )}
                        className="bg-surface-tertiary py-3"
                        value={cmd.value}
                        onInput={(ev) => {
                          addValue(ev.target.value, i);
                        }}
                      />
                    )}

                    {cmd.valueInputType == "code" && (
                      <Select
                        value={cmd.value}
                        isCode
                        allowCmdsContext
                        allowRestAPIModelsContext
                        placeholder={isRequired(
                          "Add Value",
                          cmd.isValueRequired,
                        )}
                        codeProps={{
                          value: cmd.value,
                          language: cmd.codeLang || "text",
                          onChange(value) {
                            addValue(value, i);
                          },
                          onMount(mEditor) {
                            handleStyleAndClassAttributes(
                              mEditor,
                              cmd.suffixValue,
                              cmd.value,
                            );
                          },
                        }}
                      />
                    )}

                    {/* <h1 className="text-text-primary font-semibold capitalize">Value:</h1> */}
                    {cmd.valueInputType == "select" && (
                      <Select
                        value={cmd.value}
                        placeholder={isRequired(
                          "Add Value",
                          cmd.isValueRequired,
                        )}
                        onAll={(value) => {
                          addValue(value, i);
                        }}
                      />
                    )}
                    {/* 439528 */}
                    <Button
                      className="w-fit self-end px-5 py-2 flex items-center justify-center"
                      onClick={() => {
                        const isValue = cmd.isValueRequired && !cmd.value;
                        const isSuffix =
                          cmd.isSuffixRequired && !cmd.suffixValue;
                        const ismodifiers =
                          cmd.isModifiersRequired &&
                          !cmd.selectedModifiers &&
                          !cmd.selectedModifiers.length;

                        if (isValue || isSuffix || ismodifiers) {
                          toast.error(
                            <ToastMsgInfo
                              msg={`Please fill all required fields`}
                            />,
                          );
                          return;
                        }
                        console.log("suffix : ", cmd.suffixValue);
                        try {
                          const obj = getDirectiveContext(
                            selectedAttributes,
                            cmd.directive,
                          );
                          if (
                            cmd.type == "multi-once" &&
                            obj &&
                            Object.keys(obj).length
                          ) {
                            const clone = cloneDeep(cmds);
                            clone[i].suffixValue = "";
                            clone[i].selectedModifiers = [];
                            clone[i].value = "";
                            clone[i].modifierValue = "";
                            setCmds(clone);
                            toast.warn(
                              <ToastMsgInfo
                                msg={`This directive can be added only once`}
                              />,
                            );
                            return;
                          }

                          cmd.callback({
                            editor,
                            value:
                              cmd.nestedMaybeObjectModel &&
                              (cmd.suffixValue == "class" ||
                                cmd.suffixValue == "style")
                                ? objectSplitter(cmd.value)
                                : cmd.value,
                            suffix: cmd.suffixValue,
                            modifiers: cmd.selectedModifiers,
                            // callback() {

                            // },
                          });

                          setTimeout(() => {
                            const clone = cloneDeep(cmds);
                            clone[i].suffixValue = "";
                            clone[i].selectedModifiers = [];
                            clone[i].value = "";
                            clone[i].modifierValue = "";
                            setCmds(clone);
                          });
                        } catch (error) {
                          throw new Error(`Directives Error :  ${error}`, {
                            cause: "Directives Error",
                          });
                        }
                      }}
                    >
                      {Icons.plus("white")}
                      Add
                    </Button>

                    {/* =========================Nested childs========================  */}
                    {Object.keys(
                      getDirectiveContext(selectedAttributes, cmd.directive),
                    ).map((key, x) => {
                      const obj = getDirectiveContext(
                        selectedAttributes,
                        cmd.directive,
                      );
                      console.log("nested : ", cmd);

                      return (
                        <section
                          className="flex flex-col  gap-2 p-2 bg-surface-tertiary rounded-lg animate-go-to auto-animate"
                          key={x}
                        >
                          <FitTitle
                            id={`${cmd.directive}-${x}`}
                            className=" overflow-hidden text-ellipsis"
                          >
                            {key}
                          </FitTitle>
                          <Tooltip
                            anchorSelect={`#${cmd.directive}-${x}`}
                            className="z-[100] max-w-[40%] whitespace-pre-wrap break-all text-lg"
                            opacity={1}
                            place="top-start"
                            positionStrategy="fixed"
                            float
                          >
                            <h1>{cmd.directive}</h1>
                            <ul>
                              {obj[key]?.suffixes?.map((suffix, z) => (
                                <li key={z}>{suffix}</li>
                              ))}
                            </ul>
                            <ul>
                              {obj[key]?.modifires?.map((modifire, y) => (
                                <li key={y}>{modifire}</li>
                              ))}
                            </ul>
                          </Tooltip>

                          <section className="flex gap-2 ">
                            {cmd.nestedInputType == "input" && (
                              <Input
                                placeholder="Value"
                                value={obj[key].value}
                                onInput={(ev) => {
                                  // cmd.nestedCallback({
                                  //   editor,
                                  //   targetAttribute: key,
                                  //   value: ev.target.value,
                                  // });

                                  // typingTimeout.current &&
                                  //   clearTimeout(typingTimeout.current);
                                  // typingTimeout.current = setTimeout(() => {
                                  // });
                                  cmd.nestedCallback({
                                    editor,
                                    targetAttribute: key,
                                    value: ev.target.value,
                                  });
                                }}
                              />
                            )}

                            {cmd.nestedInputType == "code" && (
                              <Select
                                isCode
                                allowCmdsContext
                                allowRestAPIModelsContext
                                placeholder="Value"
                                className="p-[unset] "
                                value={obj[key].value}
                                codeProps={{
                                  value: handleStyleAndClassAttributes(
                                    undefined,
                                    obj?.[key]?.suffixes,
                                    obj?.[key]?.value,
                                    false,
                                  ),
                                  language: cmd.nestedCodeLang || "text",
                                  onChange(value) {
                                    // typingTimeout.current &&
                                    //   clearTimeout(typingTimeout.current);
                                    // typingTimeout.current = setTimeout(() => {
                                    //   console.log("dsa", obj, key);

                                    // }, 50);
                                    // alert("value : ", value);
                                    // console.log(
                                    //   "vaaaaaaaaaaaaaaaaalls",
                                    //   (() => {
                                    //     const clearedValue =
                                    //       clearCommnets(value);
                                    //     // console.log(
                                    //     //   "valo : ",
                                    //     //   value,
                                    //     //   objectSplitter(value),
                                    //     // );

                                    //     if (
                                    //       clearedValue.startsWith(`(`) &&
                                    //       clearedValue.endsWith(`)`)
                                    //     ) {
                                    //       return objectSplitter(value) || value;
                                    //     } else {
                                    //       return value;
                                    //     }
                                    //   })(),
                                    // );
                                    cmd.nestedCallback({
                                      editor,
                                      targetAttribute: key,
                                      value: cmd.nestedMaybeObjectModel
                                        ? (() => {
                                            const clearedValue = value;
                                            // clearCommnets(value);
                                            // console.log(
                                            //   "valo : ",
                                            //   value,
                                            //   objectSplitter(value),
                                            // );

                                            if (
                                              clearedValue.startsWith(`(`) &&
                                              clearedValue.endsWith(`)`)
                                            ) {
                                              return (
                                                objectSplitter(value) || value
                                              );
                                            } else {
                                              return value;
                                            }
                                          })()
                                        : value,
                                    });
                                  },
                                  onMount(mEditor) {
                                    console.log(
                                      "obj[key].value",
                                      obj[key].value,
                                    );

                                    handleStyleAndClassAttributes(
                                      mEditor,
                                      obj?.[key]?.suffixes,
                                      obj?.[key]?.value,
                                    );
                                  },
                                }}
                              />
                            )}

                            {cmd.nestedInputType == "select" && (
                              <Select
                                placeholder="Value"
                                value={obj[key].value}
                                keywords={cmd.nestedInputKeywords || []}
                                onAll={(value) => {
                                  cmd.nestedCallback({
                                    editor,
                                    targetAttribute: key,
                                    value: value,
                                  });
                                }}
                              />
                            )}

                            <SmallButton
                              className="bg-brand-primary"
                              onClick={(ev) => {
                                removeAttribute(key);
                              }}
                            >
                              {Icons.trash("white")}
                            </SmallButton>
                          </section>
                        </section>
                      );
                    })}
                    {/* <div className="w-full p-2 bg-surface-tertiary rounded-lg min-h-[40px]"></div> */}
                  </section>
                )}
              </AccordionItem>
            );
          }
        })}
      </Accordion>
    </section>
  );
};
