import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { current_project_id, inf_class_name } from "@/constants/shared";
import { currentElState, selectorState } from "@/helpers/atoms";
import { infinitelyCallback } from "@/helpers/bridge";
import { db } from "@/helpers/db";
import { classesFinderWorker } from "@/helpers/defineWorkers";
import { getProjectSettings } from "@/helpers/functions";
import { Icons } from "@/components/Icons/Icons";
import { Choices } from "@/components/Editor/Protos/Choices";
import { Select } from "@/components/Editor/Protos/Select";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { useEditorMaybe } from "@grapesjs/react";
import React, { memo, useEffect, useState } from "react";
import { useRecoilState, useRecoilValue } from "recoil";

// ---------------------------------------------------------------------------
// Class list cache (module scope)
//
// The autocomplete list comes from a HEAVY pipeline: editor.getCss()
// serializes the entire stylesheet, then the worker parses it plus every
// libs/css file. Running that on every selection change was the lag users
// felt when opening this panel. The list does not depend on the selection at
// all, so it is now cached per project here and refreshed only when the
// page's CSS can actually have changed (debounced + idle), never on select.
// A cheap CssComposer rule-count check skips refreshes that cannot change
// the class list (typing text, moving elements, style VALUE edits).
//
// Worker chunks are MERGED into the cache silently and published to React at
// most a few times a second, with the one final sort when the worker
// finishes - the old code re-sorted the whole list on EVERY chunk, which is
// what made the Classes accordion "explode" open on big pages.
// ---------------------------------------------------------------------------
const classesCache = {
  projectId: null,
  classes: null, // Set<string> | null (null = still loading)
  lastRuleCount: -1,
  lastFetchAt: 0,
};

const snapshotClasses = () => {
  if (!classesCache.classes) return ["__inf_loading__"];
  const list = [...classesCache.classes];
  list.sort();
  if (!list.length) list.push("__inf_loading__");
  return list;
};

export const SelectClass = memo(() => {
  const editor = useEditorMaybe();
  const projectId = +localStorage.getItem(current_project_id);
  const [selector, setSelector] = useRecoilState(selectorState);
  const selectedEl = useRecoilValue(currentElState);
  const [value, setvalue] = useState("");
  const [classesKeywrods, setClassesKeywords] = useState([]);
  const [allStyleSheetClasses, setAllStyleSheetClasses] = useState(() =>
    snapshotClasses(),
  );

  // Reset selector on component selection
  useEffect(() => {
    if (!editor) return;
    const cb = () => setSelector("");
    editor.on("component:selected", cb);
    return () => editor.off("component:selected", cb);
  }, [editor, setSelector]);

  // Listen for undo/redo/attribute changes
  useEffect(() => {
    if (!editor) return;
    const selected = editor.getSelected();
    if (!selected) return;

    const callback = () => setClassesKeywords(getELClasses() || []);

    editor.on("command:run:core:undo", callback);
    editor.on("command:run:core:redo", callback);
    selected.on("change:attributes", callback);

    return () => {
      editor.off("command:run:core:redo", callback);
      editor.off("command:run:core:undo", callback);
      selected.off("change:attributes", callback);
    };
  }, [editor]);

  // Worker Message Listener (FIXED: Moved from useMemo to useEffect)
  useEffect(() => {
    if (!editor) return;

    let publishTimer = 0;
    // Chunks are merged silently; React is updated at most every 250ms and
    // once more when the worker announces the end of the stream. This is what
    // keeps the accordion open smooth on pages with thousands of classes.
    const publish = (immediate = false) => {
      clearTimeout(publishTimer);
      if (immediate) {
        setAllStyleSheetClasses(snapshotClasses());
        return;
      }
      publishTimer = setTimeout(() => {
        setAllStyleSheetClasses(snapshotClasses());
      }, 250);
    };

    const callback = (ev) => {
      const { command, props } = ev.data;
      if (command === "classes-chunks" && props.classes) {
        // Merge into the shared cache (dedup happens once, in one place).
        const next = classesCache.classes
          ? new Set([...classesCache.classes, ...props.classes])
          : new Set(props.classes);
        next.delete("__inf_loading__");
        classesCache.classes = next;
        publish();
      }

      if (command === "end-classes-chunks") {
        publish(true);
      }
    };

    classesFinderWorker.addEventListener("message", callback);
    return () => {
      clearTimeout(publishTimer);
      classesFinderWorker.removeEventListener("message", callback);
    };
  }, [editor]);

  // Refresh lifecycle: load once per project, then re-run only when the page
  // content actually changed (debounced). Selection changes never trigger it.
  useEffect(() => {
    if (!editor) return;

    if (classesCache.projectId !== projectId) {
      classesCache.projectId = projectId;
      classesCache.classes = null;
      classesCache.lastRuleCount = -1;
      classesCache.lastFetchAt = 0;
      setAllStyleSheetClasses(snapshotClasses());
    } else if (classesCache.classes) {
      // Reopening the panel is instant from cache.
      setAllStyleSheetClasses(snapshotClasses());
    }

    const fetchClasses = () => {
      if (!editor || !editor.getSelected) return;
      // Cheap gate: the class list can only change when the number of
      // CssComposer rules changes (a new/removed selector). Style VALUE
      // edits, typing, and moving elements keep the count identical, so the
      // refresh is skipped entirely.
      const allRules = editor.CssComposer?.getAll?.() || [];
      const ruleCount = allRules.length;
      if (
        classesCache.classes &&
        ruleCount === classesCache.lastRuleCount &&
        Date.now() - classesCache.lastFetchAt < 8000
      ) {
        return;
      }
      // THE FIX for selection lag: the old pipeline called editor.getCss(),
      // which SERIALIZES the entire stylesheet (hundreds of ms on real pages)
      // and froze the main thread right when the user started selecting.
      // The worker only extracts CLASS NAMES from that string, so we build a
      // tiny synthetic stylesheet straight from the CssComposer models in a
      // few milliseconds - same class list, no serialization, no freeze.
      const classNames = new Set();
      for (const rule of allRules) {
        const selectors = rule.getSelectors?.() || [];
        for (const selector of selectors) {
          const name = selector.getName?.();
          if (name && !name.startsWith("gjs")) classNames.add(name);
        }
      }
      const editorCss = [...classNames]
        .map((name) => `.${name}{}`)
        .join("\n");
      classesCache.lastRuleCount = ruleCount;
      classesCache.lastFetchAt = Date.now();
      classesFinderWorker.postMessage({
        command: "getAllStyleSheetClasses",
        props: {
          projectId,
          editorCss,
          projectSettings: getProjectSettings().projectSettings,
        },
      });
    };

    // Mirror of the original per-selection fetch, but only for real content
    // changes and coalesced so a burst of edits costs one worker run.
    let refreshTimer = 0;
    const scheduleRefresh = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(fetchClasses, 1200);
    };
    const refreshEvents = [
      "component:update",
      "component:add",
      "component:remove",
      "component:update:components",
      "canvas:frame:load",
      InfinitelyEvents.storage.loadEnd,
    ];
    refreshEvents.forEach((event) => editor.on(event, scheduleRefresh));

    // First load for this project (deferred so selection paints first).
    scheduleRefresh();

    return () => {
      clearTimeout(refreshTimer);
      refreshEvents.forEach((event) => editor.off(event, scheduleRefresh));
    };
  }, [editor, projectId]);

  const addClass = (classNameKeyword = "") => {
    if (!editor?.getSelected()) return;
    const newArr = [...classesKeywrods, classNameKeyword];
    setClassesKeywords(Array.from(new Set(newArr)));
    editor.getSelected().addClass(newArr);
    setvalue("");
    editor.refresh({ tools: true });
    editor.Canvas.refresh({ all: true, spots: true });
    editor.Canvas.refreshSpots()
  };

  const removeClass = (classNameKeyword = "") => {
    const selected = editor?.getSelected();
    if (!selected) return;

    selected.removeClass([classNameKeyword]);
    setSelector("");

    const infClassName = selected.getAttributes()[inf_class_name];
    if (infClassName == classNameKeyword) {
      selected.removeAttributes([inf_class_name]);
    }
    setClassesKeywords(getELClasses() || []);
  };

  const getELClasses = () => {
    if (!editor) return [];
    return (
      editor
        .getSelected()
        ?.getClasses()
        ?.filter((className) => !className.startsWith("gjs")) || []
    );
  };

  // 🚀 FIXED: selection changes only read the element's own classes (cheap,
  // synchronous). The full stylesheet scan is handled by the cached refresh
  // lifecycle above, so selecting around the canvas never blocks the UI.
  //
  // The state is only written when the class list CONTENT actually changed.
  // getELClasses() always returns a fresh array, so writing it unconditionally
  // produced a new reference on EVERY selection - which re-rendered this
  // component and fed <Choices> a new keywords prop, whose effects then
  // re-ran getCachedComponentRules() (a full editor.getCss() + CSS parse)
  // synchronously on the selection path. That was the real selection lag
  // while this panel was open.
  useEffect(() => {
    if (!editor) return;

    // Fast synchronous UI update
    if (!selectedEl?.currentEl) {
      setClassesKeywords((prev) => (prev.length ? [] : prev));
      setSelector("");
      return;
    }

    const nextClasses = getELClasses() || [];
    setClassesKeywords((prev) =>
      prev.length === nextClasses.length &&
      prev.every((cls, i) => cls === nextClasses[i])
        ? prev
        : nextClasses,
    );
  }, [selectedEl, editor]);

  return (
    <section className="mt-3 flex flex-col gap-3 p-1 bg-surface-secondary rounded-lg ">
      <section className="flex gap-2" inf-tokens-container="true">
        <Select
          value={value}
          closeAfterPressEnter={false}
          className={`${!Boolean(selectedEl?.currentEl) ? "pointer-events-none " : ""} bg-surface-tertiary`}
          onInput={(val) => setvalue(val)}
          onEnterPress={(val) => addClass(val)}
          onItemClicked={(val) => addClass(val)}
          placeholder="Class name"
          keywords={allStyleSheetClasses}
        />

        <SmallButton
          className="shrink-0 bg-surface-tertiary"
          onClick={() => addClass(value)}
        >
          {Icons.plus("#fff")}
        </SmallButton>
      </section>

      {classesKeywrods?.[0] ? (
        <section className="overflow-hidden">
          <Choices
            keywords={classesKeywrods}
            className="flex-wrap flex-center bg-surface-tertiary"
            onCloseClick={(ev, keyword) => {
              removeClass(keyword);
              editor.trigger(InfinitelyEvents.ruleTitle.update, keyword);
              editor.refresh({ tools: true });
              editor.Canvas.refresh({ all: true, spots: true });
            }}
            enableSelecting={true}
          />
        </section>
      ) : null}
    </section>
  );
});
// import { InfinitelyEvents } from "@/constants/infinitelyEvents";
// import { current_project_id, inf_class_name } from "@/constants/shared";
// import { currentElState, selectorState } from "@/helpers/atoms";
// import { infinitelyCallback } from "@/helpers/bridge";
// import { db } from "@/helpers/db";
// import { classesFinderWorker } from "@/helpers/defineWorkers";
// import { getProjectSettings } from "@/helpers/functions";
// import { Icons } from "@/components/Icons/Icons";
// import { Choices } from "@/components/Editor/Protos/Choices";
// import { Select } from "@/components/Editor/Protos/Select";
// import { SmallButton } from "@/components/Editor/Protos/SmallButton";
// import { useEditorMaybe } from "@grapesjs/react";
// import React, {
//   memo,
//   useEffect,
//   useLayoutEffect,
//   useMemo,
//   useState,
// } from "react";
// import { useRecoilState, useRecoilValue } from "recoil";

// export const SelectClass = memo(() => {
//   const editor = useEditorMaybe();
//   const projectId = +localStorage.getItem(current_project_id);
//   const [selector, setSelector] = useRecoilState(selectorState);
//   const selectedEl = useRecoilValue(currentElState);
//   const [value, setvalue] = useState("");
//   const [classesKeywrods, setClassesKeywords] = useState([]);
//   const [allStyleSheetClasses, setAllStyleSheetClasses] = useState([
//     "__inf_loading__",
//   ]);
//   const [selectedClassName, setSelectedClassName] = useState({
//     className: "bg-surface-secondary",
//     index: null,
//   });

//   useEffect(() => {
//     if (!editor) return;
//     const cb = () => {
//       // console.log("selector setted");

//       setSelector("");
//     };
//     editor.on("component:selected", cb);

//     return () => {
//       editor.off("component:selected", cb);
//     };
//   }, [editor]);

//   useLayoutEffect(() => {
//     if (!editor) return;
//     if (!selectedEl.currentEl) {
//       // setAllStyleSheetClasses([]);
//       // return;
//     } else {
//       // setAllStyleSheetClasses['__inf_loading__']
//     }
//     getClassFromInlineWorker();
//   }, [editor, selectedEl]);

//   useEffect(() => {
//     if (!editor) return;
//     const selected = editor.getSelected();
//     if (!selected) return;
//     const callback = () => {
//       console.log("undo");
//       setClassesKeywords(getELClasses());
//     };

//     // const callbackRedo = () => {
//     //   console.log("redo");
//     //   setClassesKeywords(getELClasses());
//     // };

//     // Listen for the undo command
//     editor.on("command:run:core:undo", callback);
//     selected.on("change:attributes", callback);
//     // Listen for the redo command
//     editor.on("command:run:core:redo", callback);

//     return () => {
//       editor.off("command:run:core:redo", callback);
//       editor.off("command:run:core:undo", callback);
//       selected.off("change:attributes", callback);
//       // editor.off("undo", callback);
//     };
//   }, [editor]);

//   const addClass = (classNameKeyword = "") => {
//     const newArr = [...classesKeywrods, classNameKeyword];
//     setClassesKeywords(Array.from(new Set(newArr)));
//     editor.getSelected().addClass(newArr);
//     setvalue(new String(""));
//     // editor.getSelected().view.render();
//     // console..lgo('mohammed')
//   };

//   const removeClass = (classNameKeyword = "") => {
//     const selected = editor.getSelected();
//     selected.removeClass([classNameKeyword]);
//     // if (`.${classNameKeyword}` == selector.toString()) {
//     //   setSelector(new String(""));
//     // }
//     setSelector(new String(""));
//     const infClassName = selected.getAttributes()[inf_class_name];
//     if (infClassName == classNameKeyword) {
//       selected.removeAttributes([inf_class_name]);
//     }
//     setClassesKeywords(getELClasses());
//     // preventSelectNavigation(editor , selected)
//   };

//   const getELClasses = () => {
//     if(!editor) return
//     return (
//       editor
//         .getSelected()
//         ?.getClasses()
//         ?.filter((className) => !className.startsWith("gjs")) || []
//     );
//   };

//   const getAllStyleSheetClasses = async () => {
//     //   const myLol = 'myLol'
//     //  console.log(eval(` console.log(myLol)`));

//     const per1 = performance.now();
//     console.log(per1);
//     const calssRgx = /(?<!\/\*.*)\.[a-zA-Z_][a-zA-Z0-9_-]*(?=[,{\s:])/gi; ///(?<=\s|^)\.[a-zA-Z_][a-zA-Z0-9_-]*(?=\s*{)/g;
//     const commentRgx = /\/\*[\s\S]*?\*\//g;
//     const prjectData = await await db.projects.get(projectId);
//     const cssLibsClasses = await (
//       (await Promise.all(
//         [...prjectData.cssLibs].map(async (lib) => await lib.file.text()),
//       )) || []
//     )
//       .join("\n")
//       .replaceAll(commentRgx, "")
//       .match(calssRgx);

//     const editorClasses =
//       editor
//         .getCss({ clearStyles: false, keepUnusedStyles: true })
//         .replaceAll(commentRgx, "")
//         .match(calssRgx) || [];

//     const inlineStyles = [
//       ...(editor?.Canvas?.getDocument?.()?.querySelectorAll?.("style") || []),
//     ]
//       .map((styleEl) => styleEl.innerHTML)
//       .join("\n")
//       .replaceAll(commentRgx, "")
//       .match(calssRgx);

//     const allClasses = [
//       ...new Set([
//         ...(cssLibsClasses || []),
//         ...(editorClasses || []),
//         ...(inlineStyles || []),
//       ]),
//     ].sort();

//     const per2 = performance.now();
//     console.log(per2);
//     // console.log("Classes : ", allClasses);
//     const classes =
//       allClasses.map((className) => className.replace(".", "")) || [];
//     self.postMessage({ command: "classes", props: { classes } });
//     return classes;
//   };

//   const getClassFromInlineWorker = () => {
//     // const { worker, revoker } = inlineWorker(() => {}, {
//     //   editorCss: editor.getCss({ clearStyles: false, keepUnusedStyles: true }),
//     //   inlineStylesInner: [
//     //     ...(editor?.Canvas?.getDocument?.()?.querySelectorAll?.("style") || []),
//     //   ],
//     // });

//     classesFinderWorker.postMessage({
//       command: "getAllStyleSheetClasses",
//       props: {
//         projectId,
//         editorCss: editor.getCss({
//           keepUnusedStyles: true,
//           clearStyles: false,
//           onlyMatched: false,
//           avoidProtected: true,
//         }),
//         projectSettings: getProjectSettings().projectSettings,
//         // inlineStylesInners: [
//         //   ...(editor?.Canvas?.getBody?.()?.querySelectorAll?.("style") || []),
//         // ].map((styleEl) => styleEl.innerHTML),
//       },
//     });
//     console.log(
//       "postting message",
//       //  parse(editor.getCss({
//       //     keepUnusedStyles: true,
//       //   })).stylesheet.rules
//     );
//   };
//   // const getSh

//   useMemo(() => {
//     if (!editor) return;
//     setClassesKeywords(getELClasses());
//     // setAllStyleSheetClasses(
//     //   editor
//     //     .getCss({ clearStyles: false, keepUnusedStyles: true })
//     //     .match(/\.\w+/gi)
//     //     ?.map((className) => className.replace(".", "")) || []
//     // );
//   }, [editor]);

//   useMemo(() => {
//     if (!editor) return;

//     let newClasses = null;
//     //fire when select component or when editor is ready
//     const callback = (ev) => {
//       const { command, props } = ev.data;

//       if (command === "classes-chunks" && props.classes) {
//         console.log('classes chunks: ' , props.classes);

//         infinitelyCallback(() => {
//           newClasses = props.classes;
//           setAllStyleSheetClasses((prev) => [
//             ...new Set([...prev, ...props.classes]),
//           ]);
//         }, 10);
//       }

//       if (command === "end-classes-chunks") {
//         infinitelyCallback(() => {
//           if (!newClasses) {
//             setAllStyleSheetClasses([]);
//           }
//           //  else {
//           //   setAllStyleSheetClasses((prev) => [
//           //     ...new Set(
//           //       [...prev, ...props.classes].filter(
//           //         (c) => c !== "__inf_loading__",
//           //       ),
//           //     ),
//           //   ]);
//           // }
//         }, 10);
//       }
//     };

//     classesFinderWorker.addEventListener("message", callback);
//     return () => classesFinderWorker.removeEventListener("message", callback);
//   }, [editor]);

//   useMemo(() => {
//     if (!selectedEl || !selectedEl.currentEl) {
//       setClassesKeywords(getELClasses());
//       setSelector("");
//       return;
//     }
//     setClassesKeywords(getELClasses());
//     console.log("select is rerendered");

//     // setSelector("");
//   }, [selectedEl]);

//   return (
//     <section className="mt-3 flex flex-col gap-3 p-1 bg-surface-secondary rounded-lg">
//       <section className="flex gap-2" inf-tokens-container="true">
//         <Select
//           value={value}
//           closeAfterPressEnter={false}
//           className={`${!Boolean(selectedEl.currentEl) ? "pointer-events-none " : ""} bg-surface-tertiary`}
//           onInput={(value) => {
//             // console.log("log classes : ", editor.getCss().match(/\.\w+/gi));
//             // console.log("log classes css: ", editor.getCss());

//             setvalue(value);
//           }}
//           onEnterPress={(value) => {
//             // console.log("valuevalue : ", value);

//             addClass(value);
//           }}
//           onItemClicked={(value) => {
//             // setvalue(value);
//             addClass(value);
//           }}
//           placeholder="Class name"
//           keywords={allStyleSheetClasses}
//         />

//         <SmallButton
//           className="shrink-0 bg-surface-tertiary"
//           onClick={(ev) => {
//             addClass(value);
//           }}
//         >
//           {Icons.plus("#fff")}
//         </SmallButton>
//       </section>

//       {classesKeywrods?.[0] ? (
//         <section>
//           <Choices
//             keywords={classesKeywrods}
//             className="flex-wrap flex-center bg-surface-tertiary"
//             onCloseClick={(ev, keyword) => {
//               removeClass(keyword);
//               editor.trigger(InfinitelyEvents.ruleTitle.update, keyword);
//             }}
//             onActive={({ keyword, index }) => {
//               console.log("keeeeyword : ", keyword, "active");
//               // setSelector(keyword ? `.${keyword}` : null);
//             }}
//             onUnActive={({ keyword, index }) => {
//               console.log("keeeeyword : ", keyword, "unActive");
//               // setSelector(new String(""));
//             }}
//             enableSelecting={true}
//           />
//         </section>
//       ) : null}
//     </section>
//   );
// });
