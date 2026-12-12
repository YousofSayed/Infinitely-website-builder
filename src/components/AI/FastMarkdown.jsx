import React, { memo, useEffect, useRef } from "react";
import { marked } from "marked";
import { markedHighlight } from "marked-highlight";
import hljs from "highlight.js";
import DOMPurify from "dompurify";

// Import a VS Code-like dark theme
import "highlight.js/styles/github-dark.css";
import { detectDir } from "@/helpers/functions";
import { isString } from "lodash";
import Markdown from "react-markdown";

// 1. Configure Marked + Highlight.js (Runs once on load)
marked.use(
  markedHighlight({
    langPrefix: "hljs language-",
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : "plaintext";
      return hljs.highlight(code, { language }).value;
    },
  }),
);

marked.setOptions({
  breaks: true, // Converts single line breaks to <br> (crucial for AI chat)
  gfm: true, // GitHub Flavored Markdown (tables, strikethrough, etc.)
});

// 2. The Lightning-Fast Component
const FastMarkdown = memo(function FastMarkdown({ content, isUser }) {
  const containerRef = useRef(null);

  // Parse to HTML string and sanitize (Takes < 1 millisecond)
  const rawHtml = marked.parse(
    isString(content) ? content : JSON.stringify(content) || "",
  );
  const cleanHtml = DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ["target"], // Allow target="_blank" on links
  });

  // 3. Attach click handlers to code blocks for "Copy" functionality
  useEffect(() => {
    if (!containerRef.current) return;

    const handleCopy = (e) => {
      const btn = e.target.closest(".copy-btn");
      if (!btn) return;

      const codeBlock = btn.parentElement.querySelector("code");
      if (codeBlock) {
        navigator.clipboard.writeText(codeBlock.innerText);
        btn.innerText = "Copied!";
        setTimeout(() => (btn.innerText = "Copy"), 2000);
      }
    };

    containerRef.current.addEventListener("click", handleCopy);

    // Inject copy buttons into code blocks
    const preBlocks = containerRef.current.querySelectorAll("pre");
    preBlocks.forEach((pre) => {
      if (!pre.querySelector(".copy-btn")) {
        const btn = document.createElement("button");
        btn.className = "copy-btn";
        btn.innerText = "Copy";
        pre.style.position = "relative";
        btn.style.cssText =
          "position:absolute;top:8px;right:8px;background:#333;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:11px;cursor:pointer;opacity:0.7;";
        pre.appendChild(btn);
      }
    });

    return () => containerRef.current?.removeEventListener("click", handleCopy);
  }, [cleanHtml]);

  return (
    <div
      ref={containerRef}
      style={{ direction:detectDir(content) }}
      // Use Tailwind's prose if you have it, otherwise use the custom CSS below
      className={`markdown-body my-2 w-full flex flex-col   overflow-x-hidden    ${isUser ? "text-white" : "text-slate-200"}`}
      dangerouslySetInnerHTML={{ __html: cleanHtml }}
    />
    // <div
    //   ref={containerRef}
    //   style={{ direction: detectDir(content) }}
    //   className={`markdown-body my-2 w-full min-w-0 max-w-full box-border overflow-x-hidden ${
    //     isUser ? "text-white" : "text-slate-200"
    //   }`}
    //   dangerouslySetInnerHTML={{ __html: cleanHtml }}
    // />
  );
});

export default FastMarkdown;

// import React, { memo, useState, useCallback } from "react";
// import ReactMarkdown from "react-markdown";
// import remarkGfm from "remark-gfm";
// import remarkBreaks from "remark-breaks";
// import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
// import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
// import { isString } from "lodash";
// import { detectDir } from "@/helpers/functions";

// const CodeBlock = memo(({ className, children }) => {
//   const [copied, setCopied] = useState(false);

//   const match = /language-(\w+)/.exec(className || "");
//   const codeString = String(children).replace(/\n$/, "");
//   const isBlock = Boolean(match) || codeString.includes("\n");

//   const handleCopy = useCallback(async () => {
//     await navigator.clipboard.writeText(codeString);
//     setCopied(true);
//     setTimeout(() => setCopied(false), 2000);
//   }, [codeString]);

//   if (!isBlock) {
//     return (
//       <code
//         className={className}
//         style={{
//           overflowWrap: "anywhere",
//           wordBreak: "break-word",
//         }}
//       >
//         {children}
//       </code>
//     );
//   }

//   return (
//     <div
//       style={{
//         width: "100%",
//         minWidth: 0,
//         maxWidth: "100%",
//         position: "relative",
//         marginBottom: "1rem",
//       }}
//     >
//       <button
//         onClick={handleCopy}
//         style={{
//           position: "absolute",
//           top: 8,
//           right: 8,
//           zIndex: 10,
//           background: "#333",
//           color: "#fff",
//           border: 0,
//           padding: "4px 8px",
//           borderRadius: 4,
//           fontSize: 11,
//           cursor: "pointer",
//         }}
//       >
//         {copied ? "Copied!" : "Copy"}
//       </button>

//       <SyntaxHighlighter
//         style={vscDarkPlus}
//         language={match?.[1] || "text"}
//         PreTag="pre"
//         customStyle={{
//           width: "100%",
//           maxWidth: "100%",
//           minWidth: 0,
//           boxSizing: "border-box",
//           overflowX: "auto",
//           margin: 0,
//           borderRadius: "0.375rem",
//         }}
//       >
//         {codeString}
//       </SyntaxHighlighter>
//     </div>
//   );
// });

// const FastMarkdown = memo(function FastMarkdown({ content, isUser }) {
//   const parsedContent = isString(content)
//     ? content
//     : JSON.stringify(content) || "";

//   return (
//     <div
//       dir={detectDir(parsedContent)}
//       className={`markdown-body my-2 w-full min-w-0 max-w-full flex flex-col ${
//         isUser ? "text-white" : "text-slate-200"
//       }`}
//       style={{
//         width: "100%",
//         minWidth: 0,
//         maxWidth: "100%",
//         boxSizing: "border-box",
//       }}
//     >
//       <ReactMarkdown
//         remarkPlugins={[remarkGfm, remarkBreaks]}
//         components={{
//           // IMPORTANT: Remove ReactMarkdown's outer <pre>.
//           pre({ children }) {
//             return <>{children}</>;
//           },

//           code(props) {
//             return <CodeBlock {...props} />;
//           },
//         }}
//       >
//         {parsedContent}
//       </ReactMarkdown>
//     </div>
//   );
// });

// export default FastMarkdown;
