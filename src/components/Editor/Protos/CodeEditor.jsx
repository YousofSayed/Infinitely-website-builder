import {
  codeEditorScripts,
  current_page_id,
  current_project_id,
  global_types,
} from "@/constants/shared";
import libSource from "@/types/code_editor/main?raw";
import wp_query_args_types from "@/types/code_editor/wp_query_args?raw";
import {
  defineRoot,
  doGlobalType,
  getProjectRoot,
  hasExportDefault,
  infinitelyCallback,
  needsWrapping,
  wrapModule,
} from "@/helpers/bridge";
import { random, uniqueID } from "@/helpers/cocktail";
import {
  detectDir,
  doInWordpress,
  getProjectData,
  isWordpress,
} from "@/helpers/functions";
import { opfs } from "@/helpers/initOpfs";
import {
  registerCodeEditor,
  unregisterCodeEditor,
} from "@/desktop/mcpCodeEditorRegistry";
import { useCmdsContext } from "@/hooks/useCmdsContext";
import { useWpTokens } from "@/queries/wp.queries";
import { Loader } from "@/components/Loader";
import { Editor } from "@monaco-editor/react";
import React, { useEffect, useRef, useState } from "react";
import { isArray } from "lodash";

// ✅ GLOBAL VARIABLES (Outside component to survive unmounts/remounts)
if (typeof window !== "undefined") {
  window.__wpTokens = window.__wpTokens || [];
  window.__wpTokenProviderRegistered =
    window.__wpTokenProviderRegistered || false;
}

const getMonacoOverflowContainer = () => {
  if (window.__monacoOverflowContainer) return window.__monacoOverflowContainer;

  const node = document.createElement("div");
  node.classList.add("monaco-editor");
  // node.classList.add("inf-monaco-overflow-container");

  node.style.position = "fixed";
  node.style.top = "0";
  node.style.left = "0";
  node.style.zIndex = "99999";

  document.body.appendChild(node);
  window.__monacoOverflowContainer = node;
  return node;
};

// ─────────────────────────────────────────────────────────────
// 🌐 RTL SUPPORT
// Monaco has no native RTL option, so we flip the direction of the
// rendered lines with CSS, keyed off a data attribute that we set on
// the editor's root DOM node from detectDir(editor.getValue()).
// ─────────────────────────────────────────────────────────────
const DIR_ATTR = "data-inf-dir";
const RTL_STYLE_ID = "inf-monaco-rtl-styles";
const RTL_PAD_GAP_PX = 14; // breathing room between the text and the right edge
const RTL_CSS = `
.monaco-editor[${DIR_ATTR}="rtl"] .view-lines .view-line {
  direction: rtl !important;
  text-align: right !important;
  box-sizing: border-box !important;
  padding-right: var(--inf-rtl-pad, 24px) !important;
}
`;

// Code languages never switch to RTL: Arabic text inside HTML / JS / CSS
// strings, comments or markup must not flip the whole editor. Only "prose"
// models (plaintext, markdown, ...) follow detectDir. Pass the `allowRtl`
// prop to override: true = always detect, false = never flip.
const RTL_BLOCKED_LANGUAGES = new Set([
  "html",
  "javascript",
  "typescript",
  "css",
  "scss",
  "less",
  "json",
  "jsonc",
  "xml",
  "php",
  "handlebars",
]);

// detectDir may return "rtl" / "ltr" (any casing). Anything else = ltr.
const normalizeDir = (value) =>
  String(value ?? "").toLowerCase() === "rtl" ? "rtl" : "ltr";

// The editor is created with useShadowDOM: true, so page-level CSS can't
// reach the lines. Inject the stylesheet into whichever root the editor
// actually lives in (ShadowRoot if there is one, document.head otherwise).
const ensureRtlStyles = (editor) => {
  const node = editor?.getDomNode?.();
  if (!node) return;

  const root = node.getRootNode?.();
  const host =
    typeof ShadowRoot !== "undefined" && root instanceof ShadowRoot
      ? root
      : document.head;

  // Create the <style> once, but ALWAYS keep its content up to date: an older
  // copy of this stylesheet can survive hot reloads in <head> / the shadow root
  // and would otherwise silently win (e.g. missing the padding rule).
  let style = host.querySelector(`#${RTL_STYLE_ID}`);
  if (!style) {
    style = document.createElement("style");
    style.id = RTL_STYLE_ID;
    host.appendChild(style);
  }
  if (style.textContent !== RTL_CSS) style.textContent = RTL_CSS;
};

export const CodeEditor = ({
  props,
  extraLibs = "",
  toFormateValue = "",
  isTemplateEngine = false,
  allowCmdsContext = false,
  allowRestAPIModelsContext = false,
  showEditorState,
  allowExtraLibs = true,
  allowRtl, // undefined = auto (code languages stay LTR) | true | false
  mcpEditorId,
  mcpEditorLabel,
  mcpEditorSave,
}) => {
  const monacoRef = useRef();
  const editorRef = useRef();
  const mcpEditorIdRef = useRef(null);
  const dirTimerRef = useRef(null);
  const lastDirRef = useRef(null);
  const caretObserverRef = useRef(null);
  const [cmdsContext, setCmdsContext] = useCmdsContext();
  const [fileName, setFileName] = useState(uniqueID() + random(1000000));

  const { data: tokensRes } = useWpTokens();

  // 🌐 Right-side padding for RTL lines = vertical scrollbar width + a gap,
  // so Arabic text never touches / sits under the scrollbar.
  const getRtlPad = () =>
    (props?.options?.scrollbar?.verticalScrollbarSize ?? 10) +
    RTL_PAD_GAP_PX;

  // 🌐 Monaco always draws the caret of an EMPTY line at x = 0 (there is no
  // text to measure), which is the LEFT edge. In RTL mode we move it to the
  // right edge (minus the padding). Non-empty lines are measured by Monaco
  // itself and are already correct.
  const syncEmptyLineCarets = (editor, forceReset = false) => {
    const model = editor?.getModel?.();
    const layer = editor?.getDomNode?.()?.querySelector(".cursors-layer");
    if (!model || !layer) return;

    const isRtl = lastDirRef.current === "rtl";
    if (!isRtl && !forceReset) return;

    const selections = editor.getSelections() || [];
    const carets = layer.querySelectorAll(".cursor");
    const layout = editor.getLayoutInfo();
    const lineWidth = Math.max(layout.contentWidth, editor.getScrollWidth());

    carets.forEach((el, i) => {
      const sel = selections[i];
      if (!sel || model.getLineLength(sel.positionLineNumber) !== 0) return;

      const left = isRtl
        ? Math.max(0, lineWidth - getRtlPad() - (el.offsetWidth || 2))
        : 0;
      const value = `${left}px`;
      if (el.style.left !== value) el.style.left = value;
    });
  };

  // 🌐 Monaco rewrites the caret position on its own render cycle, so watch
  // the cursors layer and re-apply our fix right after it (before paint).
  const attachCaretObserver = (editor) => {
    const layer = editor.getDomNode()?.querySelector(".cursors-layer");
    if (!layer) return;

    caretObserverRef.current?.disconnect();
    const observer = new MutationObserver(() => syncEmptyLineCarets(editor));
    observer.observe(layer, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    caretObserverRef.current = observer;
  };

  // 🌐 Final direction for this editor: language rules first, then detectDir
  const resolveDir = (editor) => {
    if (allowRtl === false) return "ltr";

    const language = editor.getModel()?.getLanguageId?.();
    if (allowRtl !== true && RTL_BLOCKED_LANGUAGES.has(language)) return "ltr";

    return normalizeDir(detectDir(editor.getValue()));
  };

  // 🌐 Detect direction from the editor content and apply it
  const applyDirection = (editor) => {
    if (!editor || !editor.getModel?.()) return;

    const dir = resolveDir(editor);
    if (lastDirRef.current === dir) return; // nothing changed
    lastDirRef.current = dir;

    ensureRtlStyles(editor);
    const node = editor.getDomNode();
    node?.setAttribute(DIR_ATTR, dir);
    node?.style.setProperty("--inf-rtl-pad", `${getRtlPad()}px`);

    // With monospace optimizations ON, Monaco computes the caret/selection
    // x-position as column * charWidth, which is wrong for RTL text.
    // Turning them OFF makes Monaco measure the real DOM positions instead.
    editor.updateOptions({ disableMonospaceOptimizations: dir === "rtl" });

    requestAnimationFrame(() => {
      editor.layout();
      editor.render(true);
      syncEmptyLineCarets(editor, true);
    });
  };

  // 🌐 Debounced version for typing (detectDir runs over the whole value)
  const scheduleDirectionUpdate = (editor) => {
    clearTimeout(dirTimerRef.current);
    dirTimerRef.current = setTimeout(() => applyDirection(editor), 150);
  };

  useEffect(() => {
    return () => {
      clearTimeout(dirTimerRef.current);
      caretObserverRef.current?.disconnect();
      if (mcpEditorIdRef.current) {
        unregisterCodeEditor(mcpEditorIdRef.current);
        mcpEditorIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const editor = editorRef.current;

      if (!editor) return;

      requestAnimationFrame(() => {
        editor.layout();

        const fullscreenElement = document.fullscreenElement;
        const editorNode = editor.getDomNode();

        if (
          fullscreenElement &&
          editorNode &&
          fullscreenElement.contains(editorNode)
        ) {
          editor.focus();
        }
      });
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  // ❌ DELETED: const wpTokensRef = useRef([]);

  useEffect(() => {
    if (tokensRes?.success) {
      // ✅ UPDATE GLOBAL VARIABLE INSTEAD OF LOCAL REF
      window.__wpTokens = Object.values(tokensRes.groups ?? {})
        .flatMap((group) => group?.tokens ?? [])
        .flat()
        .filter(Boolean);
    }
  }, [tokensRes]);

  // 🔥 Add hover tooltip to Monaco suggestions
  //   useEffect(() => {
  //     const observer = new MutationObserver((mutations) => {
  //       for (const mutation of mutations) {
  //         for (const node of mutation.addedNodes) {
  //           if (node.nodeType !== 1) continue;

  //           // Target Monaco's suggest widget rows
  //           const rows = node.querySelectorAll?.(".monaco-list-row");
  //           if (!rows?.length) continue;

  //           rows.forEach((row) => {
  //             // Extract the full insert text from the row's data
  //             const index = row.getAttribute("data-index");
  //             if (index === null) return;

  //             // Get the suggestion item's text content
  //             const labelEl = row.querySelector(".label-name");
  //             const currentText = labelEl?.textContent || "";

  //             // Check if we already added a tooltip
  //             if (row.getAttribute("data-inf-tooltip")) return;
  //             row.setAttribute("data-inf-tooltip", "true");

  //             // Find the full token from our global tokens list
  //             const fullToken = (window.__wpTokens || []).find(
  //               (t) =>
  //                 t.key.endsWith(currentText.replace("…", "")) ||
  //                 currentText.includes(t.key.split(".").pop()),
  //             );

  //             if (fullToken) {
  //               // ✅ Native browser tooltip on hover
  //               row.setAttribute(
  //                 "title",
  //                 `${fullToken.key}\nType: ${fullToken.type}\nValue: ${fullToken.live_value ?? "null"}`,
  //               );
  //               row.style.whiteSpace = "normal";
  //             }
  //           });
  //         }
  //       }
  //     });

  //     // Observe the Monaco overflow container where suggestions render
  //     const checkContainer = () => {
  //       const container = window.__monacoOverflowContainer || document.body;
  //       observer.observe(container, { childList: true, subtree: true });
  //     };

  //     // Wait for Monaco to be ready
  //     if (window.__monacoOverflowContainer) {
  //       checkContainer();
  //     } else {
  //       setTimeout(checkContainer, 500);
  //     }

  //     return () => observer.disconnect();
  //   }, []);

  //   useEffect(() => {
  //   const styleId = 'inf-monaco-tooltip-styles';
  //   if (document.getElementById(styleId)) return;

  //   const style = document.createElement('style');
  //   style.id = styleId;
  //   style.textContent = `
  //     /* Native tooltip styling */
  //     .monaco-editor .suggest-widget .monaco-list-row[title] {
  //       cursor: help !important;
  //     }

  //     /* Make the suggest details panel (Ctrl+Space) wider and always visible */
  //     .monaco-editor .suggest-widget .suggest-details {
  //       min-width: 350px !important;
  //       max-width: 500px !important;
  //       max-height: 300px !important;
  //     }

  //     /* Make the main list wider */
  //     .monaco-editor .suggest-widget {
  //       min-width: 320px !important;
  //     }

  //     /* Allow label text to wrap if needed */
  //     .monaco-editor .suggest-widget .monaco-list-row .contents .main {
  //       overflow: visible !important;
  //     }

  //     /* Style the preview ghost text */
  //     .monaco-editor .suggest-widget .monaco-list-row .suggest-preview {
  //       opacity: 0.5 !important;
  //       font-style: italic !important;
  //     }

  //     /* Better details panel content */
  //     .monaco-editor .suggest-widget .suggest-details .markdown-docs {
  //       padding: 12px !important;
  //       font-size: 13px !important;
  //       line-height: 1.6 !important;
  //     }

  //     .monaco-editor .suggest-widget .suggest-details .markdown-docs code {
  //       background: rgba(255,255,255,0.08) !important;
  //       padding: 2px 6px !important;
  //       border-radius: 4px !important;
  //       font-size: 12px !important;
  //       word-break: break-all !important;
  //     }
  //   `;
  //   document.head.appendChild(style);
  //   return () => document.getElementById(styleId)?.remove();
  // }, []);

  const registerWpTokenProvider = (monaco) => {
    if (window.__wpTokenProviderRegistered) return;
    window.__wpTokenProviderRegistered = true;

    const wpTokenProvider = {
      // 🔥 Trigger on {, ., and [ so it pops up when drilling into objects/arrays
      triggerCharacters: ["{", ".", "["],
      provideCompletionItems: (model, position) => {
        const lineText = model.getLineContent(position.lineNumber);
        const textBeforeCursor = lineText.substring(0, position.column - 1);

        // 🔥 STRICT MATCH: Only trigger if we are inside {{ ... }}
        // Matches {{ followed by optional spaces, then alphanumeric, dots, hyphens, brackets
        const openMatch = textBeforeCursor.match(
          /\{\{\s*([a-zA-Z0-9_.\-\[\]]*)$/,
        );

        if (!openMatch) {
          return { suggestions: [] }; // Not inside {{ }}, return nothing
        }

        const query = openMatch[1];
        const currentTokens = window.__wpTokens || [];

        // Filter tokens based on the exact keyword being typed
        const filtered = currentTokens.filter((t) =>
          t.key.toLowerCase().includes(query.toLowerCase()),
        );

        const suggestions = filtered.map((token) => {
          // 🔥 Map token type to Monaco CompletionItemKind for proper icons
          let kind = monaco.languages.CompletionItemKind.Variable;
          let typeLabel = "String";

          switch (token.type) {
            case "array":
              kind = monaco.languages.CompletionItemKind.Enum; // List icon
              typeLabel = "Array";
              break;
            case "boolean":
              kind = monaco.languages.CompletionItemKind.Keyword;
              typeLabel = "Boolean";
              break;
            case "integer":
            case "float":
              kind = monaco.languages.CompletionItemKind.Value; // Number icon
              typeLabel = "Number";
              break;
            case "null":
              kind = monaco.languages.CompletionItemKind.Unit;
              typeLabel = "Null";
              break;
            default:
              typeLabel = "String";
          }

          // Truncate long live values for the UI
          const liveValue =
            token.live_value !== null && token.live_value !== undefined
              ? String(token.live_value).substring(0, 60)
              : "null";

          return {
            // 🔥 Rich Label: Shows key, type, and resolve status inline
            label: {
              label: token.key,
              detail: ` (${typeLabel})`, // Shows right next to the key
              description: token.resolves ? "✅" : "❌", // Shows on the far right
            },
            kind: kind,
            detail: token.label, // Human readable name in the side panel
            documentation: {
              // 🔥 Markdown documentation popup
              value: [
                `**${token.label}**`,
                `---`,
                `**Type:** \`${token.type}\``,
                `**Live Value:** \`${liveValue}\``,
                `**Resolves:** ${token.resolves ? "Yes ✅" : "No ❌"}`,
                token.count !== undefined ? `**Items:** ${token.count}` : "",
              ]
                .filter(Boolean)
                .join("\n\n"),
              isTrusted: true, // Allows markdown rendering
            },
            insertText: token.key,
            range: {
              startLineNumber: position.lineNumber,
              endLineNumber: position.lineNumber,
              startColumn: position.column - query.length,
              endColumn: position.column,
            },
            // 🔥 Smart sorting: exact matches first, then shorter keys, then alphabetical
            sortText: `${query.length === token.key.length ? "0" : "1"}_${String(token.key.length).padStart(4, "0")}_${token.key}`,
            filterText: token.key,
          };
        });

        return { suggestions };
      },
    };

    monaco.languages.registerCompletionItemProvider(
      "javascript",
      wpTokenProvider,
    );
    monaco.languages.registerCompletionItemProvider(
      "typescript",
      wpTokenProvider,
    );
    monaco.languages.registerCompletionItemProvider("html", wpTokenProvider);
  };

  /**
   * @type {import("@monaco-editor/react").OnMount}
   */
  const loadLibs = async (editor, monaco) => {
    console.log("condo : ", window.monacoLoaded, window.monacoNeedToLoad);
    if (!window.monacoTypesPathes) window.monacoTypesPathes = new Set();

    const currentPageName = localStorage.getItem(current_page_id);
    const projectData = await getProjectData();
    const restAPIModels = projectData.restAPIModels;

    registerWpTokenProvider(monaco);

    if (props.language === "javascript" || props.language === "typescript") {
      monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
        allowJs: true,
        checkJs: true,
        moduleResolution:
          monaco.languages.typescript.ModuleResolutionKind.NodeJs,
        module: monaco.languages.typescript.ModuleKind.CommonJS,
        target: monaco.languages.typescript.ScriptTarget.ES2020,
        // lib: ["es2020", "dom"],
      });

      // monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      //   noSemanticValidation: false,
      //   noSyntaxValidation: false,
      //   noSuggestionDiagnostics: false,
      // });

      const globalJs = await (
        await opfs.getFile(
          defineRoot(isWordpress() ? "global.js" : `global/global.js`),
        )
      ).text();

      const localJs = await (
        await opfs.getFile(
          defineRoot(isWordpress() ? "local.js" : `js/${currentPageName}.js`),
        )
      ).text();

      const devLibs = (
        await Promise.all(
          codeEditorScripts.map(async (url) => {
            const response = await fetch(url);
            return await response.text();
          }),
        )
      ).join("\n");

      if (isArray(projectData?.themes?.config)) {
        const themesNames = `type ThemesNames = ${projectData.themes.config.map((theme) => `"${theme.name}"`).join("|")}`;
        const themesModes = `type ThemesModes = ${projectData.themes.config
          .map((theme) => Object.keys(theme.modes).map((mode) => `"${mode}"`))
          .flat()
          .join("|")}`;
        const themesTypes = `\n${themesNames};\n${themesModes};\n`;

        console.log("themes types : ", themesTypes, devLibs);

        monaco.languages.typescript.javascriptDefaults.addExtraLib(
          themesTypes,
          "ts:filename/infinitely-themes.d.ts",
        );
      }

      const restModelsContext = restAPIModels
        .map((model) => `var ${model.varName} = ${model.response}`)
        .join("\n");

      console.log("restModelsContext :", restModelsContext);
      console.log("cmdsContext :", cmdsContext);

      const finalLibs = [
        devLibs,
        globalJs,
        localJs,
        extraLibs,
        allowRestAPIModelsContext && restModelsContext,
        allowCmdsContext && cmdsContext,
      ].filter(Boolean);

      console.log("finalLibs : ", finalLibs.join("\n\n"));

      allowExtraLibs &&
        monaco.languages.typescript.javascriptDefaults.addExtraLib(
          finalLibs.join("\n\n"),
          "ts:filename/infinitely.js",
        );

      setTimeout(async () => {
        for (const lib of [
          ...projectData.jsHeaderLibs,
          ...projectData.jsFooterLibs,
        ].filter((lib) => lib.typesPath)) {
          const libTypesHandles = await opfs.getAllFiles(
            defineRoot(lib.typesPath),
            { recursive: true },
          );
          const libs = new Set();

          for (const libTypeHandle of libTypesHandles) {
            if (window.monacoTypesPathes.has(libTypeHandle.path)) continue;
            window.monacoTypesPathes.add(libTypeHandle.path);

            let fileContent = await libTypeHandle.text();
            let typePath = libTypeHandle.path.replace(
              `${getProjectRoot(projectData.id)}/types`,
              "node_modules/@types",
            );

            typePath = typePath.replace(
              /node_modules\/@types\/([^/]+)\/node_modules\/\1\//g,
              "node_modules/$1/",
            );

            typePath = "file:///" + typePath.replace(/\\/g, "/");

            if (!typePath.includes("@types")) {
              typePath = typePath.replace(
                lib.nameWithoutExt,
                `${lib.nameWithoutExt}/@types`,
              );
            }

            const isNeedWrappingToModule = needsWrapping(fileContent);
            fileContent = isNeedWrappingToModule
              ? wrapModule(lib.nameWithoutExt, fileContent)
              : fileContent;

            monaco.languages.typescript.javascriptDefaults.addExtraLib(
              fileContent,
              typePath,
            );

            if (libTypeHandle.path.endsWith(".ts")) {
              const globalType = doGlobalType(
                lib.nameWithoutExt,
                lib.globalName,
                hasExportDefault(fileContent),
                fileContent,
              );
              if (libs.has(globalType)) continue;
              libs.add(globalType);

              monaco.languages.typescript.javascriptDefaults.addExtraLib(
                globalType,
                `file:///globals/${lib.nameWithoutExt}-global.d.ts`,
              );
            }
          }
        }
      }, 5);

      setTimeout(async () => {
        const libs = [...projectData.jsHeaderLibs, ...projectData.jsFooterLibs];

        for (const lib of libs) {
          const fileContent = await (
            await opfs.getFile(defineRoot(lib.path))
          ).text();
          monaco.languages.typescript.javascriptDefaults.addExtraLib(
            fileContent,
            `lolo.d.ts`,
          );
        }
      }, 5);

      setTimeout(async () => {
        for (const globalType of global_types) {
          const typesFiles = await opfs.getAllFiles(
            defineRoot(`types/${globalType.nameWithoutExt}`),
            { recursive: true },
          );

          for (const typeFile of typesFiles) {
            if (window.monacoTypesPathes.has(typeFile.path)) continue;
            let fileContent = await typeFile.text();
            window.monacoTypesPathes.add(typeFile.path);

            let typePath = typeFile.path.replace(
              `${getProjectRoot(projectData.id)}/types`,
              "node_modules/@types",
            );

            typePath = typePath.replace(
              /node_modules\/@types\/([^/]+)\/node_modules\/\1\//g,
              "node_modules/$1/",
            );

            typePath = "file:///" + typePath.replace(/\\/g, "/");

            if (!typePath.includes("@types")) {
              typePath = typePath.replace(
                globalType.nameWithoutExt,
                `${globalType.nameWithoutExt}/@types`,
              );
            }

            const isNeedWrappingToModule = needsWrapping(fileContent);
            fileContent = isNeedWrappingToModule
              ? wrapModule(globalType.nameWithoutExt, fileContent)
              : fileContent;

            monaco.languages.typescript.javascriptDefaults.addExtraLib(
              fileContent,
              typePath,
            );

            const globalTypeContent = doGlobalType(
              globalType.nameWithoutExt,
              globalType.globalName,
              hasExportDefault(fileContent),
            );
            monaco.languages.typescript.javascriptDefaults.addExtraLib(
              globalTypeContent,
              `file:///globals/${globalType.nameWithoutExt}-global.d.ts`,
            );
          }
        }
      }, 5);

      monaco.languages.typescript.javascriptDefaults.addExtraLib(
        libSource,
        "global.d.ts",
      );

      doInWordpress(() => {
        monaco.languages.typescript.javascriptDefaults.addExtraLib(
          wp_query_args_types,
          "wp_query_args.d.ts",
        );
      });

      monaco.languages.registerCompletionItemProvider("javascript", {
        triggerCharacters: ["t", " "],
        provideCompletionItems: function (model, position) {
          var word = model.getWordUntilPosition(position);
          var currentWord = word.word.toLowerCase();

          if (!currentWord.startsWith("t")) {
            return { suggestions: [] };
          }

          var range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };

          var suggestions = [
            {
              label: "trycatch",
              kind: monaco.languages.CompletionItemKind.Snippet,
              insertText: [
                "(()=>{",
                "try {",
                "\t${1:// Your code here}",
                "} catch (error) {",
                "\tconsole.error(error, 'error in this el:', );",
                "throw new Error({message: error.message, stack: error.stack});",
                "}",
                "})()",
              ].join("\n"),
              insertTextRules:
                monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              documentation: "Inserts a try...catch block for error handling",
              range: range,
            },
            {
              label: "asynctrycatch",
              kind: monaco.languages.CompletionItemKind.Snippet,
              insertText: [
                "(async()=>{",
                "try {",
                "\t${1:// Your code here}",
                "} catch (error) {",
                "\tconsole.error(error, 'error in this el:', $el);",
                "throw new Error({message: error.message, stack: error.stack});",
                "}",
                "})()",
              ].join("\n"),
              insertTextRules:
                monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              documentation:
                "Inserts async a try...catch block for error handling",
              range: range,
            },
          ];

          return { suggestions };
        },
      });

      window.monacoLoaded = true;
      window.monacoNeedToLoad = false;
    }
  };

  return (
    <section
      className="h-full rounded-md "
      inf-tokens-container="true"
    >
      <Editor
        path={`file:///${fileName}.jsx`}
        theme="vs-dark"
        className="rounded-[inherit]"
        height={"100%"}
        width={"100%"}
        saveViewState
        loading={<Loader />}
        
        {...props}
        onMount={async (editor, monaco) => {
          monacoRef.current = monaco;
          editorRef.current = editor;
          mcpEditorIdRef.current = registerCodeEditor({
            id:
              mcpEditorId ||
              props?.mcpEditorId ||
              props?.["data-mcp-editor"] ||
              "",
            label:
              mcpEditorLabel ||
              props?.["aria-label"] ||
              props?.language ||
              "Code editor",
            language: props?.language || "plaintext",
            getValue: () => editor.getValue(),
            setValue: (value) => editor.setValue(String(value ?? "")),
            save:
              mcpEditorSave || props?.mcpEditorSave
                ? (value) => (mcpEditorSave || props.mcpEditorSave)(value, editor)
                : undefined,
          });
          editor.focus();

          editor.onKeyDown((e) => {
            if (
              e.ctrlKey &&
              (e.keyCode === monaco.KeyCode.KeyZ ||
                e.keyCode === monaco.KeyCode.KeyY)
            ) {
              e.preventDefault();
            }
          });

          editor.onDidBlurEditorWidget((e) => {});

          // 🌐 RTL: detect on mount, then re-detect on content / model change
          attachCaretObserver(editor);
          applyDirection(editor);
          editor.onDidChangeModelContent(() => scheduleDirectionUpdate(editor));
          editor.onDidChangeModel(() => applyDirection(editor));
          editor.onDidChangeModelLanguage(() => applyDirection(editor));
          editor.onDidChangeCursorPosition(() =>
            requestAnimationFrame(() => syncEmptyLineCarets(editor)),
          );

          props?.onMount?.(editor);
          infinitelyCallback(async () => await loadLibs(editor, monaco));
        }}
        options={{
          suggest: {
            preview: true, // Shows ghost text of full completion
            showStatusBar: true, // Shows type info at bottom
            filterGraceful: true,
            snippetsPreventQuickSuggestions: false,
            showWords: false,
            maxVisibleSuggestions: 12,
          },
          autoClosingQuotes: true,
          autoClosingBrackets: true,
          automaticLayout: true,
          autoClosingOvertype: true,
          acceptSuggestionOnCommitCharacter: true,
          autoClosingComments: true,
          formatOnPaste: true,
          fixedOverflowWidgets: true,
          overflowWidgetsDomNode: getMonacoOverflowContainer(),
          useShadowDOM: true,
          quickSuggestions: true,
          tabCompletion: "on",
          dragAndDrop: true,
          formatOnType: false,
          gotoLocation: {
            multiple: "peek",
            multipleDefinitions: "peek",
            multipleTypeDefinitions: "peek",
            multipleDeclarations: "peek",
            multipleImplementations: "peek",
            multipleReferences: "peek",
          },
          largeFileOptimizations: true,
          defaultColorDecorators: true,
          padding: { top: 15, bottom: 15 },
          hover: { sticky: true },
          scrollbar: {
            horizontal: "auto",
            useShadows: false,
            verticalScrollbarSize: 10,
          },
          codeLens: true,
          bracketPairColorization: {
            enabled: true,
            independentColorPoolPerBracketType: true,
          },
          colorDecorators: true,
          cursorBlinking: "expand",
          cursorSmoothCaretAnimation: "explicit",
          fontVariations: true,
          scrollBeyondLastLine: false,
          renderLineHighlight: "none",
          inlineSuggest: { enabled: true },
          "semanticHighlighting.enabled": true,
          links: true,
          parameterHints: { enabled: true, cycle: true },
          mouseWheelZoom: true,
          fontSize: 20,
          minimap: { autohide: true, enabled: false },
          ...props.options,
        }}
      />
    </section>
  );
};