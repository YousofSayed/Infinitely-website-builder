import { inf_class_name } from "@/constants/shared";
import {
  currentElState,
  editorStt,
  ruleState,
  selectorState,
} from "@/helpers/atoms";
import { getCurrentMediaDevice, getCurrentSelector } from "@/helpers/functions";
import { Icons } from "@/components/Icons/Icons";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { useEditorMaybe } from "@grapesjs/react";
import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useRecoilState, useRecoilValue } from "recoil";
import { isFunction } from "lodash";
import { getCachedClassRules } from "@/helpers/rulesCache";

/**
 *
 * @param {{
 *  keywords: string[],
 *  className: string,
 *  keywordClassName: string | (({ keyword, index }: { keyword: string, index: number }) => string),
 *  onActive: ({ keyword, index }: { keyword: string, index: number }) => void,
 *  onUnActive: ({ keyword, index }: { keyword: string, index: number }) => void,
 *  enableSelecting: boolean,
 *  onCloseClick: (ev: MouseEvent, keyword: string, index: number) => void,
 *  onSelect: (keyword: string, index: number) => void,
 *  externalActiveIndex: number | undefined,
 *  externalNotifiers: Record<string, boolean> | undefined,
 *  enableClose: boolean
 * }} param0
 * @returns
 */
export const Choices = memo(
  ({
    keywords = [],
    enableSelecting = false,
    className = "",
    keywordClassName = "",
    onActive = (_ev, _keyword, _index) => {},
    onUnActive = (_ev, _keyword, _index) => {},
    onCloseClick = (_, _1, _2) => {},
    onSelect = null,
    externalActiveIndex = undefined,
    externalNotifiers = undefined,
    enableClose = true,
  }) => {
    const isExternal =
      externalActiveIndex !== undefined ||
      externalNotifiers !== undefined ||
      onSelect !== null;

    const sle = useRecoilValue(currentElState);
    const [selector, setSelector] = useRecoilState(selectorState);
    const editor = useEditorMaybe();
    const [active, setActive] = useState(false);
    const [keyword, setKeyword] = useState("");
    const currentIndex = useRef(-1);
    const [notifiers, setNotifiers] = useState({});
    const [rule, setRule] = useRecoilState(ruleState);

    /**
     * Rules used ONLY for the notifier dots of this panel. They are
     * deliberately NOT written to the global `cmpRules` atom - that atom has
     * a single owner (GJEditor), and two writers were fighting over it.
     *
     * The panel needs ONE thing: "does this class have a rule for the
     * current device?". The stylesheet index already buckets every rule by
     * class name, so the answer is one map lookup per class. The old path
     * (`getCachedComponentRules({ nested: true })`) walked the whole subtree
     * of the selected component and parsed a selector for every attribute of
     * every descendant - that was the freeze when the user switched the
     * selection while this panel was open.
     */
    const [localClassRules, setLocalClassRules] = useState([]);

    const selectingCallback = useCallback(() => {
      if (isExternal) return;
      const currentSelector = getCurrentSelector(
        selector,
        editor?.getSelected(),
      );

      const index = keywords.findIndex((item) => {
        return (
          currentSelector.replace(".", "").toLowerCase() === item.toLowerCase()
        );
      });

      currentIndex.current = index;
      const isActive = index !== -1;
      setActive(Boolean(isActive));
      setKeyword(keywords[index] || "");
    }, [selector, editor, keywords, isExternal]);

    useEffect(() => {
      if (isExternal) return;
      active
        ? onActive({ keyword, index: currentIndex.current })
        : onUnActive({ keyword, index: currentIndex.current });
    }, [active, isExternal]);

    useEffect(() => {
      if (isExternal) return;
      if (!enableSelecting) return;
      if (!editor) return;
      selectingCallback();
    }, [selectingCallback, sle, isExternal]);

    const makeNotifiers = () => {
      if (isExternal) return;
      const newNotifiers = {};
      const currentMedia = getCurrentMediaDevice(editor);
      const currentParams = currentMedia?.atRuleParams;

      for (const bucket of localClassRules) {
        const matched = bucket.rules.some((rule) => {
          // A media rule belongs to the device only when its params are the
          // params of the current device.
          if (rule.atRuleType) {
            return rule.atRuleParams == currentParams;
          }

          // A rule without an at-rule belongs to the device only when the
          // device has no media condition either.
          return Boolean(rule.atRuleParams) == Boolean(currentParams);
        });

        if (matched) {
          newNotifiers[bucket.className] = true;
        }
      }

      // 🚀 Only update state if notifications actually changed - this function
      // re-runs on every selection, and always writing a fresh object forced a
      // pointless re-render of the class chips.
      setNotifiers((prev) => {
        const prevKeys = Object.keys(prev).filter((k) => prev[k]);
        const newKeys = Object.keys(newNotifiers).filter(
          (k) => newNotifiers[k],
        );
        if (
          prevKeys.length === newKeys.length &&
          prevKeys.every((k) => newNotifiers[k])
        ) {
          return prev;
        }
        return newNotifiers;
      });
    };

    useEffect(() => {
      if (isExternal) return;
      if (!enableSelecting) return;
      if (!(editor && localClassRules.length)) {
        setNotifiers((prev) => (Object.keys(prev).length ? {} : prev));
        return;
      }
      makeNotifiers();
      editor.on("device:change", makeNotifiers);
      // editor.on("undo", makeNotifiers);
      return () => {
        editor.off("device:change", makeNotifiers);
      };
    }, [localClassRules, editor, sle, keywords, isExternal]);

    useEffect(() => {
      if (isExternal) return;
      const selected = editor?.getSelected();
      if (!selected) return;
      if (enableSelecting) {
        selectingCallback();
        selected.on("change:attributes", selectingCallback);
      }

      return () => {
        selected.off("change:attributes", selectingCallback);
      };
    }, [selector, active, sle, editor, keywords, isExternal]);

    // 🚀 PERF + CORRECTNESS: this component used to WRITE the global
    // `cmpRules` atom with the rules of the selected component AND all of its
    // descendants, while GJEditor writes the same atom with the rules of the
    // selected component only. Two writers, two different contents, two
    // different timings -> the atom flipped back and forth on every
    // selection, which re-rendered every subscriber and made the media
    // "notifier" dot appear and disappear (the blue dot on the desktop
    // device icon).
    //
    // The global atom now has ONE owner (GJEditor). This component computes
    // the rules it needs for the notifiers locally, from the shared class
    // index (no serialization, no CSS parse, no subtree walk - the cache
    // returns the same array while nothing changed).
    useEffect(() => {
      if (isExternal) return;
      if (!editor) return;

      // 🚀 The lookup is a map lookup per class (the stylesheet index is
      // already parsed and cached), so it runs SYNCHRONOUSLY. It used to be
      // deferred to an idle callback - with the old, expensive subtree walk
      // that was the right call, but it also meant the notifier dot of the
      // new selection only appeared after the user stopped clicking, and
      // every new selection cancelled the pending one.
      const result =
        // {
        //     rules: [],
        //     stringRules: "",
        //   } ||
        getCachedClassRules({
          editor,
          classNames: keywords,
        });

      setLocalClassRules((prev) => (prev === result ? prev : result));
    }, [editor, keywords, isExternal, sle]);

    const finalActiveIndex = isExternal
      ? externalActiveIndex
      : active
        ? currentIndex.current
        : -1;
    const finalNotifiers = isExternal ? externalNotifiers || {} : notifiers;

    return (
      <section
        className={`w-full gap-2  flex items-center p-1 rounded-lg  ${
          className ? className : "bg-surface-tertiary"
        }`}
      >
        {Boolean(keywords.length) ? (
          keywords.map((kw, i) => {
            const isCurrentActive = finalActiveIndex === i;
            const hasNotifier = Boolean(finalNotifiers[kw]);

            let stateClasses = "";
            if (isCurrentActive) {
              stateClasses = "bg-brand-primary";
            } else if (enableSelecting || isExternal) {
              stateClasses = "bg-surface-secondary";
            } else {
              stateClasses = "bg-brand-primary";
            }

            const customClasses = isFunction(keywordClassName)
              ? keywordClassName({ keyword: kw, index: i })
              : keywordClassName || "";

            return (
              kw && (
                <p
                  onClick={(ev) => {
                    ev.stopPropagation();
                    ev.preventDefault();

                    if (isExternal && onSelect) {
                      onSelect(kw, i);
                      return;
                    }

                    if (!enableSelecting) return;

                    const valueWithoutDot = selector.startsWith(".")
                      ? selector.replace(".", "").toLowerCase() ===
                        kw.toLowerCase()
                      : selector.toLowerCase() === kw.toLowerCase();

                    setRule({
                      is: false,
                      ruleString: "",
                      atRuleParams: null,
                      atRuleType: null,
                    });

                    setSelector(valueWithoutDot ? "" : `.${kw}`);
                  }}
                  key={i}
                  className={`relative max-w-full   custom-font-size group px-[20px] w-fit cursor-pointer select-none shrink-0 py-2 text-white ${stateClasses} transition-all rounded-lg font-semibold ${customClasses}`}
                >
                  <span className="block text-nowrap overflow-x-auto hideScrollBar overflow-y-hidden">
                    {kw}
                  </span>

                  {enableClose && (
                    <i
                      onClick={(ev) => {
                        ev.stopPropagation();
                        ev.preventDefault();
                        onCloseClick(ev, kw, i);
                      }}
                      className="close transition-all opacity-0 group-hover:opacity-100 absolute -top-[2px] -right-[2px] w-[16.5px] h-[16.5px] rounded-lg bg-[crimson] flex items-center justify-center"
                    >
                      {Icons.close("white", 2, undefined, 11, 11)}
                    </i>
                  )}

                  {hasNotifier && (
                    <i className="absolute -top-[2px] -left-[2px] w-[16.5px] h-[16.5px] rounded-full bg-brand-primary border-2 border-surface-tertiary shadow-sm"></i>
                  )}
                </p>
              )
            );
          })
        ) : (
          <h1 className="text-text-primary animate-pulse w-full flex justify-center items-center">
            No thing here{" "}
          </h1>
        )}
      </section>
    );
  },
);
// import { inf_class_name } from "@/constants/shared";
// import {
//   cmpRulesState,
//   currentElState,
//   editorStt,
//   ruleState,
//   selectorState,
// } from "@/helpers/atoms";
// import {
//   getComponentRules,
//   getCurrentMediaDevice,
//   getCurrentSelector,
// } from "@/helpers/functions";
// import { Icons } from "@/components/Icons/Icons";
// import { SmallButton } from "@/components/Editor/Protos/SmallButton";
// import { useEditorMaybe } from "@grapesjs/react";
// import React, {
//   memo,
//   useCallback,
//   useEffect,
//   useLayoutEffect,
//   useRef,
//   useState,
// } from "react";
// import { useRecoilState, useRecoilValue } from "recoil";
// import { isFunction } from "lodash";

// // million-ignore
// /**
//  *
//  * @param {{keywords : string[] , className:string  , keywordClassName:string | ({ keyword , index} : { keyword:string , index:number})=>string, onActive : ({ keyword , index} : { keyword:string , index:number})=>void, onUnActive : ({ keyword , index} : { keyword:string , index:number})=>void,  enableSelecting:boolean,  onCloseClick : (ev : MouseEvent , keyword : string , index:number) => void , }} param0
//  * @returns
//  */
// export const Choices = ({
//   keywords = [],
//   enableSelecting = false,
//   className = "",
//   keywordClassName = "",
//   onActive = (_ev, _keyword, _index) => {},
//   onUnActive = (_ev, _keyword, _index) => {},
//   onCloseClick = (_, _1) => {},
// }) => {
//   const sle = useRecoilValue(currentElState);
//   const [currentSelector, setCurrentSelcetor] = useState("");
//   const [selector, setSelector] = useRecoilState(selectorState);
//   const editor = useEditorMaybe();
//   const [active, setActive] = useState(false);
//   const [keyword, setKeyword] = useState("");
//   const currentIndex = useRef();
//   const [cmpRules, setCmpRules] = useRecoilState(cmpRulesState);
//   const [notifiers, setNotifiers] = useState({});
//   const [rule, setRule] = useRecoilState(ruleState);
//   // useEffect(() => {
//   //   setActive(false);
//   // }, [sle]);

//   const selectingCallback = useCallback(() => {
//     const currentSelector = getCurrentSelector(selector, editor.getSelected());
//     console.log("current   : ", currentSelector, selector);

//     const index = keywords.findIndex((item) => {
//       // console.log(currentSelector.replace('.','').toLowerCase() == item.toLowerCase() , currentSelector.toLowerCase() , item.toLowerCase());
//       return (
//         currentSelector.replace(".", "").toLowerCase() === item.toLowerCase()
//       );
//     });

//     currentIndex.current = index;
//     const active = index == -1 ? false : true;
//     setActive(Boolean(active));
//     console.log(
//       "indexoo : ",
//       active,
//       index,
//       currentIndex.current,
//       keywords[index],
//     );

//     // active ? onActive({ keyword, index: currentIndex.current }) :  onUnActive({ keyword, index: currentIndex.current });
//     setKeyword(new String(keywords[index] || ""));
//   }, [selector, editor, keywords]);

//   useEffect(() => {
//     active
//       ? onActive({ keyword, index: currentIndex.current })
//       : onUnActive({ keyword, index: currentIndex.current });
//   }, [active]);

//   useEffect(() => {
//     if (!enableSelecting) return;
//     if (!editor) return;
//     selectingCallback();

//     // setCurrentSelcetor(currentSelector);
//   }, [selectingCallback, sle]);

//   const makeNotifiers = () => {
//     const newNotifiers = {};
//     const currentMedia = getCurrentMediaDevice(editor);
//     console.log("crm:", cmpRules, currentMedia);

//     for (const rule of cmpRules) {
//       let keyword;
//       console.log(
//         "cr:",
//         rule.atRuleParams == currentMedia.atRuleParams,
//         rule.atRuleParams,
//         currentMedia.atRuleParams,
//       );

//       if (
//         rule.atRuleType &&
//         rule.atRuleParams == currentMedia.atRuleParams &&
//         keywords.some((item) => {
//           const className = rule.rule
//             .match(/\..+\{/gi)?.[0]
//             ?.replace?.(".", "")
//             ?.replace?.("{", "");
//           console.log("className  : ", className);

//           const cond = item == className || className.startsWith(`${item}:`);
//           console.log("cond : ", cond, "item:", item);

//           cond && (keyword = item);
//           return cond;
//         })
//       ) {
//         newNotifiers[keyword] = true;
//       } else if (
//         !rule.atRuleType &&
//         Boolean(rule.atRuleParams) == Boolean(currentMedia.atRuleParams) &&
//         keywords.some((item) => {
//           const className = rule.rule
//             .match(/\..+\{/gi)?.[0]
//             ?.replace?.(".", "")
//             ?.replace?.("{", "");
//           console.log("className  : ", className);

//           const cond = item == className || className.startsWith(`${item}:`);
//           console.log("cond : ", cond, "item:", item, className);
//           cond && (keyword = item);
//           return cond;
//         })
//       ) {
//         console.log("cr from elsooooo");

//         newNotifiers[keyword] = true;
//       }
//     }

//     setNotifiers(newNotifiers);
//     console.log("cr notf : ", newNotifiers);
//   };

//   useEffect(() => {
//     if (!enableSelecting) return;
//     if (!(editor && cmpRules.length)) return;
//     makeNotifiers();
//     editor.on("device:change", makeNotifiers);
//     return () => {
//       editor.off("device:change", makeNotifiers);
//     };
//   }, [cmpRules, editor, sle, keywords]);

//   useEffect(() => {
//     const selected = editor.getSelected();
//     console.log("fired before");
//     if (!selected) return;
//     console.log("fired after");
//     if (enableSelecting) {
//       selectingCallback();
//       selected.on("change:attributes", selectingCallback);
//     }

//     return () => {
//       selected.off("change:attributes", selectingCallback);
//     };
//   }, [selector, active, sle, editor, keywords]);

//   useEffect(() => {
//     if (!editor) return;
//     setCmpRules(
//       getComponentRules({
//         editor,
//         cmp: editor.getSelected(),
//         nested: true,
//       }).rules,
//     );
//   }, [editor, keywords]);

//   return (
//     <section
//       className={`w-full    gap-2 flex items-center p-1 rounded-lg  ${
//         className ? className : "bg-surface-tertiary"
//       }`}
//     >
//       {Boolean(keywords.length) &&
//         keywords.map((keyword, i) => {
//           return (
//             keyword && (
//               <p
//                 onClick={(ev) => {
//                   ev.stopPropagation();
//                   ev.preventDefault();

//                   if (!enableSelecting) return;

//                   const valueWithoutDot = selector.startsWith(".")
//                     ? selector.replace(".", "").toLowerCase() ===
//                       keyword.toLowerCase()
//                     : selector.toLowerCase() === keyword.toLowerCase();
//                   console.log(
//                     "selector setttting indexoo",
//                     selector,
//                     keyword,
//                     valueWithoutDot,
//                   );
//                   setRule({
//                     is: false,
//                     ruleString: "",
//                     atRuleParams: null,
//                     atRuleType: null,
//                   });

//                   setSelector(valueWithoutDot ? "" : `.${keyword}`);
//                 }}
//                 key={i}
//                 className={`text-nowrap break-all relative custom-font-size group px-[20px] w-fit cursor-pointer select-none  shrink-0 py-2 text-white ${
//                   active && currentIndex.current == i
//                     ? "bg-brand-primary"
//                     : enableSelecting
//                       ? "bg-surface-secondary"
//                       : "bg-brand-primary"
//                 }  transition-all rounded-lg font-semibold ${isFunction(keywordClassName) ? keywordClassName({ keyword, index: i }) : keywordClassName || ""}`}
//               >
//                 {keyword}
//                 <i
//                   onClick={(ev) => {
//                     ev.stopPropagation();
//                     ev.preventDefault();

//                     onCloseClick(ev, keyword, i);
//                   }}
//                   className="absolute bg-brand-primary shadow-sm shadow-blue-950 w-[23px]  h-[23px] flex items-center justify-center rounded-full transition-all cursor-pointer opacity-0 group-hover:opacity-[1]  right-[-5px] top-[-5px] z-50"
//                 >
//                   {Icons.close("white", "", "white")}
//                 </i>

//                 {notifiers[keyword] && (
//                   <span className="absolute w-[10px] h-[10px] rounded-full bg-brand-primary shadow-lg shadow-slate-950 left-[-5px] top-[-5px]"></span>
//                 )}
//               </p>
//             )
//           );
//         })}

//       {!Boolean(keywords.length) && (
//         <h1 className="text-text-primary animate-pulse w-full flex justify-center items-center">
//           No thing here{" "}
//         </h1>
//       )}
//     </section>
//   );
// };
