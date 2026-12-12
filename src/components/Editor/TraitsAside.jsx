import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import {
  editorComponentProps,
  inf_build_url,
  inf_tokens_ignore,
} from "@/constants/shared";
import {
  asideControllersNotifiresState,
  currentElState,
} from "@/helpers/atoms";
import { addClickClass, parse, stringify } from "@/helpers/cocktail";
import {
  getMediaBreakpoint,
  getProjectData,
  getProjectSettings,
  initToolbar,
  isValidAttribute,
  preventSelectNavigation,
  triggerSymbolEvent,
} from "@/helpers/functions";
import { componentType, traitsType } from "@/helpers/jsDocs";
import { useCmdsContext } from "@/hooks/useCmdsContext";
import { Icons } from "@/components/Icons/Icons";
import { Accordion } from "@/components/Protos/Accordion";
import { AccordionItem } from "@/components/Protos/AccordionItem";
import { Button } from "@/components/Protos/Button";
import { ChooseFile } from "@/components/Protos/ChooseFile";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { Hint } from "@/components/Protos/Hint";
import { SwitchButton } from "@/components/Protos/SwitchButton";
import { Input } from "@/components/Editor/Protos/Input";
import { MiniTitle } from "@/components/Editor/Protos/MiniTitle";
import { Select } from "@/components/Editor/Protos/Select";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useEditorMaybe } from "@grapesjs/react";
import { isBoolean, isFunction, isString, throttle } from "lodash";
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "react-toastify";
import { atom, useRecoilState, useRecoilValue } from "recoil";
import { ShowIf } from "../ShowIf";
import { VList } from "virtua";
import { useBusyCallback } from "@/hooks/useBusyCallback";
import { decode, encode } from "he";
import { escapeHtmlAttribute } from "@/helpers/bridge";
import { useLiveQuery } from "dexie-react-hooks";

const triggerLayersUpdate = throttle(
  (editor) => {
    editor?.trigger?.(InfinitelyEvents.layers.update);
  },
  250,
  { leading: false, trailing: true },
);

const traitsStateAtom = atom({
  key: "traitsStateAtom",
  default: traitsType,
});

const attributesStateAtop = atom({
  key: "attributesStateAtop",
  default: {},
});

// Stable MCP ids come from trait/attribute names and CSS metadata, never from
// visible labels, React useId(), or array indexes.
const mcpStableKey = (value) =>
  String(value ?? "")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80) || "current";
const mcpTraitId = (trait) => `traits.item.${mcpStableKey(trait?.name)}`;
const mcpOptionIdFor = (base, item) => {
  const raw = typeof item === "string" ? item : item?.value ?? item?.title;
  return `${base}.option.${mcpStableKey(raw)}`;
};

const TraitItem = memo(
  ({ trait, traits, mediaBreakpoint, onTraitChange, onAutoSave }) => {
    const editor = useEditorMaybe();
    const traitType = String(trait?.type || "").toLowerCase();
    const [, setTraits] = useRecoilState(traitsStateAtom);
    const [, setAttributes] = useRecoilState(attributesStateAtop);

    const mainCallbackProps = useMemo(() => {
      return {
        editor,
        trait,
        traits,
        mediaBreakpoint,
        model: editor?.getSelected?.(),
        oldValue: trait.value,
      };
    }, [editor, trait, traits, mediaBreakpoint]);

    const traitId = mcpTraitId(trait);

    const updateTraitValue = ({ name = "", key = "", value = "" }) => {
      const sle = editor?.getSelected?.();
      if (!sle) return;

      const currentTrait = sle.getTrait(name);
      if (!currentTrait) return;

      const isSwitch = trait.type === "switch";
      isSwitch && !trait.attributeOnSwitchFalseValue && (trait.attributeOnSwitchFalseValue = 'false')
      isSwitch && !trait.attributeOnSwitchTrueValue && (trait.attributeOnSwitchTrueValue = 'true')


      const switchValue =
        isSwitch && value
          ? trait?.attributeOnSwitchTrueValue
          : isSwitch && !value
            ? trait?.attributeOnSwitchFalseValue
            : null;

      const finalValue = isSwitch
        ? switchValue || value
        : isString(value)
          ? value
          : JSON.stringify(value);

      // 1. Update GrapesJS trait model immediately (prevent immediate storage trigger)
      if (key === "value") {
        console.log('value trait' , value , JSON.stringify(value));
        
        currentTrait.set("value", JSON.stringify(value), { avoidStore: true });
      }

      // 2. Explicitly sync to component attribute if role is 'attribute'
      const role = currentTrait.get("role");
      if (role === "attribute" && key === "value") {
        sle.addAttributes({ [name]: finalValue }, { avoidStore: true });

        // Sync to Recoil state for the Attributes panel (fast shallow copy)
        setAttributes((old) => ({ ...old, [name]: finalValue }));
      }

      // 3. Update Recoil traits state for UI (fast map instead of cloneDeep)
      setTraits((old) =>
        old.map((tr) => (tr.name === name ? { ...tr, [key]: value } : tr)),
      );

      onTraitChange?.(name, key, value);
      triggerLayersUpdate(editor);

      // 4. Schedule autosave explicitly on user input (debounced)
      onAutoSave?.();
    };

    return (
      <li
        inf-tokens-container="true"
        style={{
          marginLeft:
            trait.isChild && trait?.nestedKeys?.length
              ? `${trait.nestedKeys.length * 0.5}rem`
              : undefined,
        }}
        className={`relative animate-go-to flex mt-2 ${
          !["switch"].includes(traitType) ? "flex-col" : ""
        } justify-between items-center gap-2 bg-surface-main p-2 rounded-lg`}
      >
        {trait.hint ? (
          <Hint>
            {isFunction(trait.hint)
              ? trait.hint({ ...mainCallbackProps })
              : trait.hint}
          </Hint>
        ) : null}

        {trait.label && (
          <FitTitle className="custom-font-size self-stretch flex justify-center items-center">
            {trait.label}
          </FitTitle>
        )}

        {(traitType === "text" || traitType === "number") && (
          <Input
            data-mcp-control={`${traitId}.input`}
            type={trait.type || "text"}
            value={trait.value }
            placeholder={`${trait.placeholder || trait.label}  ${trait.default ? `| Default: ${trait.default}`: ""}`}
            className="py-2 w-full bg-surface-tertiary"
            onBlur={(ev) => {
              trait?.onBlur?.({
                ...mainCallbackProps,
                newValue: ev.target.value,
              });
            }}
            onInput={(ev) => {
              updateTraitValue({
                name: trait.name,
                key: "value",
                value: ev.target.value,
              });

              trait.callback &&
                trait.callback({
                  ...mainCallbackProps,
                  mediaBreakpoint,
                  newValue: ev.target.value,
                });

              trait.command && editor.runCommand(trait.command);
            }}
          />
        )}

        {traitType === "select" && (
          <Select
            data-mcp-control={`${traitId}.select`}
            mcpOptionId={(item) => mcpOptionIdFor(traitId, item)}
            placeholder={trait.placeholder || trait.label}
            keywords={trait.keywords}
            onBlur={(ev) => {
              trait?.onBlur?.({
                ...mainCallbackProps,
                newValue: ev.target.value,
              });
            }}
            value={trait.value || trait.default || ""}
            onAll={(value) => {
              updateTraitValue({
                name: trait.name,
                key: "value",
                value,
              });

              trait.callback &&
                trait.callback({
                  ...mainCallbackProps,
                  newValue: value,
                });

              trait.command && editor.runCommand(trait.command);
            }}
          />
        )}

        {traitType === "textarea" && (
          <Select
            data-mcp-control={`${traitId}.code`}
            mcpOptionId={(item) => mcpOptionIdFor(traitId, item)}
            placeholder={trait.placeholder || trait.label}
            value={trait.value || trait.default || ""}
            allowCmdsContext={trait?.allowCmdsContext}
            allowRestAPIModelsContext={trait?.allowCmdsContext}
            isCode
            codeProps={{
              language: trait.textareaLanguage || "text",
              value: trait.allowToSetTraitValueToEditor ? trait.value : "",
              ...(trait?.codeEditorProps || {}),
              onMount: (ed, mon) => {
                trait?.onMountHandler?.(ed, mon);

                ed?.onDidBlurEditorWidget?.(() => {
                  trait?.onBlur?.({
                    ...mainCallbackProps,
                    newValue: ed.getValue(),
                  });
                });
              },
              onChange: (value) => {
                updateTraitValue({
                  name: trait.name,
                  key: "value",
                  value,
                });

                trait?.onChangeHandler?.(value);

                trait.callback &&
                  trait.callback({
                    ...mainCallbackProps,
                    newValue: value,
                  });

                trait.command && editor.runCommand(trait.command);
              },
            }}
          />
        )}

        {traitType === "add-props" && (
          <section className="flex justify-between w-full items-center flex-wrap gap-2">
            <section className="flex justify-between gap-2 w-full">
              <Select
                data-mcp-control={`${traitId}.state`}
                mcpOptionId={(item) => mcpOptionIdFor(traitId, item)}
                placeholder={trait.placeholder || trait.label}
                className="w-full bg-surface-tertiary"
                value={trait.stateProp}
                keywords={trait.keywords || []}
                onInput={(value) => {
                  updateTraitValue({
                    name: trait.name,
                    key: "stateProp",
                    value,
                  });
                }}
                onBlur={(ev) => {
                  trait?.onBlur?.({
                    ...mainCallbackProps,
                    newValue: ev.target.value,
                  });
                }}
                onEnterPress={(value) => {
                  const newVal = stringify({
                    ...parse(trait.value || {}),
                    [value]: "",
                  });

                  updateTraitValue({
                    name: trait.name,
                    key: "value",
                    value: newVal,
                  });

                  trait.callback &&
                    trait.callback({
                      ...mainCallbackProps,
                      newValue: newVal,
                    });

                  trait.command && editor.runCommand(trait.command);
                }}
                onItemClicked={(value) => {
                  const newVal = stringify({
                    ...parse(trait.value || {}),
                    [value]: "",
                  });

                  updateTraitValue({
                    name: trait.name,
                    key: "value",
                    value: newVal,
                  });

                  trait.callback &&
                    trait.callback({
                      ...mainCallbackProps,
                      newValue: newVal,
                    });

                  trait.command && editor.runCommand(trait.command);
                }}
              />

              <SmallButton
                data-mcp-control={`${traitId}.addProp`}
                onClick={() => {
                  const newVal = stringify({
                    ...parse(trait.value || {}),
                    [trait.stateProp]: "",
                  });

                  updateTraitValue({
                    name: trait.name,
                    key: "value",
                    value: newVal,
                  });

                  trait.callback &&
                    trait.callback({
                      ...mainCallbackProps,
                      newValue: newVal,
                    });

                  trait.command && editor.runCommand(trait.command);
                }}
              >
                {Icons.plus("white")}
              </SmallButton>
            </section>

            {Boolean(
              Object.entries(parse(trait.value || trait.default) || {}).length,
            ) && (
              <section className="flex flex-col gap-2 w-full">
                {Object.entries(parse(trait.value || trait.default) || {}).map(
                  ([key, value], i) => (
                    <section key={i} className="flex flex-col gap-2">
                      <FitTitle>{key}</FitTitle>

                      <section className="flex gap-2">
                        {(trait.addPropsInputType === "text" ||
                          !trait.addPropsInputType) && (
                          <Input
                            data-mcp-control={`${traitId}.entry.${mcpStableKey(key)}.input`}
                            placeholder={key}
                            className="w-full bg-surface-tertiary"
                            value={value || ""}
                            onInput={(ev) => {
                              const newVal = stringify({
                                ...parse(trait.value || {}),
                                [key]: ev.target.value,
                              });

                              updateTraitValue({
                                name: trait.name,
                                key: "value",
                                value: newVal,
                              });

                              trait.callback &&
                                trait.callback({
                                  ...mainCallbackProps,
                                  newValue: newVal,
                                });

                              trait.command && editor.runCommand(trait.command);
                            }}
                          />
                        )}

                        {trait.addPropsInputType === "code" && (
                          <Select
                            data-mcp-control={`${traitId}.entry.${mcpStableKey(key)}.code`}
                            placeholder={key}
                            value={value || ""}
                            isCode
                            allowCmdsContext
                            allowRestAPIModelsContext
                            codeProps={{
                              language: trait.addPropsCodeLanguage || "text",
                              value: value || "",
                              onChange: (value) => {
                                const newVal = stringify({
                                  ...parse(trait.value || {}),
                                  [key]: value,
                                });

                                updateTraitValue({
                                  name: trait.name,
                                  key: "value",
                                  value: newVal,
                                });

                                trait.callback &&
                                  trait.callback({
                                    ...mainCallbackProps,
                                    newValue: newVal,
                                  });

                                trait.command &&
                                  editor.runCommand(trait.command);
                              },
                            }}
                          />
                        )}

                        <SmallButton
                          data-mcp-control={`${traitId}.entry.${mcpStableKey(key)}.delete`}
                          onClick={() => {
                            isFunction(trait.deleteCallback) &&
                              trait.deleteCallback({
                                ...mainCallbackProps,
                                newValue: key,
                              });
                          }}
                          className="[&_path]:stroke-white bg-surface-tertiary hover:bg-[crimson!important]"
                        >
                          {Icons.trash()}
                        </SmallButton>
                      </section>
                    </section>
                  ),
                )}
              </section>
            )}
          </section>
        )}

        {traitType === "switch" && (
          <SwitchButton
            data-mcp-control={`${traitId}.switch`}
            defaultValue={
              isBoolean(trait.value || trait.default)
                ? trait.value || trait.default
                : Boolean(parse(trait.value || trait.default))
            }
            onSwitch={(value) => {
              updateTraitValue({
                name: trait.name,
                key: "value",
                value,
              });

              trait.callback &&
                trait.callback({
                  ...mainCallbackProps,
                  newValue: value,
                });

              trait.onSwitch && trait.onSwitch(value);
              trait.command && editor.runCommand(trait.command);
            }}
          >
            {trait.label}
          </SwitchButton>
        )}

        {traitType === "button" && (
          <Button
            className="flex justify-center items-center py-2 w-full"
            {...(trait.buttonEvents?.({ editor, trait }) || {})}
          >
            {trait.label}
          </Button>
        )}

        {traitType === "media" && (
          <ChooseFile
            value={trait.value}
            ext={trait.ext}
            placeholder={trait.placeholder || trait.label}
            mediaType={trait.mediaType}
            callback={(asset, url) => {
              updateTraitValue({
                name: trait.name,
                key: "value",
                value: url,
              });

              trait.callback?.({
                ...mainCallbackProps,
                newValue: url,
                asset,
              });

              trait?.command && editor.runCommand(trait.command);
            }}
          />
        )}

        {traitType === "custom" && trait.component ? (
          <trait.component {...mainCallbackProps} />
        ) : null}
      </li>
    );
  },
);

export const TraitsAside = memo(() => {
  const editor = useEditorMaybe();

  const [newAttributeName, setNewAttributeName] = useState("");
  const [traits, setTraits] = useRecoilState(traitsStateAtom);
  const [mediaBreakpoint, setMediaBreakpoint] = useState();
  const [attributes, setAttributes] = useRecoilState(attributesStateAtop);
  const [cmpTextContent, setCmpTextContent] = useState("");
  const [selectedCmp, setSelectedCmp] = useState(componentType);
  const [selectedProps, setSelectedProps] = useState(
    /** @type {Partial<import("grapesjs").ComponentProperties>} */ (null),
  );
  const [fileName, setFileName] = useState("");
  const [codeEditorValue, setCodeEditorValue] = useState("");

  const selectedEl = useRecoilValue(currentElState);

  const [cmdsContext, setCmdsContext] = useCmdsContext();
  const [projectData, setProjectData] = useState(null);

  const [notify, setNotify] = useRecoilState(asideControllersNotifiresState);

  const [, startTraitsTransition] = useTransition();

  const [isUpdateTraits, setIsUpdateTraits] = useState("");
  const [isUpdateAttributes, setIsUpdateAttributes] = useState(false);

  const [codeSettings, setCodeSettings] = useState({
    defaultLanguage: "html",
    enableTemplateEngine: false,
    htmlValueState: "",
    templateEngineValueState: "",
  });

  const mainRef = useRef(/** @type {HTMLElement} */ (null));
  const saveTimeout = useRef(null);

  useLiveQuery(() => {
    (async () => {
      const projectData = await getProjectData();
      setProjectData(projectData);
    })();
  });

  const visibleTraits = useMemo(() => {
    if (!selectedCmp) return [];

    const componentAttributes = selectedCmp.getAttributes();

    return traits
      .map((sourceTrait) => {
        const trait = { ...sourceTrait };

        if (trait.mustValue) {
          trait.value = trait.mustValue;
        } else if (isFunction(trait.value)) {
          trait.value = trait.value({ attributes: componentAttributes });
        }

        trait.keywords = isFunction(trait.keywords)
          ? trait.keywords({ projectData })
          : trait.keywords || [];

        return trait;
      })
      .filter((trait) => {
        if (!isFunction(trait.showCallback)) return true;

        const result = trait.showCallback(trait);
        return isBoolean(result) ? result : Boolean(parse(result));
      });
  }, [traits, selectedCmp, projectData]);

  const handleTraitChange = React.useCallback((name, key, value) => {
    setTraits((previous) => {
      const current = previous.find((trait) => trait.name === name);

      if (!current || Object.is(current[key], value)) {
        return previous;
      }

      return previous.map((trait) =>
        trait.name === name ? { ...trait, [key]: value } : trait,
      );
    });
  }, []);

  const getFilterdAttributes = () => {
    const sle = editor.getSelected();
    if (!sle) return {};

    const traits = sle.getTraits();

    const attributesTraits = traits
      .map((trait) => trait.attributes)
      .filter((trait) => trait?.role === "attribute");

    const elementAttributes = { ...(sle.getAttributes() || {}) };

    attributesTraits.forEach((trait) => {
      delete elementAttributes[trait.name];
    });

    Object.keys(elementAttributes).forEach((key) => {
      if (
        key.startsWith("_") ||
        key.startsWith("inf") ||
        key.startsWith("v-")
      ) {
        delete elementAttributes[key];
      }
    });

    delete elementAttributes.class;

    return elementAttributes;
  };

  const getAndSetTraits = () => {
    const sle = editor.getSelected();
    if (!sle) return;

    const traits = sle
      .getTraits()
      .filter((tr) => tr.attributes?.role || tr.get("role"))
      .map((tr) => {
        const attrs = tr.attributes || {};
        const name = attrs.name;

        let val = tr.get("value");

        if (
          (val === undefined || val === null || val === "") &&
          !tr.get("changeProp") &&
          name
        ) {
          const compAttrs = sle.getAttributes() || {};
          if (
            compAttrs[name] !== undefined &&
            compAttrs[name] !== null &&
            compAttrs[name] !== ""
          ) {
            val = compAttrs[name];
          }
        }

        if (
          (val === undefined || val === null || val === "") &&
          tr.get("changeProp") &&
          name
        ) {
          const propVal = sle.get(name);
          if (propVal !== undefined && propVal !== null && propVal !== "") {
            val = propVal;
          }
        }

        if (val === undefined || val === null) {
          val = attrs.default;
        }

        return {
          ...attrs,
          value: val,
        };
      });

    const elementAttributes = { ...(sle.getAttributes() || {}) };

    traits.forEach((trait) => {
      delete elementAttributes[trait.name];
    });

    Object.keys(elementAttributes).forEach((key) => {
      if (
        key.startsWith("_") ||
        key.startsWith("inf") ||
        key.startsWith("v-")
      ) {
        delete elementAttributes[key];
      }
    });

    delete elementAttributes.class;

    setTraits(traits);

    const hasCustomAttrs = Object.keys(elementAttributes).length > 0;
    setNotify((old) => ({ ...old, elementAttributes: hasCustomAttrs }));
  };

  const [saveCode, { isLoading: isSavingCode }] = useBusyCallback(
    function (value) {
      const sle = editor.getSelected();
      if (!sle) return;

      if (!sle.props().editable) return;

      if (
        !codeSettings.enableTemplateEngine &&
        codeSettings.defaultLanguage === "html"
      ) {
        sle.set({ content: "" });
        sle.components(`${value}`);

        setCodeSettings((previous) => ({
          ...previous,
          htmlValueState: value,
        }));
      } else if (
        codeSettings.enableTemplateEngine &&
        codeSettings.defaultLanguage === "javascript"
      ) {
        if (value.trim().startsWith("`") && value.trim().endsWith("`")) {
          const newValue = (value.trim().slice(1, -1));

          sle.set({ content: "" });
          sle.components(newValue);

          setCodeSettings((previous) => ({
            ...previous,
            templateEngineValueState: newValue,
          }));
        }
      }

      editor.refresh();
      editor.Canvas?.refresh?.();
      editor.Canvas?.refreshSpots?.();
    },
  );

  const handleSetCodeEditorValue = useCallback(
    (selectedEl = /** @type {import('grapesjs').Component} */ (null)) => {
      const contentLangType =
        selectedEl.getAttributes()["content-lang"] || "html";

      const innerHtml = selectedEl.props().editable
        ? selectedEl.getInnerHTML()
        : "";

      const editorValue =
        contentLangType === "javascript" ? `\`${innerHtml}\`` : innerHtml;

      setCodeEditorValue(editorValue);

      return { editorValue, contentLangType, innerHtml };
    },
    [setCodeEditorValue],
  );

  // handle traits
  useEffect(() => {
    if (!editor || !editor?.getSelected?.()) {
      setSelectedCmp(null);
      setTraits([]);
      setAttributes({});
      return;
    }

    const handler = () => {
      const selectedEl = editor.getSelected();

      if (!selectedEl) {
        setSelectedCmp(null);
        setTraits([]);
        setAttributes({});
        return;
      }

      const buildFileName = selectedEl.getAttributes()[inf_build_url];
      const { editorValue, contentLangType, innerHtml } =
        handleSetCodeEditorValue(selectedEl);

      startTraitsTransition(() => {
        setCmpTextContent(selectedEl.getInnerHTML());
        setFileName(buildFileName);
        setSelectedCmp(selectedEl);

        setCodeSettings((old) => ({
          ...old,
          defaultLanguage: contentLangType,
          htmlValueState: contentLangType === "html" ? innerHtml : "",
          templateEngineValueState:
            contentLangType === "javascript" ? innerHtml : "",
          enableTemplateEngine: contentLangType === "javascript",
        }));

        getAndSetTraits();
        setAttributes(getFilterdAttributes());
        setCmdsContext();
        setIsUpdateTraits(selectedEl.getId());
      });
    };

    handler();

    return () => {};
  }, [selectedEl, editor]);

  // set selected props
  useEffect(() => {
    if (!(selectedCmp && editor)) return;
    
    const handler = () => {
      const currentProps = selectedCmp?.props?.();
      if (!currentProps) {
        toast.error(<ToastMsgInfo msg={`No props found!`} />);
        return;
      }

      const props = Object.fromEntries(
        Object.entries(currentProps)
          .filter(([key, value]) => {
            return editorComponentProps.includes(key);
          })
          .map(([key, value]) => {
            return [key, value];
          }),
      );

      setSelectedProps(props);
    };

    handler();

    editor.on(InfinitelyEvents.traits.update_props, handler);

    return () => {
      editor.off(InfinitelyEvents.traits.update_props, handler);
    };
  }, [selectedCmp , editor]);

  useEffect(() => {
    if (!(selectedCmp && selectedProps)) return;

    if (selectedProps?.editable) {
      handleSetCodeEditorValue(selectedCmp);
    } else {
      setCodeEditorValue("");
    }
  }, [selectedProps, selectedCmp]);

  // handle media breakpoint
  useEffect(() => {
    if (!editor) return;

    const getAndSetMediaBreakpoint = () => {
      setMediaBreakpoint(getMediaBreakpoint(editor));
    };

    getAndSetMediaBreakpoint();

    editor.on("change:device", getAndSetMediaBreakpoint);

    return () => {
      editor.off("change:device", getAndSetMediaBreakpoint);
    };
  }, [editor]);

  // handle traits start and end
  useEffect(() => {
    if (!editor) return;

    editor.trigger(InfinitelyEvents.traits.start);

    return () => {
      editor.trigger(InfinitelyEvents.traits.end);
    };
  }, [editor]);

  // handle auto save
  useEffect(() => {
    return () => {
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
        saveTimeout.current = null;
      }
    };
  }, []);

  const scheduleAutoSave = () => {
    const { projectSettings } = getProjectSettings();
    if (projectSettings.enable_auto_save) {
      saveTimeout.current && clearTimeout(saveTimeout.current);
      editor.trigger(InfinitelyEvents.storage.clearSaveTimeout);
      saveTimeout.current = setTimeout(() => {
        if (!editor.infLoading && !editor.infStore) {
          editor.store();
        }
      }, 1000);
    }
  };

  const addAttribute = ({ key, value }) => {
    const sle = editor.getSelected();
    if (!sle) return;

    const type = sle.get("type").toLowerCase();
    const isExisting = key in attributes;

    if (!isExisting && !isValidAttribute(key, value || "")) {
      toast.error(<ToastMsgInfo msg="Attribute has invalid character" />);
      return;
    }

    setAttributes((old) => ({ ...old, [key]: value }));
    sle.addAttributes({ [key]: value }, { avoidStore: true });

    if (type === "video" || type === "iframe" || type === "source") {
      const newSle = sle.replaceWith(sle.clone())[0];
      preventSelectNavigation(editor, newSle);
    }

    scheduleAutoSave();
  };

  const removeAttribute = (key) => {
    const sle = editor.getSelected();
    if (!sle) return;

    setAttributes((old) => {
      const { [key]: _, ...rest } = old;
      return rest;
    });

    sle.removeAttributes([key], { avoidStore: true });
    scheduleAutoSave();
  };

  return (
    <section
      ref={mainRef}
      data-mcp-scope="traits"
      className="flex flex-col gap-2 min-h-full animate-go-to auto-animate"
      inf-tokens-container="true"
    >
      <Accordion>
        <AccordionItem
          title="Type Content"
          mcpControlId="traits.category.typeContent"
        >
          <section className="flex flex-col gap-2 p-1 bg-surface-secondary rounded-lg">
            <section className="flex items-center gap-2 justify-between">
              <FitTitle className="custom-font-size">Type Content</FitTitle>

              <nav className="flex items-center gap-3 p-1 px-2 bg-surface-tertiary w-fit rounded-lg self-end text-text-primary">
                <button
                  data-mcp-control="traits.typeContent.html"
                  className={`w-[22.5px] h-[22.5px] cursor-pointer flex items-center justify-center rounded-md transition-colors ${
                    codeSettings.defaultLanguage === "html" &&
                    "bg-brand-primary"
                  }`}
                  onClick={(ev) => {
                    addClickClass(ev.currentTarget, "click");

                    const sle = editor?.getSelected?.();
                    if (!sle) return;

                    sle.addAttributes(
                      { "content-lang": "html" },
                      {
                        noEvent: true,
                        avoidTransformers: true,
                        skipWatcherUpdates: true,
                        silent: true,
                      },
                    );

                    setCodeSettings((previous) => ({
                      ...previous,
                      defaultLanguage: "html",
                      enableTemplateEngine: false,
                    }));

                    setCodeEditorValue(
                      codeSettings.htmlValueState ||
                        codeSettings.templateEngineValueState ||
                        "",
                    );
                  }}
                >
                  {Icons.html({ width: 16, height: 16 })}
                </button>

                <button
                  data-mcp-control="traits.typeContent.javascript"
                  className={`w-[22.5px] h-[22.5px] cursor-pointer flex items-center justify-center rounded-md transition-colors ${
                    codeSettings.defaultLanguage === "javascript" &&
                    "bg-brand-primary"
                  }`}
                  onClick={(ev) => {
                    addClickClass(ev.currentTarget, "click");

                    const sle = editor?.getSelected?.();
                    if (!sle) return;

                    sle.addAttributes(
                      { "content-lang": "javascript" },
                      {
                        noEvent: true,
                        avoidTransformers: true,
                        skipWatcherUpdates: true,
                        silent: true,
                      },
                    );

                    setCodeSettings((previous) => ({
                      ...previous,
                      defaultLanguage: "javascript",
                      enableTemplateEngine: true,
                    }));

                    setCodeEditorValue(
                      `\`${codeSettings.templateEngineValueState || codeSettings.htmlValueState || ""}\``,
                    );
                  }}
                >
                  {"${}"}
                </button>
              </nav>
            </section>

            <Select
              data-mcp-control="traits.typeContent.code"
              isCode
              className="px-[unset] py-[unset]"
              inputClassName="bg-surface-tertiary"
              containerClassName="bg-surface-tertiary"
              placeholder="Type Content"
              allowCmdsContext
              allowRestAPIModelsContext
              isCodeEditorDisabled={isSavingCode}
              value={codeEditorValue}
              codeProps={{
                "data-mcp-editor": "traits.typeContent",
                language: codeSettings.defaultLanguage,
                value: decode(codeEditorValue),
                onChange: (value) => {
                  setCodeEditorValue(value);
                },
              }}
              codeEditorActionBtns={[
                {
                  icon: () => (
                    <>{Icons.save("white", undefined, "white", 16, 16)}</>
                  ),
                  buttonProps: {
                    onClick: () => {
                      saveCode(codeEditorValue);
                    },
                  },
                },
              ]}
            />
          </section>
        </AccordionItem>

        <ShowIf
          condition={selectedCmp && Object.keys(selectedProps || {}).length}
        >
          {() => (
            <AccordionItem
              title="Props (Advanced)"
              mcpControlId="traits.category.props"
            >
              <ul className="flex flex-col gap-2 p-1 bg-surface-secondary rounded-lg">
                {Object.entries(selectedProps || {}).map(([prop, val], i) => (
                  <li
                    key={i}
                    className="p-1 bg-surface-tertiary rounded-lg flex items-center justify-between gap-2"
                  >
                    <FitTitle className="custom-font-size">{prop}</FitTitle>

                    <SwitchButton
                      data-mcp-control={`traits.prop.${mcpStableKey(prop)}`}
                      defaultValue={val}
                      onSwitch={(value) => {
                        const selectedCmp = editor.getSelected();
                        if (!selectedCmp) return;

                        if (window.propsTimeout) {
                          // alert("Please wait...");
                          toast.warn(<ToastMsgInfo msg={`Please wait...`} />);
                          clearTimeout(window.propsTimeout);
                          return;
                        }

                        selectedCmp.set(prop, value, {
                          // avoidTransformers: true,
                          // skipWatcherUpdates: true,
                          // inline: true,
                          // fromDataSource: false,
                          // noEvent: true,
                          // silent: true,
                        });

                        setSelectedProps((previous) => {
                          return {
                            ...previous,
                            [prop]: value,
                          };
                        });

                        window.propsTimeout = setTimeout(() => {
                          initToolbar(editor, selectedCmp);
                          editor.trigger(InfinitelyEvents.layers.update);
                          editor.trigger(
                            InfinitelyEvents.component.update_content,
                          );
                          triggerSymbolEvent(editor, selectedCmp);
                          clearTimeout(window.propsTimeout);
                          window.propsTimeout = null;
                        }, 100);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </AccordionItem>
          )}
        </ShowIf>

        <ShowIf
          condition={Boolean(
            projectData != null &&
            Object.values(projectData || {}).length &&
            visibleTraits.length,
          )}
        >
          <AccordionItem
            title="Traits"
            notify={notify.traits}
            mcpControlId="traits.category.traits"
          >
            <section
              className="p-1 flex flex-col gap-2 bg-surface-secondary rounded-lg"
              inf-tokens-container="true"
            >
              <MiniTitle className="py-3 w-full">Traits</MiniTitle>

              {Object.values(projectData || {}).length > 0 &&
              visibleTraits.length > 0 ? (
                <VList
                  inf-tokens-container="true"
                  style={{
                    height:
                      visibleTraits.length > 3
                        ? "calc(100vh - 400px)"
                        : `${visibleTraits
                            .map((tr) => (tr.type !== "switch" ? 95 : 50))
                            .reduce((a, b) => a + b, 0)}px`,
                  }}
                  overscan={6}
                  className="hideScrollBar flex !flex-col !gap-2"
                >
                  {visibleTraits.map((trait, i) => (
                    <TraitItem
                      key={trait.name || i}
                      trait={trait}
                      traits={traits}
                      mediaBreakpoint={mediaBreakpoint}
                      onTraitChange={handleTraitChange}
                      onAutoSave={scheduleAutoSave}
                    />
                  ))}
                </VList>
              ) : null}
            </section>
          </AccordionItem>
        </ShowIf>

        <AccordionItem
          title="Attributes"
          notify={notify.elementAttributes}
          mcpControlId="traits.category.attributes"
        >
          <section className="p-1 flex flex-col gap-2 bg-surface-secondary rounded-lg">
            <MiniTitle className="py-3 w-full">Attributes</MiniTitle>

            {!!Object.keys(attributes).length &&
              Object.keys(attributes).map((key, i) => (
                <li key={i} className="flex flex-col gap-2">
                  <FitTitle>{key}</FitTitle>

                  <section className="flex gap-2 h-fit">
                    <Input
                      data-mcp-control={`traits.attribute.${mcpStableKey(key)}.input`}
                      placeholder={key}
                      className="bg-surface-tertiary w-full"
                      value={attributes[key]}
                      onInput={(ev) => {
                        addAttribute({ key, value: ev.target.value });
                      }}
                    />

                    <Button
                      data-mcp-control={`traits.attribute.${mcpStableKey(key)}.delete`}
                      className="h-[38px] shrink-0 flex-grow"
                      onClick={() => removeAttribute(key)}
                    >
                      {Icons.trash("white")}
                    </Button>
                  </section>
                </li>
              ))}

            <section className="flex flex-col gap-2 items-center">
              <Input
                data-mcp-control="traits.attribute.new"
                {...{ [inf_tokens_ignore]: "true" }}
                value={newAttributeName}
                className="w-full text-center bg-surface-tertiary"
                placeholder="Add Attribute"
                onInput={(ev) => setNewAttributeName(ev.target.value)}
              />

              <Button
                data-mcp-control="traits.attribute.add"
                onClick={() => {
                  addAttribute({ key: `${newAttributeName}`, value: "" });
                  setNewAttributeName("");
                }}
              >
                {Icons.plus("white")}
                Add
              </Button>
            </section>
          </section>
        </AccordionItem>
      </Accordion>
    </section>
  );
});
