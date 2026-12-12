import { popoverRefState, popoverState } from "@/helpers/atoms";
import {
  advancedSearchSuggestions,
  detectDir,
  replaceLastWord,
} from "@/helpers/functions";
import { Icons } from "@/components/Icons/Icons";
import { Loader } from "@/components/Loader";
import { P } from "@/components/Protos/P";
import { Popover } from "@/components/Editor/Popover";
import { CodeEditor } from "@/components/Editor/Protos/CodeEditor";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { Menu } from "@/components/Editor/Protos/Menu";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useId,
} from "react";
import { useRecoilValue, useSetRecoilState } from "recoil";

// true while ANY TokenPicker (WP, CSS, etc.) is open
const isTokenPickerActive = () => (window.__infActiveTokenPickers || 0) > 0;

// a completed {{...}} token = real content, not search text
const HAS_COMPLETED_TOKEN = /\{\{[^{}]+\}\}/;

const mcpPropsFrom = (props) =>
  Object.fromEntries(
    Object.entries(props).filter(([key]) => key.startsWith("data-mcp-")),
  );

let undoFocusGuardInstalled = false;
const installUndoFocusGuard = () => {
  if (undoFocusGuardInstalled || typeof document === "undefined") return;
  undoFocusGuardInstalled = true;

  const isEditable = (el) =>
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLElement && el.isContentEditable);

  document.addEventListener(
    "keydown",
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key?.toLowerCase();
      if (key !== "z" && key !== "y") return;
      if (isEditable(document.activeElement)) return;
      e.preventDefault();
    },
    true,
  );
};

/**
 * @typedef {Object} CodeEditorActionBtn
 * @property {() => React.ReactNode} icon
 * @property {React.ButtonHTMLAttributes<HTMLButtonElement>} buttonProps
 */

export const Select = ({
  label,
  keywords = [],
  className = "",
  inputClassName = "",
  containerClassName = "",
  zIndex = 10,
  setKeyword = (_, _2) => {},
  onItemClicked = (_) => {},
  onInput = (_) => {},
  onEnterPress = (_, _2) => {},
  onBlur = (_) => {},
  onAll = (value) => {},
  onMenuOpen = (_) => {},
  onMenuClose = (_) => {},
  onKeywordsSeted = (_) => {},
  placeholder = "",
  wrap = false,
  respectParenthesis = false,
  icon,
  isRelative = true,
  preventInput = false,
  isTextarea = false,
  isCode = false,
  allowCmdsContext = false,
  allowRestAPIModelsContext = false,
  isTemplateEngine = false,
  language = "",
  codeProps = {},
  value = "",
  replaceLastWorld = false,
  setValue = (value = "") => {},
  onValue = (value = "") => {},
  singlevalueInInput = true,
  useLoader = false,
  centerInputText = false,
  ignoreCurlyBrackets = false,
  onScrollEnd = () => {},
  splitHyphen = false,
  isFetchingNext = false,
  mcpOptionId,
  closeAfterPressEnter = true,
  supportTokens = false,
  codeEditorActionBtns = /** @type {{icon : JSX.Element , buttonProps :CodeEditorActionBtn[]}} */ ([]),
  isCodeEditorDisabled = false,
  ...props
}) => {
  const mcpProps = mcpPropsFrom(props);
  const mcpIdBase = useId().replace(/[^A-Za-z0-9_-]/g, "") || "select";
  const comboboxId = props.id || `${mcpIdBase}-combobox`;
  const listboxId = `${mcpIdBase}-listbox`;
  const mcpControlId = mcpProps["data-mcp-control"] ?? `combobox:${mcpIdBase}`;

  const getLabel = (item) => {
    if (typeof item === "string") return item;
    return item?.title || (typeof item?.value === "string" ? item.value : "");
  };

  const getValue = (item) => {
    if (typeof item === "string") return item;
    if (item?.value !== undefined) return item.value;
    return item;
  };

  const displayValue = useMemo(() => {
    if (value === "" || value === null || value === undefined) return "";
    const labelOf = (v) => {
      const matchedItem = keywords.find((k) => getValue(k) == v);
      return matchedItem ? getLabel(matchedItem) : v;
    };
    if (Array.isArray(value)) return value.map(labelOf).join(", ");
    return labelOf(value);
  }, [value, keywords]);

  const [showMenu, setMenu] = useState(false);
  const [newKeywords, setNewKeywords] = useState(
    Array.from(keywords).filter(Boolean),
  );
  const [currentChoose, setCurrentChoose] = useState(0);

  const [draft, setDraft] = useState(null);
  const draftRef = useRef(null);
  const setDraftValue = (text) => {
    draftRef.current = text;
    setDraft(text);
  };

  const setPopoverData = useSetRecoilState(popoverState);
  const popoverData = useRecoilValue(popoverState);
  const inputRef = useRef();
  const selectRef = useRef();
  const containerRef = useRef();
  const menuRef = useRef();
  const choosenKeyword = useRef();
  const editorRef = useRef();
  const btnRef = useRef();
  const menuInteractionRef = useRef(false);
  const arrowToggleRef = useRef(0);
  const suppressOpenUntilRef = useRef(0); // guards close->reopen race
  const popoverRef = useRecoilValue(popoverRefState);
  const [animatRef] = useAutoAnimate();
  const [zIndexValue, setZIndexValue] = useState(zIndex);
  const lastKeywordsRef = useRef([]);

  const refocusInput = () => {
    setTimeout(() => {
      if (selectRef.current?.contains(document.activeElement)) {
        inputRef.current?.focus();
      }
    }, 0);
  };

  useEffect(() => {
    installUndoFocusGuard();
  }, []);

  useLayoutEffect(() => {
    selectRef.current && animatRef(selectRef.current);
    containerRef.current && animatRef(containerRef.current);
    if (selectRef.current && document.body.querySelector(`#main-modal`))
      setZIndexValue(3000);
  }, [selectRef, containerRef]);

  useEffect(() => {
    if (
      respectParenthesis &&
      inputRef.current?.value?.lastIndexOf(")") ==
        inputRef.current.value.length - 1
    ) {
      respectParenthesisHandler();
    }
  }, [value, respectParenthesis]);

  useEffect(() => {
    onValue(value);
  }, [value]);

  useEffect(() => {
    onKeywordsSeted(keywords, setNewKeywords);
    const hasChanged =
      keywords.length !== lastKeywordsRef.current.length ||
      !keywords.every(
        (kw, i) => getLabel(kw) === getLabel(lastKeywordsRef.current[i]),
      );
    if (hasChanged) {
      lastKeywordsRef.current = keywords;
      filterKeywords(draftRef.current ?? value, true);
    }
  }, [keywords, value]);

  useEffect(() => {
    showMenu
      ? onMenuOpen({
          menu: menuRef.current,
          setKeywords: setNewKeywords,
          keywords: newKeywords,
        })
      : onMenuClose({
          menu: menuRef.current,
          setKeywords: setNewKeywords,
          keywords: newKeywords,
        });
    if (showMenu) {
      const currentRefView = isTextarea ? editorRef.current : inputRef.current;
      if (!currentRefView) return;
      currentRefView.focus();
      if (isTextarea) {
        currentRefView.setSelectionRange(
          currentRefView.value.length,
          currentRefView.value.length,
        );
      } else {
        currentRefView.select?.();
      }
    }
  }, [showMenu]);

  useEffect(() => {
    setValue(value);
  }, [value]);

  useEffect(() => {
    const handleCloseAll = () => setMenu(false);
    window.addEventListener("inf-close-all-popovers", handleCloseAll);
    return () =>
      window.removeEventListener("inf-close-all-popovers", handleCloseAll);
  }, []);

  // Dragging the native menu scrollbar blurs the select input. Remember that
  // the pointer started inside the menu so the blur does not close the menu.
  useEffect(() => {
    const clearMenuInteraction = () => {
      if (!menuInteractionRef.current) return;
      setTimeout(() => {
        menuInteractionRef.current = false;
      }, 0);
    };
    window.addEventListener("mouseup", clearMenuInteraction);
    return () => window.removeEventListener("mouseup", clearMenuInteraction);
  }, []);

  useEffect(() => {
    if (popoverRef) popoverRef.innerHTML = "";
  }, [popoverRef]);

  const showMenuCallback = () => setMenu((old) => !old);

  function findIndex(keywords = [], searchvalue) {
    if (!searchvalue) return -1;
    return keywords.findIndex((item) => {
      const label = getLabel(item).toString().toLowerCase().trim();
      const val = getValue(item);
      const searchStr = searchvalue.toString().toLowerCase().trim();
      return label === searchStr || val == searchvalue;
    });
  }

  const stringKeywords = useMemo(() => keywords.map(getLabel), [keywords]);
  const keywordsMap = useMemo(() => {
    const map = new Map();
    keywords.forEach((k) => {
      if (k) map.set(getLabel(k).toLowerCase().trim(), k);
    });
    return map;
  }, [keywords]);

  const filterKeywords = (
    searchValue = "",
    allowSetKeywords = true,
    ignoreLastSpace = true,
  ) => {
    if (!searchValue || !searchValue?.trim?.()) {
      allowSetKeywords && setNewKeywords(keywords.filter(Boolean));
      const idx = findIndex(keywords, searchValue ?? value);
      setCurrentChoose(idx === -1 ? -1 : idx);
      choosenKeyword.current = idx === -1 ? searchValue : keywords[idx];
      return;
    }

    const findedKeywords = stringKeywords.find(
      (item) => item.toLowerCase() === searchValue.toLowerCase(),
    );
    const newKeyWStrings = findedKeywords
      ? [findedKeywords]
      : advancedSearchSuggestions(stringKeywords, searchValue, ignoreLastSpace);

    if (!newKeyWStrings.length) {
      !isTextarea && setMenu(false);
      setNewKeywords([]);
      setCurrentChoose(-1);
      choosenKeyword.current = searchValue;
      return;
    }

    const newKeyW = newKeyWStrings
      .map((str) => keywordsMap.get(str.toLowerCase().trim()))
      .filter(Boolean);
    allowSetKeywords && setNewKeywords(newKeyW);
    !allowSetKeywords && setNewKeywords(keywords);

    const index = findIndex(allowSetKeywords ? newKeyW : keywords, searchValue);

    if (index === -1) {
      setCurrentChoose(-1);
      choosenKeyword.current = searchValue;
    } else {
      setCurrentChoose(index);
      choosenKeyword.current = newKeyW[index];
    }
  };

  const respectParenthesisHandler = () => {
    const val = inputRef.current.value;
    const openIndex = val.lastIndexOf("(");
    const closeIndex = val.lastIndexOf(")");
    if (openIndex !== -1 && closeIndex !== -1 && closeIndex > openIndex) {
      inputRef.current.setSelectionRange(openIndex + 1, openIndex + 1);
    }
  };

  const handleChooses = (ev) => {
    if (isTokenPickerActive()) return;

    let cloneCurrentChooseNum = currentChoose;
    const validKeywords = newKeywords.filter(
      (k) => getLabel(k) !== "__inf_loading__",
    );

    if (ev.key === "ArrowDown") {
      isTextarea && validKeywords.length && ev.preventDefault();
      if (validKeywords.length === 0) return;

      cloneCurrentChooseNum++;
      if (cloneCurrentChooseNum >= validKeywords.length)
        cloneCurrentChooseNum = 0;

      setCurrentChoose(cloneCurrentChooseNum);
      choosenKeyword.current = validKeywords[cloneCurrentChooseNum];
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key === " ") {
      ev.stopPropagation();
      selectRef.current.click();
      filterKeywords(ev.target.value.trim(), true);
      setMenu(true);
    } else if (ev.key === "ArrowUp") {
      isTextarea && validKeywords.length && ev.preventDefault();
      if (validKeywords.length === 0) return;

      cloneCurrentChooseNum--;
      if (cloneCurrentChooseNum < 0)
        cloneCurrentChooseNum = validKeywords.length - 1;

      setCurrentChoose(cloneCurrentChooseNum);
      choosenKeyword.current = validKeywords[cloneCurrentChooseNum];
    } else if (ev.key === "Escape") {
      if (!isTextarea && !isCode) {
        setDraftValue(null);
        setMenu(false);
      }
    } else if (ev.key === "Enter") {
      isTextarea && validKeywords.length && ev.preventDefault();

      const draftText = draftRef.current;
      if (!isTextarea && draftText && HAS_COMPLETED_TOKEN.test(draftText)) {
        setDraftValue(null);
        setKeyword(draftText);
        onAll(draftText);
        onEnterPress(draftText);
        setValue(draftText);
        closeAfterPressEnter && setMenu(false);
        refocusInput();
        return;
      }

      let chosenItem =
        currentChoose !== -1 && currentChoose < validKeywords.length
          ? validKeywords[currentChoose]
          : choosenKeyword.current;

      if (!chosenItem && inputRef.current) chosenItem = inputRef.current.value;

      const chosenLabel = chosenItem ? getLabel(chosenItem) : "";
      const chosenValue = chosenItem ? getValue(chosenItem) : "";
      const finalvalue = splitHyphen ? chosenLabel.split("-")[0] : chosenValue;

      const isMultiple = Array.isArray(value);
      const isEmptyCommit =
        finalvalue === "" || finalvalue === null || finalvalue === undefined;

      if (isEmptyCommit || Array.isArray(finalvalue)) {
        if (
          isEmptyCommit &&
          !isMultiple &&
          !isTextarea &&
          value !== "" &&
          value !== null &&
          value !== undefined
        ) {
          setKeyword("");
          onAll("");
          setValue("");
        }
        setDraftValue(null);
        closeAfterPressEnter && setMenu(false);
        refocusInput();
        return;
      }

      setDraftValue(null);

      setKeyword(finalvalue);
      onAll(finalvalue);
      onEnterPress(finalvalue);
      setValue(finalvalue);

      closeAfterPressEnter && setMenu(false);
      refocusInput();
    }
  };

  return (
    <section
      ref={selectRef}
      className={`w-full p-1  relative h-fit rounded-lg flex ${wrap && "flex-wrap gap-3 py-1 pl-2"} gap-2 ${className ? className : "bg-surface-tertiary"} h-full flex ${label ? `p-1 flex-col` : `items-center p-1`} animate-go-to auto-animate`}
    >
      {icon}
      {label && (
        <FitTitle className="capitalize flex items-center justify-center overflow-hidden text-ellipsis custom-font-size w-fit shrink-0">
          {label.replaceAll(/(\s+)?\:/gi, "")}
        </FitTitle>
      )}

      <div
        data-ignore-popover
        ref={containerRef}
        className={`h-full w-full ${isRelative ? "relative" : ""} flex items-center flex-nowrap justify-center overflow-hidden rounded-lg transition-colors focus-within:border focus-within:border-blue-600 ${containerClassName ? containerClassName : "bg-surface-secondary"} animate-go-to auto-animate`}
        onClick={() => {
          if (!preventInput) return;
          if (Date.now() - arrowToggleRef.current < 500) return;
          inputRef.current?.click();
        }}
      >
        <input
          style={{ direction: detectDir(draft !== null ? draft : displayValue) }}
          {...(supportTokens && { "data-support-tokens": supportTokens })}
          data-ignore-popover
          {...mcpProps}
          data-mcp-control={mcpControlId}
          role="combobox"
          aria-expanded={showMenu}
          aria-controls={listboxId}
          id={comboboxId}
          value={draft !== null ? draft : displayValue}
          ref={inputRef}
          className={`min-w-0 flex-1 h-full font-semibold rounded-lg px-2 py-2 outline-none text-white ${centerInputText ? "text-center" : ""} ${preventInput ? "pointer-events-none" : ""} ${inputClassName ? inputClassName : "bg-surface-secondary"}`}
          type="text"
          placeholder={placeholder || label}
          onMouseDown={() => {
            menuInteractionRef.current = true;
          }}
          onClick={(ev) => {
            ev.stopPropagation();
            if (Date.now() - arrowToggleRef.current < 500) return;
            if (Date.now() < suppressOpenUntilRef.current) return;
            if (isTokenPickerActive()) {
              setMenu(false);
              return;
            }

            if (draftRef.current === null && ev.target.value === displayValue) {
              setNewKeywords(keywords.filter(Boolean));
              const idx = findIndex(keywords, value);
              setCurrentChoose(idx === -1 ? -1 : idx);
              choosenKeyword.current = idx === -1 ? value : keywords[idx];
            } else {
              filterKeywords(ev.target.value, true);
            }
            // Open only (never toggle). Arrow/outside-click/Escape handle closing.
            if (!showMenu) setMenu(true);
            if (!showMenu && isTextarea) editorRef?.current?.focus();
            menuInteractionRef.current = false;
          }}
          onInput={(ev) => {
            const text = ev.target.value;
            setDraftValue(text);
            setValue(text);
            onInput(text);
            if (isTextarea) onAll(text);

            if (isTokenPickerActive()) {
              setMenu(false);
              return;
            }

            if (useLoader || isFetchingNext) return;
            if (!showMenu) setMenu(true);
            filterKeywords(text.trim(), true);
          }}
          onBlur={(e) => {
            const focusMovedInsideMenu = menuRef.current?.contains(
              e.relatedTarget,
            );
            const focusMovedInsideSelect = selectRef.current?.contains(
              e.relatedTarget,
            );
            if (
              !isCode &&
              !menuInteractionRef.current &&
              !focusMovedInsideMenu &&
              !focusMovedInsideSelect
            ) {
              setMenu(false);
            }
            const typed = draftRef.current;
            
            // 🔥 FIX: Do NOT clear the draft immediately. 
            // Only clear it if the user didn't change anything, or if it's a multiple select.
            // This prevents the input from reverting to the old value if the parent ignores onAll("").
            let keepDraft = false;

            if (!isTextarea && !isCode && typed !== null) {
              const isMultiple = Array.isArray(value);

              if (HAS_COMPLETED_TOKEN.test(typed) && !isMultiple) {
                setKeyword(typed);
                onAll(typed);
                setValue(typed);
                keepDraft = true;
              } else if (!isMultiple) {
                if (typed === displayValue) {
                  // User just clicked in and out without changing anything
                } else if (typed === "") {
                  // User cleared the input
                  setKeyword("");
                  onAll("");
                  setValue("");
                  keepDraft = true; // Keep draft as "" so input visually stays empty
                } else {
                  // User typed free text or a keyword label
                  const matchedKeyword = keywords.find(
                    (k) => getLabel(k).toLowerCase() === typed.toLowerCase()
                  );
                  const valueToCommit = matchedKeyword ? getValue(matchedKeyword) : typed;
                  
                  const currentStr = value == null ? "" : String(value);
                  const nextStr = valueToCommit == null ? "" : String(valueToCommit);
                  
                  if (currentStr !== nextStr) {
                    setKeyword(valueToCommit);
                    onAll(valueToCommit);
                    setValue(valueToCommit);
                  }
                  keepDraft = true; // Keep draft so typed text doesn't revert if parent ignores it
                }
              }
            }
            
            if (!keepDraft) {
              setDraftValue(null);
            }
            onBlur?.(e);
          }}
          onKeyDown={handleChooses}
        />

        <button
          type="button"
          title="Type Dynamic Content"
          data-ignore-popover
          ref={btnRef}
          className="group shrink-0 self-stretch flex items-center justify-center overflow-hidden transition-all cursor-pointer px-2 "
          onMouseDown={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (isTokenPickerActive()) return;

            menuInteractionRef.current = true;
            arrowToggleRef.current = Date.now();

            setNewKeywords(keywords.filter(Boolean));
            const index = findIndex(keywords, value);
            setCurrentChoose(index <= -1 ? 0 : index);
            choosenKeyword.current =
              index <= -1 ? keywords[0] || value : keywords[index];

            setMenu((prev) => {
              const next = !prev;
              if (!next) {
                suppressOpenUntilRef.current = Date.now() + 500;
                arrowToggleRef.current = Date.now();
              }
              return next;
            });
          }}
          onClick={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            arrowToggleRef.current = Date.now();
            suppressOpenUntilRef.current = Math.max(suppressOpenUntilRef.current, Date.now() + 350);
            setTimeout(() => {
              menuInteractionRef.current = false;
            }, 250);
          }}
        >
          <div
            className={`pointer-events-none flex items-center justify-center transition-all ${showMenu ? "rotate-180" : "rotate-0"}`}
          >
            {!isTextarea && !isCode && Icons.arrow()}
            {isCode && Icons.code({ width: 25, strokWidth: 3 })}
            {isTextarea && Icons.edite({ width: 25 })}
          </div>
        </button>

        {showMenu && (
          <Popover
            targetRef={selectRef}
            isTextarea={isTextarea}
            isCode={isCode}
            zIndex={zIndexValue}
            width={
              isCode
                ? 600
                : isTextarea
                  ? 600
                  : selectRef.current.clientWidth <= 300
                    ? 300
                    : selectRef.current.clientWidth
            }
            height={isCode ? Math.trunc(window.innerHeight * (45 / 100)) : 0}
            isOpen={showMenu}
            setIsOpen={setMenu}
            codeEditorActionBtns={codeEditorActionBtns}
            isDisabled={isCodeEditorDisabled}
          >
            {!isCode &&
              (useLoader ? (
                <Loader width={30} height={30} />
              ) : (
                <div
                  data-ignore-popover
                  className="w-full h-full"
                  onMouseDownCapture={() => {
                    menuInteractionRef.current = true;
                  }}
                  onMouseUpCapture={() => {
                    setTimeout(() => {
                      menuInteractionRef.current = false;
                    }, 0);
                  }}
                >
                  <Menu
                    id={listboxId}
                    onScrollEnd={onScrollEnd}
                    isFetchingNext={isFetchingNext}
                    isDynamic={isTextarea}
                    keywords={newKeywords}
                    menuRef={menuRef}
                    editorRef={editorRef}
                    isOpen={showMenu}
                    choosenKeyword={choosenKeyword}
                    currentChoose={currentChoose}
                    mcpOptionId={mcpOptionId}
                    innerStt={displayValue}
                    dynamicInputClassName="bg-surface-tertiary"
                    placeholder="Type Dynamic Content"
                    onInputClick={(ev) => {
                      ev.stopPropagation();
                      selectRef.current.click();
                      setNewKeywords(keywords);
                      const index = keywords.findIndex(
                        (k) =>
                          getLabel(k).toLowerCase() ===
                          ev.target.value.trim().toLowerCase(),
                      );
                      const choose = index <= -1 ? 0 : index;
                      setCurrentChoose(choose);
                      setKeyword(getLabel(keywords[choose]));
                      choosenKeyword.current = keywords[choose];
                      setMenu(true);
                    }}
                    onInput={(ev) => {
                      setValue(ev.target.value);
                      onInput(ev.target.value);
                      onAll(ev.target.value);
                      if (ev.target.value.endsWith(" ")) {
                        filterKeywords("");
                        setCurrentChoose(0);
                      } else {
                        const values = ev.target.value.split(" ");
                        filterKeywords(values[values.length - 1]);
                      }
                    }}
                    onKeyDown={handleChooses}
                    onItemClicked={(ev, keyword, i) => {
                      ev.stopPropagation();
                      ev.preventDefault();
                      const kLabel = getLabel(keyword);
                      const kValue = getValue(keyword);
                      const nkeyw = splitHyphen ? kLabel.split("-")[0] : kValue;
                      const finalvalue = isTextarea
                        ? replaceLastWord(value, kLabel, ignoreCurlyBrackets)
                        : nkeyw;
                      setDraftValue(null);
                      setValue(isTextarea ? finalvalue : kLabel);
                      onAll(finalvalue);
                      onItemClicked(finalvalue, i);
                      setKeyword(finalvalue);
                      setMenu(false);
                      refocusInput();
                    }}
                  />
                </div>
              ))}
            {isCode && (
              <CodeEditor
                isTemplateEngine={isTemplateEngine}
                allowCmdsContext={allowCmdsContext}
                allowRestAPIModelsContext={allowRestAPIModelsContext}
                showEditorState={showMenu}
                props={{ ...codeProps }}
              />
            )}
          </Popover>
        )}
      </div>
    </section>
  );
};