import {
  wp_get,
  wp_get_posts_with_inf_meta,
  wp_update_media,
  wp_update_media_files,
  wp_update_media_files_by_slugs,
  wp_upload_file,
  wp_upload_multiple_files,
} from "@/Apps/wordpress/functions";
import { tmp } from "@/constants/RestAPIEndpoints";
import { commentRgx } from "@/constants/rgxs";
import {
  buildScripts,
  buildWpHeaderScripts,
  buildWpScripts,
  buildWpStyles,
  DEV_PREVIEW_SCRIPT_DEFINITIONS,
  DEV_PREVIEW_SCRIPT_DEFINITIONS_BEFORE_HEADER_FOR_ALL,
  getExternalWpScriptConfigs,
  interactionId,
  interactionInstanceId,
  mainMotionId,
  MAX_FILE_SIZE,
  MAX_FILES_COUNT,
  MAX_UPLOAD_SIZE,
  motionId,
  motionInstanceId,
  preivewScripts,
  SCRIPT_DEFINITIONS_FOR_BUILD_AND_PREVIEW,
  SPLINE_VIEWER_CDN_URL,
} from "@/constants/shared";
import { db } from "@/helpers/db";
import { buildProject } from "@/helpers/exportProject";
import { opfs } from "@/helpers/initOpfs";
import { parse as parseCss, stringify as stringifyCss } from "css";
import {
  cloneDeep,
  flatMapDeep,
  isArray,
  isBoolean,
  isObject,
  isPlainObject,
  random,
  uniqueId,
} from "lodash";
import parseObjectLiteral from "object-literal-parse";
import serializeJavascript from "serialize-javascript";
import { parse as parseJsObjecFromAcorn } from "acorn";
import { parseDocument } from "htmlparser2";
import render from "dom-serializer";
import { decode, encode } from "he";

export const html = String.raw;
export const css = String.raw;

export function doDocument(content = "") {
  return html`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Document</title>
      </head>
      <body>
        ${content}
      </body>
    </html>
  `;
}

export const escapeHtmlAttribute = (value = "") =>
  String(value).replace(
    /&(?!(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);)|["<>]/gi,
    (char) => {
      const entities = {
        "&": "&amp;",
        '"': "&quot;",
        "<": "&lt;",
        ">": "&gt;",
      };

      return entities[char];
    },
  );

  export const decodeHtmlEntities = (value = "") => {
  const textarea = document.createElement("textarea");

  let result = String(value);

  // Decode repeatedly until all nested HTML entities are resolved.
  for (let i = 0; i < 10; i++) {
    textarea.innerHTML = result;

    const decoded = textarea.value;

    if (decoded === result) break;

    result = decoded;
  }

  return result;
};

export const decodeObjectHtmlEntities = (object) => {
  if (typeof object === "string") {
    return decodeHtmlEntities(object);
  }

  if (Array.isArray(object)) {
    return object.map(decodeObjectHtmlEntities);
  }

  if (object && typeof object === "object") {
    return Object.fromEntries(
      Object.entries(object).map(([key, value]) => [
        key,
        decodeObjectHtmlEntities(value),
      ]),
    );
  }

  return object;
};

export const decodeHtmlAttribute = (value = "") =>
  String(value).replace(
    /&(?:amp|quot|lt|gt);/g,
    (entity) =>
      ({
        "&amp;": "&",
        "&quot;": '"',
        "&lt;": "<",
        "&gt;": ">",
      })[entity],
  );

export const clearCommnets = (string = "") => {
  return string.replaceAll(commentRgx, "").trim();
};

/**
 *
 * @param {import('grapesjs').Editor} editor
 * @param {import('grapesjs').Component} cmp
 */
export function getAlpineContext(editor, cmp) {
  const wrapper = editor.getWrapper();
  console.log("cmp : ", cmp);

  function getElementType(selectorOrElement) {
    // Get the element (handle both selector string and element)
    const element =
      typeof selectorOrElement === "string"
        ? document.querySelector(selectorOrElement)
        : selectorOrElement;

    if (!element || !(element instanceof HTMLElement)) {
      return "Element not found or not an HTMLElement";
    }

    // Return the constructor name (e.g., HTMLBodyElement, HTMLDivElement)
    return element.constructor.name;
  }
  // const wrapperAttributes = Object.fromEntries(
  //   Object.entries(wrapper.getAttributes()).filter(([key, value]) =>
  //     key.startsWith(`x-`)
  //   )
  // );
  const cmpAttributes = cmp.getAttributes();
  const parents = cmp.parents();
  const parentsAttributes = parents.map((parent) => parent.getAttributes());
  const allAttributes = [cmpAttributes, ...parentsAttributes];
  // .map((attrs) => {
  //   Object.entries(attrs).forEach(([key, value]) => {
  //     attrs[key] = clearCommnets(value);
  //   });

  //   return attrs;
  // });
  let context = ``;

  //extract x-data scope :
  const xDataScope = allAttributes
    .map((attrs) => attrs["v-scope"])
    .filter(Boolean);
  let dataWillContenx = [];
  for (const scope of xDataScope) {
    dataWillContenx.push(...transformDataToVars(scope));
  }
  dataWillContenx = [...new Set(dataWillContenx.reverse())]
    .reverse()
    .join("\n");

  //extract x-for scope :
  const xForScope = allAttributes
    .map((attrs) => attrs["v-for"])
    .filter(Boolean);
  let forWillContenx = [];
  for (const scope of xForScope) {
    const parsedFor = parseForDirective(scope);
    if (!parsedFor) continue;
    console.log("scope : ", scope, parsedFor);

    const context =
      parsedFor?.varName && parsedFor?.array
        ? `
     ${parsedFor.index ? `var ${parsedFor.index} : number;` : ""}
    var ${parsedFor.varName} = ${parsedFor.array}[0];
    `
        : "";
    forWillContenx.push(context.trim());
  }

  forWillContenx = [...new Set(forWillContenx.reverse())].reverse().join("\n");

  //extract v-ref scope :
  const vRefScope = editor.getWrapper().find(`[v-ref]`);
  let refWillContenx = ``;
  for (let cmp of vRefScope) {
    const elType = getElementType(cmp.getEl());
    refWillContenx += `var $${cmp.getAttributes()["v-ref"]} : ${elType};`;
  }

  return `
 ${dataWillContenx || ""}

 ${forWillContenx || ""}

 ${refWillContenx || ""}

 `;
  //  ${refWillContenx || ""}
}

/**
 *
 * @param {import('grapesjs').Component} cmp
 * @param {string} directive
 */
export function getDirectiveContext(
  attributes,
  directive,
  getTheSameOne = false,
) {
  if (!attributes) return {};
  // const attributes = cmp.getAttributes();
  const context = Object.fromEntries(
    Object.entries(attributes)
      .filter(([key, value]) => {
        return getTheSameOne
          ? key.toLowerCase() == directive.toLowerCase()
          : key.startsWith(directive);
      })
      .map(([key, value]) => {
        const oldValue = value || "";
        const newValue = {
          value: decodeHtmlAttribute(oldValue),
          suffixes: key
            ?.match?.(/\:\w+/gi)
            ?.map?.((modifire) => modifire.replace(":", "")),
          modifires: key
            ?.match?.(/\.\w+/gi)
            ?.map?.((modifire) => modifire.replace(".", "")),
        };
        return [key, newValue];
      }),
  );
  return context;
}

export function doStringObject(object = {}) {
  let stringObj = `{ `;
  const entries = Object.entries(JSON.parse(JSON.stringify(object)));
  entries.forEach(([key, value], i) => {
    stringObj += `${key} : ${value} ${i != entries.length - 1 ? "," : ""} ${
      i == entries.length - 1 ? "}" : ""
    }`;
  });
  console.log(JSON.stringify(object));
  console.log(JSON.parse(JSON.stringify(object)));

  return stringObj;
}

export function objectToString(obj, indentLevel = 0) {
  const indent = "  ".repeat(indentLevel); // Two spaces per level

  // Handle null or undefined
  if (obj === null) return "null";
  if (obj === undefined) return "undefined";

  // Handle functions
  if (typeof obj === "function") {
    const funcStr = obj.toString();
    // Split function into lines and indent body
    const lines = funcStr.split("\n");
    const indentedLines = lines
      .map(
        (line, i) => (i === 0 ? line : `${indent}  ${line.trim()}`), // Indent body lines
      )
      .join("\n");
    return indentedLines;
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    if (obj.length === 0) return "[]";
    const items = obj
      .map((item) => `${indent}  ${objectToString(item, indentLevel + 1)}`)
      .join(",\n");
    return `[\n${items}\n${indent}]`;
  }

  // Handle objects
  if (typeof obj === "object") {
    const entries = Object.entries(obj);
    if (entries.length === 0) return "{}";
    const props = entries
      .map(([key, value]) => {
        const valueStr = objectToString(value, indentLevel + 1);
        return `${indent}  ${key}: ${valueStr}`;
      })
      .join(",\n");
    return `{\n${props},\n${indent}}`;
  }

  // Handle primitives (strings, numbers, booleans)
  if (typeof obj === "string") return `"${obj}"`;
  return String(obj); // Numbers, booleans, etc.
}


export function parseForDirective(xForDirective = "") {
  if (typeof xForDirective !== "string" || !xForDirective.trim()) {
    return null;
  }

  const clean = xForDirective.trim();

  function findInOperator(str) {
    let depth = 0;
    let quote = null;
    let escaped = false;

    for (let i = 0; i < str.length; i++) {
      const char = str[i];

      if (quote) {
        if (escaped) {
          escaped = false;
        } else if (char === "\\") {
          escaped = true;
        } else if (char === quote) {
          quote = null;
        }
        continue;
      }

      if (char === "'" || char === '"' || char === "`") {
        quote = char;
        continue;
      }

      if ("([{".includes(char)) {
        depth++;
        continue;
      }

      if (")]}".includes(char)) {
        depth--;
        continue;
      }

      if (
        depth === 0 &&
        str.slice(i, i + 2) === "in" &&
        (i === 0 || /\s/.test(str[i - 1])) &&
        (i + 2 === str.length || /\s/.test(str[i + 2]))
      ) {
        return i;
      }
    }

    return -1;
  }

  const inIndex = findInOperator(clean);

  if (inIndex === -1) return null;

  const variables = clean.slice(0, inIndex).trim();
  const source = clean.slice(inIndex + 2).trim();

  let varName = null;
  let index = null;

  if (variables.startsWith("(") && variables.endsWith(")")) {
    const parts = variables.slice(1, -1).split(",");

    varName = parts[0]?.trim() ?? "";
    index = parts.length > 1 ? parts[1].trim() || null : null;
  } else {
    varName = variables || null;
  }

  if (!variables.startsWith("(") && !varName) {
    return null;
  }

  return {
    varName,
    index,
    array: decodeObjectHtmlEntities(source, {
      isAttributeValue: true,
    }),
  };
}



// export function parseForDirective(xForDirective = "") {
//   console.log("xForDirective : ", xForDirective);

//   const rgxWithIndex = /\((\s+)?\w+(\s+)?,(\s+)?\w+(\s+)?\)(\s+)?in(\s+)?\w+/gi;
//   const rgxWithoutIndex = /(\s+)?\w+(\s+)?in(\s+)?\w+/gi;
//   if (xForDirective.match(rgxWithIndex)?.length) {
//     const firstPart = xForDirective
//       .match(/\(.+\)/gi)
//       .join("")
//       .replaceAll(/\(|\)/gi, "")
//       .split(",");
//     const secondPart = xForDirective
//       .split(/\(.+\)/gi)
//       .join("")
//       .replace(/(\s+)in(\s+)/gi, "");
//     return {
//       varName: firstPart[0].trim(),
//       index: firstPart[1].trim(),
//       array: secondPart.trim(),
//     };
//   } else if (xForDirective.match(rgxWithoutIndex)?.length) {
//     const part = xForDirective.split(/\s|\s+/gi);
//     console.log(part);
//     return {
//       varName: part[0].trim(),
//       array: part[part.length - 1].trim(),
//     };
//   } else {
//     return null;
//   }
// }

// console.log(
//   parseForDirective(`(post , i) in respone[2].data`),
//   parseForDirective(`post in respone[2].data`)
// );

// function transformDataToVars(data = "") {
//   data = data.trim();

//   if (!data.startsWith("{") || !data.endsWith("}")) return;

//   const isFunction = (value = "") => {
//     if (typeof value === "function") return true;
//     if (typeof value !== "string" || !value.trim()) return false;

//     const code = value.trim();

//     try {
//       if (typeof new Function(`return (${code})`)() === "function")
//         return true;
//     } catch {}

//     try {
//       const obj = new Function(`return ({ ${code} })`)();
//       if (Object.values(obj).some(item => typeof item === "function"))
//         return true;
//     } catch {}

//     try {
//       const cls = new Function(`return (class { ${code} })`)();
//       if (
//         Object.getOwnPropertyNames(cls.prototype).some(
//           key => key !== "constructor" &&
//             typeof cls.prototype[key] === "function"
//         )
//       ) return true;
//     } catch {}

//     return false;
//   };

//   const getFunctionName = (value = "") => {
//     if (typeof value === "function") return value.name || null;
//     if (typeof value !== "string" || !value.trim()) return null;

//     const code = value.trim();

//     try {
//       const fn = new Function(`return (${code})`)();
//       if (typeof fn === "function") return fn.name || null;
//     } catch {}

//     try {
//       const obj = new Function(`return ({ ${code} })`)();
//       const name = Object.keys(obj).find(
//         key => typeof obj[key] === "function"
//       );
//       if (name) return name;
//     } catch {}

//     try {
//       const cls = new Function(`return (class { ${code} })`)();
//       const name = Object.getOwnPropertyNames(cls.prototype).find(
//         key => key !== "constructor" &&
//           typeof cls.prototype[key] === "function"
//       );
//       if (name) return name;
//     } catch {}

//     return null;
//   };

//   const parsed = parseObjectLiteral(data);
//   console.log('parsed :' , parsed , data , `******`, data.slice(1, -1));

//   const parseMaped = parsed.map(([key, value]) => {
//     const code = String(value ?? "").trim();

//     console.log("scope parsed value:", key, code);

//     if (key) {
//       return `var ${key} = ${code};`;
//     }

//     if (isFunction(code)) {
//       const funcName = getFunctionName(code);

//       if (!funcName) {
//         console.warn("Cannot extract function name:", code);
//         return;
//       }

//       if (/^(?:async\s+)?function\b/.test(code)) {
//         return `${code};`;
//       }

//       if (/^(?:async\s+)?(?:\*\s*)?[\w$]+\s*\(/.test(code)) {
//         const isAsync = /^async\s/.test(code);
//         const method = code.replace(/^async\s+/, "");

//         return `${isAsync ? "async " : ""}function ${method};`;
//       }

//       return `var ${funcName} = ${code};`;
//     }

//     return;
//   }).filter(Boolean);

//   console.log("scope parsed:", parsed, parseMaped);

//   return parseMaped;
// }

export function safeOuterHTML(el) {
  if (!el) return "";

  // 1. Handle Text Nodes & Comments natively
  if (el.nodeType === 3) return el.textContent || "";
  if (el.nodeType === 8) return `<!--${el.textContent}-->`;

  // Fallback for Document Fragments
  if (!el.tagName) return el.innerHTML || "";

  const tagName = el.tagName.toLowerCase();

  // 2. Build safely escaped attributes (Fixes the quote bug!)
  let safeAttrs = "";
  if (el.attributes) {
    for (const attr of Array.from(el.attributes)) {
      const safeValue = escapeHtmlAttribute(attr.value);
      //  String(attr.value)
      //     .replace(/&/g, '&amp;')
      //     .replace(/"/g, '&quot;')
      //     .replace(/</g, '&lt;')
      //     .replace(/>/g, '&gt;');
      safeAttrs += ` ${attr.name}="${safeValue}"`;
    }
  }

  // 3. Dynamically ask the parser how it structured this specific tag
  const nativeHTML = el.outerHTML || "";

  // Check if the parser natively made it self-closing (e.g., <path />)
  const firstGtIndex = nativeHTML.indexOf(">");
  const isSelfClosingNatively =
    firstGtIndex !== -1 && nativeHTML[firstGtIndex - 1] === "/";

  // Check if the parser natively included a closing tag (e.g., </div>)
  const closingTag = `</${tagName}>`;
  const hasClosingTagNatively = nativeHTML.trim().endsWith(closingTag);

  // 4. Reconstruct based on the parser's native structure
  if (isSelfClosingNatively) {
    return `<${tagName}${safeAttrs} />`;
  }

  if (!hasClosingTagNatively) {
    // It's a void element (like <img>, <br>, <input>)
    return `<${tagName}${safeAttrs}>`;
  }

  // 5. If it has a closing tag, recursively process children to fix nested attributes too!
  let innerHTML = "";
  const children = el.childNodes || [];
  for (const child of Array.from(children)) {
    innerHTML += safeOuterHTML(child);
  }

  return `<${tagName}${safeAttrs}>${innerHTML}</${tagName}>`;
}

function transformDataToVars(data = "") {
  try {
    data = data.trim();

  if (!data.startsWith("{") || !data.endsWith("}")) {
    console.warn("Data does not start and end with curly braces:", data);
    return [];
  }

  const source = `(${decode(data , {isAttributeValue : true})})`;

  // Collect comments with their exact source positions.
  const comments = [];

  const ast = parseJsObjecFromAcorn(source, {
    ecmaVersion: "latest",
    sourceType: "module",

    onComment(isBlock, text, start, end) {
      comments.push({
        isBlock,
        start,
        end,
      });
    },
  });

  const properties = ast.body[0].expression.properties;

  // Get comments immediately preceding a property.
  function getLeadingComments(property) {
    const leading = [];
    let cursor = property.start;

    for (let i = comments.length - 1; i >= 0; i--) {
      const comment = comments[i];

      if (comment.end > cursor) continue;

      // Only associate comments separated by whitespace.
      const between = source.slice(comment.end, cursor);

      if (between.trim() !== "") break;

      leading.unshift(source.slice(comment.start, comment.end));

      cursor = comment.start;
    }

    return leading.join("\n");
  }

  const parsed = properties.map((property) => {
    const key = property.key.name ?? property.key.value;

    const jsdoc = getLeadingComments(property);

    if (property.method) {
      const fn = property.value;

      // Extract parameters using Acorn's AST boundaries.
      const params = fn.params.length
        ? source.slice(fn.params[0].start, fn.params[fn.params.length - 1].end)
        : "";

      // Extract the actual function body.
      const body = source.slice(fn.body.start, fn.body.end);

      const prefix = fn.async ? "async " : "";
      const generator = fn.generator ? "*" : "";

      return [jsdoc, `${prefix}function${generator} ${key}(${params}) ${body}`]
        .filter(Boolean)
        .join("\n");
    }

    // Preserve the original property value and its leading JSDoc.
    const value = source
      .slice(property.start, property.end)
      .replace(/,$/, "")
      .trim();

    const declaration = `var ${key} = ${value
      .slice(value.indexOf(":") + 1)
      .trim()};`;

    return [jsdoc, declaration].filter(Boolean).join("\n");
  });

  console.log("parsed:", parsed);

  return parsed;
  } catch (error) {
    console.error(error);
    console.warn(`transformDataToVars failed`, data);

    return [];
  }
}

export function parseStringObjToKV(strObj = "") {
  let parsed = parseObjectLiteral(strObj.slice(1, -1));

  const parseMaped = parsed.map(([key, value]) => {
    if (key) {
      return [key, value];
    } else if (!key && isFunction(`function ${value}`)) {
      console.log(new Function(`return function  ${value}`)().name, value);
      const funcName = new Function(`return function  ${value}`)().name;
      // return `var ${funcName} = ${value.replace(`function`, "")};`;
      return [funcName, value];
    }
  });

  return parseMaped;
}

export async function replaceCssURLS(css = "", callback = (url = "") => {}) {
  const blobRegex = /url\(['"]?(blob:[^'")]+)['"]?\)/g;
  const infinitelyRgx = /url\((\"|\'|\`)?infinitely(.+)(\"|\'|\`)?\)/g;
  const stylesheet = parseCss(
    css
      .replace(/{/g, " {\n  ")
      .replace(/}/g, "\n}\n")
      .replace(/;/g, ";\n  ")
      .replace(/(@media[^{]*){/, "$1 {\n")
      .replace(/\n\s*\n/g, "\n"),
  );
  await Promise.all(
    stylesheet.stylesheet.rules.map(async (rule) => {
      if (rule?.declarations) {
        const decs = rule?.declarations;
        console.log("decs : ", decs);
        await Promise.all(
          decs.map(async (dec) => {
            /**
             * @type {{value : string , property : string}}
             */
            const { value, property } = dec;
            if (value?.match?.(jsRgx)?.length) {
              let splitted = [...new Set(value.split(","))];
              const blobUrlIndex = splitted.findIndex((url) =>
                blobRegex.test(url),
              );
              const infUrl = splitted
                ?.find((url) => url?.match?.(jsRgx)?.length)
                ?.trim()
                .replaceAll("url", "")
                .trim()
                .slice(2, -2);

              if (infUrl) {
                // console.log((await parseInfinitelyURL(infUrl)).blobUrl);
                if (blobUrlIndex != -1) {
                  splitted[blobUrlIndex] = `url("${
                    await callback(infUrl)
                    // (await parseInfinitelyURL(infUrl)).blobUrl
                  }")`;
                } else {
                  splitted = [
                    `url("${
                      await callback(infUrl)
                      // (await parseInfinitelyURL(infUrl)).blobUrl
                    }")`,
                    ...splitted,
                  ];
                }
                // splitted[0] = `url(${
                //   await callback(infUrl)
                //   // (await parseInfinitelyURL(infUrl)).blobUrl
                // })`;
                dec.value = splitted.join(" , ");
                console.log("truuuu match", blobUrlIndex, infUrl, dec.value);
              }
            }
            return dec;
          }),
        );
      }

      return rule;
    }),
  );

  const str = stringifyCss(stylesheet);
  return str;
}

const FONT_FILE_PATTERN = /\.(?:ttf|otf|woff2?|eot)(?:[?#]|$)/i;

function getWpSiteBaseUrl(wp_meta = {}) {
  const value = String(
    wp_meta?.website_url || wp_meta?.url || wp_meta?.websiteUrl || "",
  )
    .trim()
    .replace(/\/+$/, "");

  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `http://${value}`;
}

/**
 * WordPress uploads are public assets, but CSS @font-face requests are always
 * CORS requests. The main plugin's proxy endpoint returns the font with CORS
 * headers; `inf_compat=1` busts stale page-cache entries created before those
 * no-store headers were active.
 */
export function getWpFontProxyUrl(rawUrl = "", wp_meta = {}) {
  if (!rawUrl || typeof rawUrl !== "string") return rawUrl;
  if (/^(?:data|blob):/i.test(rawUrl)) return rawUrl;
  // Only absolute URLs need CORS rewriting. Relative fonts.css URLs are
  // already same-origin with the stylesheet and must stay relative.
  if (!/^(?:https?:)?\/\//i.test(rawUrl)) return rawUrl;

  const baseUrl = getWpSiteBaseUrl(wp_meta);
  if (!baseUrl) return rawUrl;

  try {
    const parsed = new URL(rawUrl, `${baseUrl}/`);
    if (!["http:", "https:"].includes(parsed.protocol)) return rawUrl;

    const site = new URL(`${baseUrl}/`);
    if (parsed.origin !== site.origin || !FONT_FILE_PATTERN.test(parsed.pathname)) {
      return rawUrl;
    }

    const proxy = new URL("wp-json/infinitely-api/v1/proxy", site);
    proxy.searchParams.set("url", parsed.href);
    proxy.searchParams.set("inf_compat", "1");
    return proxy.href;
  } catch {
    return rawUrl;
  }
}

/**
 * Rewrites absolute WordPress font URLs inside CSS (for example the inline
 * `inf-fonts` stylesheet emitted by the WordPress plugin) to the CORS-safe
 * proxy endpoint. Other URLs, including third-party CDNs, stay untouched.
 */
export function rewriteFontUrlsInCss(cssText = "", wp_meta = {}) {
  return String(cssText || "").replace(
    /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,
    (match, quote, rawUrl) => {
      const value = String(rawUrl || "").trim();
      const proxied = getWpFontProxyUrl(value, wp_meta);
      return proxied === value ? match : `url(${quote}${proxied}${quote})`;
    },
  );
}

const escapeCssString = (value = "") =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "\\A ")
    .replace(/\n/g, "\\A ");

/**
 * WP media records usually expose an absolute `source_url`, but older records
 * can store a root-relative upload URL. Resolve those against the connected
 * site before deciding whether the font can be emitted as an absolute URL.
 * Data/blob URLs and bare relative paths are intentionally left alone.
 */
function resolveWpAssetUrl(rawUrl = "", wp_meta = {}) {
  const value = String(rawUrl || "").trim();
  if (!value || /^(?:data|blob):/i.test(value)) return value;
  if (/^(?:https?:)?\/\//i.test(value)) return value;
  if (!value.startsWith("/")) return "";

  const baseUrl = getWpSiteBaseUrl(wp_meta);
  if (!baseUrl) return "";
  try {
    return new URL(value, `${baseUrl}/`).href;
  } catch {
    return "";
  }
}

/**
 * The builder's style manager writes the font object key (for example
 * `Alexandria-600-ttf`) into `font-family`, while older saved data may use the
 * friendly `name` or the lowercase `slug`. Emit every distinct alias so the
 * canvas and static exports resolve the face in all of those cases.
 */
export function getFontFamilyAliases(font = {}, key = "") {
  const candidates = [
    key,
    font?.slug,
    font?.name,
    font?.family,
    font?.fontFamily,
  ];

  const seen = new Set();
  return candidates
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => value.trim())
    .filter((value) => {
      const normalized = value.toLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

export function defineFontFace({ family, url, weight, style, display = "swap" }) {
  const families = Array.isArray(family) ? family : [family];

  return families
    .map((name) => {
      if (!name) return "";
      return css`
        @font-face {
          font-family: "${escapeCssString(name)}";
          src: ${url};
          font-display: ${display};
          ${weight ? `font-weight: ${weight};` : ""}
          ${style ? `font-style: ${style};` : ""}
        }
      `;
    })
    .filter(Boolean)
    .join("\n");
}

/**
 * Builds the @font-face CSS used by the editor, static exports and WordPress.
 *
 * The editor and static export write `css/fonts.css` next to a `fonts/`
 * directory, so their relative `../fonts/<file>` URLs are correct there.
 * WordPress uploads `fonts.css` as media inside `uploads/YYYY/MM/`, where the
 * same relative URL resolves to a non-existent `uploads/YYYY/fonts/` path and
 * also uses the pre-upload filename. WordPress callers must pass
 * `preferAbsoluteUrls: true` so the real uploaded `source_url` (rewritten to
 * the CORS-safe proxy when applicable) is emitted instead.
 *
 * @param {import('@/helpers/types').Project} projectData
 * @param {string} urlException kept for backwards compatibility
 * @param {{preferAbsoluteUrls?: boolean}} options
 * @returns {string}
 */
export const getFonts = (
  projectData,
  urlException = "",
  { preferAbsoluteUrls = false } = {},
) => {
  const fontEntries = Object.entries(projectData?.fonts || {}).filter(
    ([, font]) => Boolean(font),
  );
  const wp_meta =
    projectData?.wp_meta || projectData?.wpMeta || projectData?.wp_meta_init || {};

  const stringFonts = fontEntries.map(([key, font]) => {
    const rawUrl = font.isCDN
      ? font.url || font.source_url || font.fileUrl
      : font.source_url || font.url || font.fileUrl;
    const absoluteUrl = resolveWpAssetUrl(rawUrl, wp_meta);
    const proxiedUrl = getWpFontProxyUrl(absoluteUrl, wp_meta);
    const hasAbsoluteUrl = /^(?:https?:)?\/\//i.test(proxiedUrl || "");
    const relativePath = String(font.path || "")
      .trim()
      .replace(/^\/+/, "");

    const source =
      preferAbsoluteUrls && hasAbsoluteUrl
        ? `url("${escapeCssString(proxiedUrl)}")`
        : relativePath
          ? `url("../${escapeCssString(relativePath)}")`
          : hasAbsoluteUrl
            ? `url("${escapeCssString(proxiedUrl)}")`
            : `url("")`;

    return defineFontFace({
      family: getFontFamilyAliases(font, key),
      url: source,
      weight: font.weight,
      style: font.style,
    });
  });
  return stringFonts.join("\n");
};

/**
 *
 * @param {File} file
 * @returns {Promise<Blob>}
 */
export async function blobToDataUrlAndClean(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      resolve(dataUrl);
      // Clean up
      reader.onload = null; // Remove listener
    };
    reader.readAsDataURL(file);
  }).then((dataUrl) => {
    // Use dataUrl here if needed
    console.log("Data URL:", dataUrl);
    return dataUrl;
  });
}

/**
 *
 * @param {Blob} input
 * @returns {Promise<any>}
 */
export async function replaceBlobs(input) {
  if (input instanceof Blob) {
    return {
      __blob__: true,
      type: input.type,
      base64: await blobToBase64(input), // Convert Blob to Base64
    };
  } else if (Array.isArray(input)) {
    return await Promise.all(input.map(replaceBlobs)); // Process arrays recursively
  } else if (typeof input === "object" && input !== null) {
    const entries = await Promise.all(
      Object.entries(input).map(async ([key, value]) => [
        key,
        await replaceBlobs(value),
      ]),
    );
    return Object.fromEntries(entries);
  }
  return input; // Return other values as is
}

// Convert Blob to Base64
export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(",")[1]); // Extract Base64
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function restoreBlobs(input) {
  if (typeof input === "object" && input !== null) {
    if (input.__blob__) {
      return base64ToBlob(input.base64, input.type); // Convert Base64 back to Blob
    } else if (Array.isArray(input)) {
      return input.map(restoreBlobs); // Process arrays recursively
    } else {
      return Object.fromEntries(
        Object.entries(input).map(([key, value]) => [key, restoreBlobs(value)]),
      );
    }
  }
  return input;
}

// Convert Base64 back to Blob
export function base64ToBlob(base64, type) {
  const byteCharacters = atob(base64);
  const byteArrays = [];

  for (let i = 0; i < byteCharacters.length; i += 512) {
    const slice = byteCharacters.slice(i, i + 512);
    const byteNumbers = new Array(slice.length);
    for (let j = 0; j < slice.length; j++) {
      byteNumbers[j] = slice.charCodeAt(j);
    }
    byteArrays.push(new Uint8Array(byteNumbers));
  }

  return new Blob(byteArrays, { type });
}

/**
 *
 * @param {Blob} blob
 * @returns
 */
export async function minifyBlobJSAndCssStream(blob, type = "") {
  if (!type) return blob;
  const { minify } =
    type == "js"
      ? await import("terser")
      : type == "css"
        ? await import("csso")
        : ""; // Assuming Terser is loaded

  // Get a ReadableStream from the Blob
  const stream = blob.stream();
  const reader = stream.getReader();
  let code = "";

  // Read the stream in chunks
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    // Decode chunk (Uint8Array) to string and append
    code += new TextDecoder().decode(value);
  }

  // Minify the accumulated code
  console.log(
    "code : ",
    code,
    type == "css" && (await import("csso")).minify(code).css,
  );

  const minified =
    type == "js"
      ? (await (await import("terser")).minify(code)).code
      : (await import("csso")).minify(code).css;
  if (minified.error) {
    throw new Error("Minification failed: " + minified.error);
  }

  // Return as a new Blob
  return new Blob([minified], {
    type: type == "js" ? "application/javascript" : "text/css",
  });
}

export function getProjectRoot(id) {
  return self.opfsRoot || `projects/project-${id || opfs.id}`;
}

export async function getOPFSProjectDir() {
  const projectDir = await opfs.getFolder(getProjectRoot());
  return projectDir;
}

/**
 *
 * @param {string} path
 */
export async function getFileFromHandle(path) {
  return await (await opfs.getFile(await getOPFSProjectDir(), path)).getFile();
}

export function isDevMode(resolve = (result) => {}, reject = (result) => {}) {
  const isDev = import.meta.env.MODE === "development";
  if (isDev) {
    resolve(isDev);
  } else {
    reject(isDev);
  }

  return isDev;
}

export function toMB(bytes = 0, toFixed = 2) {
  const bytesPerMB = 1048576; // 1 MB = 2^20 bytes
  const totalSizeInMB = bytes / bytesPerMB;
  return +totalSizeInMB.toFixed(toFixed);
}

export function toGB(bytes = 0, toFixed = 2) {
  const bytesPerGB = 1073741824; // 1 GB = 2^30 bytes
  const totalSizeInGB = (bytes / bytesPerGB).toFixed(toFixed);
  return +totalSizeInGB;
}

/**
 * @param {File} file
 */
export function getFileSize(file, fixed = 2) {
  // const bytesPerMB = 1048576; // 1 MB = 2^20 bytes
  // const bytesPerGB = 1073741824; // 1 GB = 2^30 bytes
  // const totalSizeInMB = file.size / bytesPerMB;
  // const totalSizeInGB = (file.size / bytesPerGB).toFixed(2);
  if (!file) {
    console.warn("No file provided or file is invalid.");
    return {
      MB: 0,
      GB: 0,
    };
  }

  return {
    MB: toMB(file.size, fixed),
    GB: toGB(file.size, fixed),
  };
}

/**
 *
 * @param {File[]} files
 */
export function getFilesSize(files, fixed = 2) {
  // const bytesPerMB = 1048576; // 1 MB = 2^20 bytes
  // const bytesPerGB = 1073741824; // 1 GB = 2^30 bytes
  console.log("files : ", files, files?.length);

  if (!files?.filter(Boolean)?.length) {
    console.warn("No files provided or all files are invalid.");
    return {
      MB: 0,
      GB: 0,
    };
  }
  const totalSizeInBytes = Array.from(files).reduce(
    (prev, current, currentIndex, arr) => {
      return prev + current.size;
    },
    0,
  );
  // const totalSizeInMB = totalSizeInBytes / bytesPerMB;
  // const totalSizeInGB = (totalSizeInBytes / bytesPerGB).toFixed(2);

  return {
    MB: toMB(totalSizeInBytes, fixed),
    GB: toGB(totalSizeInBytes, fixed),
  };
}

export function isChrome(callback = (bool = false) => {}) {
  const cond = navigator.userAgent.toLowerCase().includes("chrome");
  if (cond) {
    callback(cond);
  }
  return cond;
}

export function editNestedObject(obj, keys, newValue) {
  let current = obj;

  // Traverse the object until the second-to-last key
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    // Ensure the key exists, if not create an empty object
    if (!current[key]) {
      current[key] = {};
    }
    !isPlainObject(current[key]) && (current[key] = {});
    current = current[key];
  }

  // Set the new value at the final key
  const finalKey = keys[keys.length - 1];
  // const prevFinalKey = keys[keys.length - 2];
  console.log(current, current[finalKey], newValue, keys);
  // if(!current[finalKey]){
  //   current[prevFinalKey] = {}
  // }
  // !isPlainObject( current) && (current={})
  console.log(current, current[finalKey], newValue, keys);

  current[finalKey] = newValue;

  return obj;
}

export function getNestedValue(obj, keys) {
  let current = obj;

  // Traverse the object using all keys
  for (const key of keys) {
    if (!current || typeof current !== "object" || !(key in current)) {
      return undefined; // Return undefined if the path is invalid
    }
    current = current[key];
  }

  return current;
}

export function removeNestedKey(obj, keys) {
  if (
    !obj ||
    typeof obj !== "object" ||
    !Array.isArray(keys) ||
    keys.length === 0
  ) {
    return obj;
  }

  let current = obj;

  // Traverse to the parent of the final key
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (!current || typeof current !== "object" || !(key in current)) {
      return obj; // Path doesn't exist, return unchanged object
    }
    current = current[key];
  }

  // Delete the final key
  const finalKey = keys[keys.length - 1];
  if (current && typeof current === "object" && finalKey in current) {
    delete current[finalKey];
  }

  return obj;
}

const isFunction = (value) => {
  try {
    const isFunction = typeof new Function(`return (${value})`)() == "function";
    return isFunction;
  } catch (error) {
    return false;
  }
};

// export function infinitelyObjectSerializer(obj = {} , excludes = []) {
//   const clone = cloneDeep(obj);

//   serializeJavascript
// }

const handleMotionSelectorValue = (
  value = "",
  attribute,
  motion,
  isSelector = false,
) => {
  let finalValue = value;

  if (typeof value !== "string") {
    console.warn("Value is not string");
    return value;
  }

  let splitedValue = value.trim().split(" ");

  if (motion?.isLoop) {
    finalValue =
      splitedValue[0] === "self"
        ? splitedValue.length > 1
          ? `thrower(el.querySelectorAll("${splitedValue.slice(1, splitedValue.length).join(" ")}"))`
          : `thrower(el)`
        : finalValue;
  } else {
    finalValue = value.replaceAll?.("self", attribute);
  }
  console.log(
    "splitedValue : ",
    splitedValue,
    splitedValue[0] === "self",
    finalValue,
  );

  return finalValue;
};

/**
 *
 * @param {import('@/helpers/types').MotionType} motion
 * @param {Boolean} paused
 * @param {boolean} isInstance
 * @returns
 */
function CompileMotion(
  motion,
  paused = false,
  isInstance = false,
  removeMarkers = true, // this is just in bridge.js for final build (production)
) {
  /**
   * @type {{
   * timeline:object ,
   * splitText:SplitText.Vars,
   * splitTextSelector:string,
   *  fromTo : {
   * selector:string,
   * fromValue:CSSStyleDeclaration,
   * toValue:CSSStyleDeclaration,
   * positionParameter:string,
   * name:string | undefined
   * }[]
   * }}
   */
  const output = {
    timeline: {},
    fromTo: [],
  };
  // const attribute = 'el';
  const attribute = `[${
    motion?.isInstance ? `motion-instance-id` : `motion-id`
  }=${motion.id}]`;

  // const handleSelector = (value = '') => {
  //   if (value.includes('self')) {
  //     if (Boolean(value.replace('self', ''))) {
  //       return value.replace('self', `${attribute} ${value.replace('self', '')}`)
  //     }
  //   }

  // }

  const handleValue = (value) => {
    return handleMotionSelectorValue(value, attribute, motion);
  };

  const parseObjValue = (obj = {}) => {
    return Object.fromEntries(
      Object.entries(obj)
        .map(([key, value]) => {
          console.log("key : ", key);

          if (
            !(typeof window !== "undefined" ? window : self).gsapRunner &&
            key == "markers" &&
            removeMarkers
          )
            return null;
          if (typeof value === "object" && !Array.isArray(value)) {
            return [key, parseObjValue(value)];
          } else if (
            key.startsWith("on") &&
            /^on[A-Z]/.test(key) &&
            !key.toLowerCase().endsWith("params")
          ) {
            const isFn = isFunction(value);
            value = //handleValue(value);
              typeof value === "string"
                ? value.replaceAll?.("self", motion?.isLoop ? "$el" : attribute)
                : value;

            return [
              key,
              // new Function(`return (${value}) `)()
              isFn
                ? new Function(`return (${value}) `)()
                : new Function(`return (()=>{${value}})`)(),
            ];
          }
          // if (key === 'trigger') {
          //   return [key, new Function(`return (() => document.querySelectorAll("${value.replaceAll?.("self", attribute)}"))`)()]
          // }
          return [
            key,
            handleValue(value),
            // typeof value === "string"
            //   ? value.replaceAll?.("self", attribute)
            //   : value,
          ];
        })
        .filter(Boolean),
    );
  };

  if (motion.isTimeLine) {
    output.timeline = {
      // ...parseObjValue(motion.timeLineSingleOptions),
      // ...parseObjValue(motion.timeLineMultiOptions),
      ...parseObjValue(motion?.timeline || {}),
      paused,
    };
    if (motion.isTimelineHasScrollTrigger) {
      output.timeline.scrollTrigger = {
        // ...parseObjValue(motion.timelineScrollTriggerOptions.singleOptions),
        // ...parseObjValue(motion.timelineScrollTriggerOptions.multiOptions),
        // ...parseObjValue(motion?.timelineScrollTriggerOptions || {}),
      };
    }
    motion.timeLineName && (output.timeline.name = motion.timeLineName);
  }

  if (motion.isSplitText) {
    output.splitText = parseObjValue(motion.splitText);
    output.splitTextSelector = motion.splitTextSelector.replaceAll(
      "self",
      attribute,
    );
  }

  motion.animations.forEach((animation) => {
    const { selector, positionParameter, name } = animation;
    let fromValue = {
      ...animation.from,
    };

    let toValue = {
      ...animation.to,
    };

    if (animation.fromOptions) {
      fromValue = {
        ...fromValue,
        ...parseObjValue(animation.fromOptions),
        paused,
      };
    }

    if (animation.toOptions) {
      toValue = {
        ...toValue,
        ...parseObjValue(animation.toOptions),
        paused,
      };
    }
    output.fromTo.push({
      selector,
      // handleValue(selector , attribute , motion),
      // selector.replaceAll("self", attribute),
      fromValue,
      toValue,
      positionParameter,
      name,
      //   options,
    });
  });
  return output;
}

export async function cloneMotion(motionId, projectId) {
  const projectData = await db.projects.get(+projectId);
  const motions = projectData.motions;
  const targetMotion = motions[motionId];
  const clone = cloneDeep(targetMotion);
  const newId = uniqueId(`mt${random(999, 10000)}`);
  clone.id = newId;
  for (const animation of clone.animations) {
    animation.name = uniqueId(`varName_${random(999, 1000)}${random(99, 999)}`);
  }
  return clone;
}

/**
 *
 * @param {{[key:string] : import('@/helpers/types').MotionType}} motions
 */
export function buildGsapMotionsScript(
  motions,
  isInstance = false,
  removeMarkers = true,
  pageName,
) {
  const built = Object.values(motions).map((motion) => {
    const compiledMotion = CompileMotion(
      motion,
      false,
      isInstance,
      removeMarkers,
    );

    let splitTextName =
      motion.splitTextName || `${uniqueId("spltTxt_")}${random(1, 9999)}`;

    let tween = `
    //================={Start split text}==================
    ${
      motion.isSplitText
        ? ` window.${splitTextName} = window.${splitTextName} ? window.${splitTextName} : {} ; \n

        ${`window.${splitTextName}.${motion.id}`} = new SplitText(
    \`${compiledMotion.splitTextSelector}\`,
    new Function(\`return (${serializeJavascript(compiledMotion.splitText, {
      space: 2,
    }).replaceAll("\\", "\\\\")})\`)()
  )`
        : `'No split text here'`
    }
    //================={End split text}==================

    let ${motion.id} = {}; \n\n
    `;

    const splitKeys = ["chars", "lines", "words"];
    const attribute = `[${
      motion?.isInstance ? `motion-instance-id` : `motion-id`
    }=${motion.id}]`;

    const setSelector = (selector = "") => {
      let splitTarget;
      const cond =
        motion.isSplitText &&
        splitTextName &&
        splitKeys.some((key) => {
          const cond = key.toLowerCase() == selector.toLowerCase();
          splitTarget = key;
          return cond;
        });
      // console.log("splitTarget", splitTarget, split);
      return cond
        ? `window.${splitTextName}.${motion.id}.${splitTarget}`
        : motion?.isLoop
          ? handleMotionSelectorValue(selector, attribute, motion)
          : `\`${selector.replaceAll("self", attribute)}\``;

      // return cond ? `new Function( console.log(${splitTextName}[\\\`${splitTarget}\\\`]) ;return ${splitTextName}[\\\`${splitTarget}\\\`])()` : selector;
    };

    const doMotion = () => {
      if (motion.isTimeLine) {
        // FIX: Removed stray backtick and fixed parentheses to use a proper IIFE
        tween += `${motion.id}.${
          motion.timeLineName || `${uniqueId("timeline_")}${random(1, 9999)}`
        } = gsap.timeline(
          (()=>(${serializeJavascript(compiledMotion.timeline, {
            space: 2,
          }).replaceAll("\\", "\\\\")}))()
        )`;
      }

      //  new Function( ${motion?.isLoop ? `'$el',` : ''} \`return (${serializeJavascript(
      //       compiledMotion.timeline,
      //       { space: 2 },
      //     ).replaceAll("\\", "\\\\")})\`)(${motion?.isLoop ? `$el` : ''}))

      if (compiledMotion.fromTo.length) {
        for (const [i, item] of compiledMotion.fromTo.entries()) {
          const toObject = `
         
          
          ()=>(${serializeJavascript(item.toValue, { space: 2 }).replaceAll(
            "\\",
            "\\\\",
          )})
          `;

          //  new Function( ${motion?.isLoop ? `'$el',` : ''} \`return (${serializeJavascript(
          //   item.toValue,
          //   { space: 2 },
          // ).replaceAll("\\", "\\\\")})\`)(${motion?.isLoop ? `$el` : ''})

          const fromObject = `
          
         
          ()=>(${serializeJavascript(item.fromValue, { space: 2 }).replaceAll(
            "\\",
            "\\\\",
          )})
          `;

          // new Function(${ motion?.isLoop? `'$el',` : ''} \`return (${serializeJavascript(
          //   item.fromValue,
          //   { space: 2 },
          // ).replaceAll("\\", "\\\\")})\`)(${motion?.isLoop ? `$el` : ''})

          tween += `${
            motion.isTimeLine ? "" : `${motion.id}.${item.name} = gsap`
          }.fromTo(${setSelector(
            item.selector,
          )}, (${fromObject.trim()})() , (${toObject.trim()})() , \`${
            item.positionParameter || ""
          }\`)${
            motion.isTimeLine
              ? i == compiledMotion.fromTo.length - 1
                ? ";\n\n"
                : ""
              : ";\n\n"
          }`;
          // {...${ fromObject }}, {...${ toObject } }
          // console.log(new Function(`return ${serializeJavascript(item.toValue , {space:2, })}`)());
        }
      }
    };

    console.log(
      "motions from script builder",
      motion,
      !motion?.excludes?.includes?.(pageName),
    );

    if (!motion?.excludes?.includes?.(pageName)) {
      doMotion();
    }

    if (Object.keys(motion.instances).length) {
      console.log(
        "instances length : ",
        motion.instances,
        Object.keys(motion.instances),
      );

      for (const id in motion.instances) {
        const clone = cloneDeep(motion);
        clone.id = id;
        ((clone.isInstance = true), (clone.instances = {}));
        delete clone["excludes"];
        tween += buildGsapMotionsScript({ [id]: clone }, true, removeMarkers);
      }
    }

    return tween;
  });

  return built.join(`\n\n\n`);
}

/**
 *
 * @param {{[key:string] : import('@/helpers/types').MotionType}} motions
 * @param {string} pageName
 */
export function filterMotionsByPage(motions, pageName) {
  if (!pageName) {
    throw new Error(`pageName is not defined at filterMotionsByPage`);
  }
  return Object.fromEntries(
    Object.entries(motions).filter(([key, motion]) => {
      if (!motion.pages || !motion.pages.length) return false;
      if (motion?.isLoop) return false;
      return motion.pages.includes(pageName);
    }),
  );
}

/**
 *
 * @param {{[key : string] : import('@/helpers/types').MotionType}} motions
 * @param {{[key:string] : import('@/helpers/types').InfinitelyPage}} pages
 */
export async function cleanMotions(motions, pages, currentPages = {}) {
  const { parseHTML } = await import("linkedom");
  const pagesContent = {};
  const pagesDocs = {};
  for (const key in pages) {
    const page = pages[key];
    const pageContent =
      currentPages[key] ||
      (await (await opfs.getFile(defineRoot(page.pathes.html))).text());
    pagesContent[page.name] = pageContent;
    // Parse each page ONCE (was re-parsed per motion -> huge freeze on Run/Kill).
    pagesDocs[page.name] = parseHTML(doDocument(pageContent)).document;
  }

  for (const key in motions) {
    const motion = motions[key];
    let isChange = false;
    const allowedInstances = {};

    for (const name in pagesContent) {
      // if (isChange) break;
      const document = pagesDocs[name];
      const mainIdEls = document.querySelectorAll(`[${motionId}="${key}"]`);
      const instancesEls = document.querySelectorAll(
        `[${mainMotionId}="${key}"]`,
      );
      // console.log(mainIdEls, instancesEls, pageContent, "a3aaaaaaa");
      if (!mainIdEls.length && instancesEls.length) {
        motion.excludes = [...new Set([...(motion.excludes || []), name])];
      }

      // else {
      //   motion.excludes = (motion.excludes || []).filter(
      //     (item) => item != name
      //   );
      // }

      // console.log(
      //   "motions length : ",
      //   motion,
      //   mainIdEls.length,
      //   instancesEls.length,
      //   name,
      //   mainIdEls.length || instancesEls.length
      // );

      if (mainIdEls.length || instancesEls.length) {
        isChange = true;
      } else {
        // isChange = false;
        motion.pages = (motion.pages || []).filter(
          (page) => page.toLowerCase() != name.toLowerCase(),
        );
        // console.log("motions pages : ", motion.pages, motion.id, name);
      }

      //clear instances
      for (const instanceKey in cloneDeep(motion.instances)) {
        if (allowedInstances[instanceKey]) continue;
        const el = document.querySelectorAll(
          `[${motionInstanceId}="${instanceKey}"]`,
        );
        if (el.length) allowedInstances[instanceKey] = true;
        if (!el.length) allowedInstances[instanceKey] = false;
      }
    }

    for (const allowedInstance in allowedInstances) {
      if (!allowedInstances[allowedInstance])
        delete motion.instances[allowedInstance];
    }
    // if (!isChange) delete motions[key];
  }

  for (const key in motions) {
    if (!motions[key].pages?.length) {
      console.log("motions not leangth founded");

      delete motions[key];
    }
  }

  // await Promise.all(
  //   Object.entries(motions).map(async ([key, motion]) => {
  //     return await Promise.all(
  //       Object.values(pages).map(async (page) => {
  //         // const pageContent = await page.html.text();
  //         console.log(page, page.helmet);
  //         const { document } = parseHTML(
  //           doDocument(
  //             await (await opfs.getFile(defineRoot(page.pathes.html))).text()
  //           )
  //         );

  //         const els = document.querySelectorAll(
  //           `[${motionId}="${key}"] , [${mainMotionId}="${key}"]`
  //         );
  //         if (!els.length) {
  //           console.log(`motions ${key} deleted.`, els);

  //           delete motions[key];
  //         }
  //         // const stream = pageFile.stream();
  //         // const reader = stream.getReader();
  //         // const decoder = new TextDecoder();
  //         // const buffer = [];
  //         // let isMotionFounded = false;
  //         // while (true) {
  //         //   const { value, done } = await reader.read();
  //         //   const pageContent = decoder.decode(value, { stream: true });
  //         //   if (!pageContent) break;
  //         //   buffer.push(pageContent);
  //         //   console.log("page content is : ", pageContent, buffer.join(""));
  //         //   buffer.length > 20 && buffer.shift();
  //         //   if (buffer.join("").includes(`${motionId}="${motion.id}"`)) {
  //         //     isMotionFounded = true;
  //         //     break;
  //         //   }
  //         //   if (isMotionFounded || done) {
  //         //     !isMotionFounded && delete motions[key];
  //         //     break;
  //         //   }
  //         // }
  //         // if (!pageContent.includes(`[${motionId}="${motion.id}"]`)) {
  //         //   delete motions[key];
  //         // }
  //         return page;
  //       })
  //     );
  //   })
  // );

  console.log("cleaned motions", motions);

  return motions;
}

/**
 *
 * @param {import('@/helpers/types').Interactions} interactions
 * @param {{[key:string] : import('@/helpers/types').InfinitelyPage}} pages
 */
export async function cleanInteractions(interactions, pages) {
  /**
   * @type {import('@/helpers/types').Interactions}
   */
  const newInteractions = {};

  for (const id in interactions) {
    let isUsed = false;
    for (const key in pages) {
      const page = pages[key];
      const content = await (
        await (await opfs.getFile(defineRoot(page.pathes.html))).getOriginFile()
      ).text();

      isUsed = content.includes(`${interactionId}="${id}"`);
      console.log(
        "interactions cleaner : ",
        interactionId,
        id,
        isUsed,
        key,
        "\n\n\n",
        content,
      );
      if (isUsed) {
        newInteractions[id] = interactions[id];
      }
    }
  }

  console.log(`newInteractions is: `, newInteractions);

  return newInteractions;
}

export function advancedParse(value) {
  // console.log("before parse value : ", value);

  try {
    return JSON.parse(value); // new Function(`return ${value}`)();
  } catch (error) {
    return value == undefined ? `undefined` : `\`${value}\``;
  }
}

/**
 *
 * @param {import('@/helpers/types').Actions} actions
 * @param {string} id
 */
export const buildFunctionsFromActions = (actions, id, isInstance = false , loop = false) => {
  // console.log(actions);

  const functionsFromParams = actions
    .map(
      (action) =>
        `${action.function}(${Object.values(action.params)
          .map((value) => {
            value = isPlainObject(value) ? value.value : value;
            value = advancedParse(value);
            console.log("value", value);
            return typeof value == "string"
              ? value.replaceAll(
                  `self`,
                 !loop ? `[${
                    isInstance ? interactionInstanceId : interactionId
                  }="${id}"]` : `\${(()=>{
                    const uuid = crypto.randomUUID();
                      $el.setAttribute('inf-interaction-loop-id', uuid);
                      return \`[inf-interaction-loop-id="\${uuid}"]\`
                    })()}`,
                )
              : value || `undefined`;
          })
          .join(",")})`,
    )
    .join(";");

  // console.log('functionsFromParams' , functionsFromParams);

  return functionsFromParams;
};

/**
 *
 * @param {import('@/helpers/types').Interactions} interactions
 * @param {string} interactionsId
 * @param {boolean} isInstance
 */
export function buildInteractionsAttributes(
  interactions,
  interactionsId,
  isInstance = false,
) {
  return Object.fromEntries(
    interactions.map((interaction) => [
      `v-on:${interaction.event}`,
      buildFunctionsFromActions(
        interaction.actions,
        interactionsId,
        isInstance,
        interaction.loop
      ),
    ]),
  );
}

/**
 *
 * @param {import('@/helpers/types').LibraryConfig[]} libs
 */
export async function installLibs(libs) {
  const mime = await (await import("mime/lite")).default;
  for (const lib of libs) {
    // console.log(lib);
    if (lib.isCDN) continue;
    // const loadedFile = await fonts[value.path].async("blob");
    if (!navigator.onLine) {
      lib.file = null;
      lib.waitToInstall = true;
      continue;
    }
    lib.file = new File([await (await fetch(lib.fileUrl)).blob()], lib.name, {
      type: mime.getType(lib.name),
    });
  }
}

/**
 *
 * @param {import('@/helpers/types').InfinitelyFonts} fonts
 */
export async function installFonts(fonts) {
  const mime = await (await import("mime/lite")).default;

  for (const key in fonts) {
    const value = fonts[key];
    if (value.isCDN) continue;
    if (!navigator.onLine) {
      value.file = null;
      value.waitToInstall = true;
      continue;
    }
    const loadedFile = await (await fetch(value.url)).blob();
    // console.log("value : ", loadedFile, value.name);

    value.file = new File([loadedFile], key, {
      type: mime.getType(value.path),
    });
  }
}

/**
 *
 * @param {string | URL | Request} input
 * @param {RequestInit | undefined} init
 * @returns {Promise<Response>}
 */
export async function fetchFromMain(input, init, type) {
  try {
    return new Promise(async (res, rej) => {
      const callack = (ev) => {
        const { data } = ev;
        const { props, command } = data;
        if (command !== "fetchFromMain") return;
        // const { response } = props;
        res(props);
        self.removeEventListener("message", callack);
      };
      self.addEventListener("message", callack);
      self.postMessage({
        command: "fetchFromMain",
        props: {
          input,
          init,
          type,
        },
      });
    });
  } catch (error) {
    throw new Error(error);
  }
}
/**
 *
 * @param {import('@/helpers/types').RestAPIModel[]} rModels
 */
export async function installRestModelsAPI(rModels) {
  return await Promise.all(
    rModels.map(async (model) => {
      if (!navigator.onLine) {
        console.log("you offline");

        model.response = null;
        model.waitToInstall = true;
        return await new Promise((res, rej) => res(model));
      }

      // if(model.response){
      //   return await new Promise((res, rej) => res(model));
      // }

      try {
        if (model.url.startsWith(".") || model.url.startsWith("/")) {
          const response = await fetchFromMain(
            model.url,
            {
              method: model.method,
              headers: Object.keys(model.headers || {}).length
                ? model.headers
                : undefined,
              body: Object.keys(model.body || {}).length
                ? model.body
                : undefined,
            },
            "blob",
          );
          const dataBlob = await response.response;
          console.log("data type : ", dataBlob);

          if (!dataBlob.type.includes("html")) {
            model.response = await dataBlob.text();
            model.waitToInstall = false;
          } else {
            throw new Error(`Faild to install ${model.name}`);
          }
          return;
        }
        const response = await fetch(model.url, {
          method: model.method,
          headers: Object.keys(model.headers || {}).length
            ? model.headers
            : undefined,
          body: Object.keys(model.body || {}).length ? model.body : undefined,
        });
        const dataBlob = await response.blob();
        console.log("data type : ", dataBlob);

        if (!dataBlob.type.includes("html")) {
          model.response = await dataBlob.text();
          model.waitToInstall = false;
        } else {
          throw new Error(`Faild to install ${model.name}`);
        }
      } catch (error) {
        console.error(`Error fetching ${model.name}:`, error);
        model.response = null;
        model.waitToInstall = true;
      }
    }),
  );
}

/**
 *
 * @param {import('@/helpers/types').Project} projectData
 */
export async function getTotalSizeProject(projectId, projectData) {
  return toMB(await opfs.getFolderSize(`projects/project-${projectId}`));
}

/**
 *
 * @param {File[]} assets
 * @param {number} projectId
 */
export async function handleFilesSize(assets, projectId) {
  // const clone = [...assets];
  // const projectData = await db.projects.get(+projectId);
  const storageDetails = await getStorageDetails(+projectId);
  // storageDetails.
  const previousSize = (await getTotalSizeProject(+projectId)) || 0;
  const igonredFiles = [];
  const assetsFilesLength = (
    await (await opfs.getFolder(defineRoot("assets"))).children()
  ).length;
  assets = assets
    .slice(0, MAX_FILES_COUNT + 1 - assetsFilesLength)
    .filter((asset) => {
      const fileSizeByMB = getFileSize(asset).MB;
      const condition = fileSizeByMB <= MAX_FILE_SIZE;
      if (!condition) igonredFiles.push(asset);
      return condition;
    });

  /**
   *
   * @param {File[]} assets
   * @returns
   */
  const handler = (assets) => {
    const size = getFilesSize(assets).MB;
    if (
      previousSize + size >
      (storageDetails.availableSpaceInMB >= MAX_UPLOAD_SIZE
        ? MAX_UPLOAD_SIZE
        : storageDetails.availableSpaceInMB)
    ) {
      igonredFiles.push(assets.pop());
      return handler(assets);
    } else {
      return {
        igonredFiles, //:igonredFiles.push(...newIgonred),
        assets,
      };
    }
  };

  return handler(assets);
}

/**
 *
 * @param {import('@/helpers/types').LibraryConfig[]} libs
 */
export async function getScripts(libs, urlException = "") {
  const scripts = Promise.all(
    libs.map(
      async (lib) => {
        // const projectDir = await opfs.getFolder(
        //   await opfs.root,
        //   `projects/project-${opfs.id}`
        // );
        // const file = await (await opfs.getFile(projectDir, lib.path)).getFile();
        return lib.isCDN
          ? html`
              <script
                src="${lib.fileUrl}"
                ${lib.defer && `defer=${lib.defer}`}
                ${lib.async && `async=${lib.async}`}
                name="${lib.name}"
              ></script>
            `
          : html`
              <script
                src="${urlException}/${lib.path}"
                ${lib.defer && `defer=${lib.defer}`}
                ${lib.async && `async=${lib.async}`}
                name="${lib.name}"
              ></script>
            `;
      },
      // ${await lib.file.text()};
    ),
  );

  return (await scripts).join("\n");
}

/**
 *
 * @param {import('@/helpers/types').LibraryConfig[]} libs
 */
export async function getStyles(libs, urlException = "") {
  const styles = Promise.all(
    libs.map(async (lib) => {
      // const projectDir = await opfs.getFolder(
      //   await opfs.root,
      //   `projects/project-${opfs.id}`
      // );
      // const file = await (await opfs.getFile(projectDir, lib.path)).getFile();
      return lib.isCDN
        ? html`
            <link href="${lib.fileUrl}" name="${lib.name}" rel="stylesheet" />
          `
        : html`
            <link
              href="${urlException}/${lib.path}"
              name="${lib.name}"
              rel="stylesheet"
            />
          `;
    }),
    // ${await lib.file.text()};
  );

  return (await styles).join("\n");
}

/**
 *
 * @param {FileSystemFileHandle[]} handles
 */
export async function filesGetterFromHandles(handles) {
  const handlers = await handles.map(async (handle) => await handle.getFile());
  return await Promise.all(handlers);
}

export const buildHeadFromEditorCanvasHeader = ({
  canvasCss = "",
  editorCss = "",
}) => {
  return html` <style id="global-rules">
    ${canvasCss}
    ${editorCss}
  </style>`;
};

/**
 *
 * @param {Document} document
 */
export function setTryCatchInDirectives(document) {
  document
    .querySelectorAll("*") // select all elements
    .forEach((el) => {
      // Loop over all attributes of the element
      for (const attr of el.attributes) {
        if (!attr.name.startsWith("v-")) continue; // only process v-* attributes

        const attrName = attr.name;
        const attrVal = attr.value;
        if (attrName == "v-scope") return;
        if (!attrVal) continue;

        el.setAttribute(
          attrName,
          `
      (() => {
        try {
          return (${attrVal})
        } catch (error) {
          console.error(error, 'error at ${attrName} directive in this el:', $el);
          throw new Error(error);
        }
      })()
        `,
        );
      }
    });

  return document.body.innerHTML;
}

/**
 *
 * @param {Document} document
 */
export function reversTryCatchInDirectives(document) {
  // document.querySelectorAll("*").forEach((el) => {
  //   for (const attr of el.attributes) {
  //     const name = attr.name;
  //     if (!name.startsWith("v-")) continue;

  //     const rawVal = attr.value;
  //     if (!rawVal) continue;

  //     const s = rawVal.trim();

  //     // Quick wrapper check
  //     if (!s.startsWith("(() =>") || !s.endsWith(")()")) {
  //       continue;
  //     }

  //     // Find first “{” after “=>” and last “}” before “)()”
  //     const arrowIndex = s.indexOf("=>");
  //     const openBraceIndex = s.indexOf("{", arrowIndex);
  //     const closeBraceIndex = s.lastIndexOf("}");
  //     if (
  //       openBraceIndex < 0 ||
  //       closeBraceIndex < 0 ||
  //       closeBraceIndex <= openBraceIndex
  //     ) {
  //       continue;
  //     }

  //     const innerBlock = s.slice(openBraceIndex + 1, closeBraceIndex).trim();

  //     // Now expect “try { … } catch (…) { … }”
  //     const tryIndex = innerBlock.indexOf("try");
  //     const catchIndex = innerBlock.lastIndexOf("catch");
  //     if (tryIndex < 0 || catchIndex < 0 || catchIndex <= tryIndex) {
  //       continue;
  //     }

  //     // Extract content inside the try { … }
  //     const tryBraceOpen = innerBlock.indexOf("{", tryIndex);
  //     const tryBraceClose = findMatchingBrace(innerBlock, tryBraceOpen);
  //     if (tryBraceOpen < 0 || tryBraceClose < 0) {
  //       continue;
  //     }

  //     const tryContent = innerBlock
  //       .slice(tryBraceOpen + 1, tryBraceClose)
  //       .trim();

  //     // Now find the “return ( … )” inside tryContent
  //     const returnIndex = tryContent.indexOf("return");
  //     if (returnIndex < 0) {
  //       continue;
  //     }

  //     const parenOpen = tryContent.indexOf("(", returnIndex);
  //     const parenClose = findMatchingParen(tryContent, parenOpen);
  //     if (parenOpen < 0 || parenClose < 0) {
  //       continue;
  //     }

  //     const expr = tryContent.slice(parenOpen + 1, parenClose).trim();

  //     // Finally set attribute value to expr
  //     el.setAttribute(name, expr);
  //   }
  // });

  // // Helper to find matching brace “}” for “{” at given pos
  // function findMatchingBrace(str, pos) {
  //   if (str[pos] !== "{") return -1;
  //   let depth = 1;
  //   for (let i = pos + 1; i < str.length; i++) {
  //     if (str[i] === "{") depth++;
  //     else if (str[i] === "}") {
  //       depth--;
  //       if (depth === 0) return i;
  //     }
  //   }
  //   return -1;
  // }

  // // Helper to find matching parenthesis “)” for “(” at given pos
  // function findMatchingParen(str, pos) {
  //   if (str[pos] !== "(") return -1;
  //   let depth = 1;
  //   for (let i = pos + 1; i < str.length; i++) {
  //     if (str[i] === "(") depth++;
  //     else if (str[i] === ")") {
  //       depth--;
  //       if (depth === 0) return i;
  //     }
  //   }
  //   return -1;
  // }

  document.querySelectorAll("*").forEach((el) => {
    for (const attr of el.attributes) {
      if (!attr.name.startsWith("v-")) continue;

      let val = attr.value?.trim();
      if (!val) continue;

      // Simplified cleanup: repeatedly remove wrapper pattern
      while (
        val.startsWith("(() =>") &&
        val.includes("return") &&
        val.endsWith(")()")
      ) {
        val = val
          // remove (() => { try { return (
          .replace(/^.*?return\s*\(/s, "")
          // remove ) } catch ... })()
          .replace(/\)\s*\}\s*catch[\s\S]*?\}\s*\)\(\)\s*$/, "")
          .trim();
      }

      el.setAttribute(attr.name, val);
    }
  });

  return document.body.innerHTML;
}

/**
 *
 * @param {string} page
 * @param {import('@/helpers/types').Project} projectData
 * @param {import('@/helpers/types').ProjectSetting} projectSetting
 * @returns
 */
export const buildPageData = async (page = "", projectData, projectSetting) => {
  console.log(`from buildPageData callback : `, page);

  const currentPageId = page;
  const urlException = page.toLowerCase() == "index" ? `.` : `..`;
  const projectId = projectData.id;
  const currentPage = projectData.pages[`${currentPageId}`];
  const mainRoot = await opfs.root;
  // const projectDir = await opfs.getFolder(
  //   mainRoot,
  //   `projects/project-${projectId}` //OR opfs.id
  // );
  let pageContent = await (
    await opfs.getFile(defineRoot(`editor/pages/${currentPageId}.html`))
  ).text();

  // const { document } = parseHTML(doDocument(pageContent));

  // setTryCatchInDirectives(document);

  // pageContent = document.body.innerHTML;

  //  ()=>  {try {
  //         ${attrVal}
  //   } catch (error) {
  //     console.error(error);
  //     throw new Error(error);
  //   }}
  //  tryCatch(()=>{
  //         (${attrVal})
  //         })

  //  ( try {

  //   } catch (error) {
  //     console.error(error);
  //     throw new Error(error);
  //   })
  // const libsFolder = await opfs.getFolder(projectDir, "libs");
  // const libsFolders = await opfs.getFolders(libsFolder, ["js", "css"]);
  // const jsFolders = await opfs.getFolders(libsFolders[0], ["header", "footer"]);
  // const jsHeaderLibs = await filesGetterFromHandles(opfs.getAllFiles(jsFolders[0]));
  // const jsFooterLibs = await filesGetterFromHandles(opfs.getAllFiles(jsFolders[1]));
  // const cssLibs = await filesGetterFromHandles(opfs.getAllFiles(libsFolders[1]));

  const data = {
    helmet: "",
    headerScripts: "",
    footerScripts: "",
    cssLibs: "",
    mainScripts: "",
    localScript: "",
    globalScript: "",
    content: "",
    pageStyle: "",
    // editorStyles: "",
    symbolsStyles: "",
    templatesStyles: "",
    previewDevHeaderScripts: "",
    fonts: "",
    bodyAttributes: projectData.pages[`${currentPageId}`].bodyAttributes || {},
    // motions:
    //   `<script>${buildGsapMotionsScript(
    //     filterMotionsByPage(
    //       await cleanMotions(projectData.motions, projectData.pages),
    //       currentPageId
    //     ),
    //     false,
    //     projectSetting.remove_gsap_markers_on_build,
    //     currentPageId
    //   )}</script>` || "",
  };

  // console.log("motions script: ", cleanMotions(projectData.motions, projectData.pages),);

  const helmet = currentPage.helmet;

  const previewDevHeaderScripts =
    DEV_PREVIEW_SCRIPT_DEFINITIONS_BEFORE_HEADER_FOR_ALL.map((script) => {
      if (isFunction(script.condition) && !script.condition(projectSetting))
        return null;
      return `
      <script src="${script.localUrl}" name="${script.name}" ${
        isPlainObject(script.attributes)
          ? Object.entries(script.attributes)
              .map(([key, value]) => `${key}="${value}"`)
              .join(" ")
          : ""
      }></script>
    `;
    })
      .filter(Boolean)
      .join("\n");

  const headerScrtips = getScripts(projectData.jsHeaderLibs, urlException);

  const footerScritps = getScripts(projectData.jsFooterLibs, urlException);

  const cssLibs = getStyles(projectData.cssLibs, urlException);

  const viewMainScripts = DEV_PREVIEW_SCRIPT_DEFINITIONS.concat(
    buildScripts({
      projectSetting,
      includeBuildAndPreview: false,
      inserts: [
        {
          useLastIndex: true,
          item: {
            name: `${page.name}.js`,
            content: buildGsapMotionsScript(
              filterMotionsByPage(
                await cleanMotions(projectData.motions, projectData.pages),
                currentPageId,
              ),
              false,
              projectSetting.remove_gsap_markers_on_build,
              currentPageId,
            ),
          },
        },
        {
          useLastIndex: true,
          item: {
            name: `${currentPageId}.js`,
            localUrl: `${urlException}/js/${currentPageId}.js`,
          },
        },
      ],
    }),
  )
    .concat(SCRIPT_DEFINITIONS_FOR_BUILD_AND_PREVIEW)
    .map((url) => {
      const script = `<script ${url.localUrl ? `src="${url.localUrl || ""}"` : ""} ${
        url.attributes && isPlainObject(url.attributes)
          ? Object.entries(url.attributes).map(
              ([key, value]) => `${key}="${value}"`,
            )
          : ""
      }>${url.content || ""}</script>`;

      console.log("url of lib for preview : ", url, script);

      return script;
    })
    .join("\n");

  const globalScrtip = html`
    <script src="${urlException}/global/global.js"></script>
  `;

  const globalCssLink =
    projectData.globalCss && projectData.globalCss.slug
      ? html`<link href="${urlException}/global/global.css" rel="stylesheet" />`
      : "";

  const localScript = html`
    <script src="${urlException}/js/${currentPageId}.js"></script>
  `;

  data.helmet += html`
    <link
      rel="icon"
      type="image/png"
      href="${urlException}/${projectData.logo}"
    />
    <meta name="author" content="${helmet.author || ""}" />
    <meta name="description" content="${helmet.description || ""}" />
    <meta name="keywords" content="${helmet.keywords || ""}" />
    <title>${helmet.title || ""}</title>
    ${(await helmet?.customMetaTags?.text?.()) || ""}
  `;

  data.headerScripts = (await headerScrtips) || "";
  data.footerScripts = (await footerScritps) || "";
  data.cssLibs = (await cssLibs) || "";
  data.mainScripts = viewMainScripts || "";
  data.content = pageContent || "";
  // data.pageStyle = (await currentPage.css.text()) || "";
  data.globalScript = globalScrtip || "";
  data.globalCssLink = globalCssLink || "";
  // data.localScript = localScript || "";
  data.symbolsStyles = currentPage.symbols
    .map(
      (id) =>
        `<link href="${urlException}/editor/symbols/${id}/${id}.css" rel="stylesheet"/>`,
    )
    .join("\n");
  data.templatesStyles = Object.values(projectData.blocks)
    .filter((block) => block.type == "template")
    .map(
      (block) =>
        `<link href="${urlException}/${block.pathes.style}" rel="stylesheet"/>`,
    )
    .join("\n");
  // data.fonts = getFonts(projectData, urlException) || "";
  data.previewDevHeaderScripts = previewDevHeaderScripts || "";
  return data;
};

/**
 *
 * @param {{
 * page:string ,
 * projectSetting:import('@/helpers/types').ProjectSetting,
 * projectData:import('@/helpers/types').Project ,
 * editorData:{
 * canvasCss:string,
 * editorCss:string
 * }}} param0
 */
export async function buildPageContentFromData({
  page,
  projectData,
  editorData,
  projectSetting = {},
}) {
  const pageData = await buildPageData(page, projectData, projectSetting);
  const urlException = page.toLowerCase() == "index" ? `.` : `..`;
  let isTailwindEnabled = false;
  if (projectSetting.enable_tailwind) {
    const handle = await opfs.getFile(defineRoot(`css/tailwind/${page}.css`));
    isTailwindEnabled = handle && handle.exists();
  }

  // ${buildHeadFromEditorCanvasHeader({
  //         canvasCss: editorData.canvasCss,
  //         editorCss: editorData.editorCss,
  //       })}
  const themeName = projectData?.themes?.default_theme;
  const themeMode = projectData?.themes?.default_mode;

  const content = html`
    <!DOCTYPE html>
    <html lang="en" data-theme="${themeName}" data-mode="${themeMode}">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <link href="/styles/style.css" rel="stylesheet" />
        <link
          href="${urlException}/css/infinitely-themes.css"
          rel="stylesheet"
        />

        ${isTailwindEnabled
          ? ` <link
            href="${urlException}/css/tailwind/${page}.css"
            id="tailwind-style"
            rel="stylesheet"
          />`
          : `
          <link
            href="/styles/global-rules.css"
            id="global-rules"
            rel="stylesheet"
          />
          `}
        ${pageData.globalCssLink}
        <!-- There is {pageData.symbolsStyles} {pageData.templatesStyles} -->
        ${Object.values(projectData.fonts).length
          ? `<link href="${urlException}/css/fonts.css" rel="stylesheet"/>`
          : ""}
        ${pageData.helmet} ${pageData.cssLibs}
        <link
          href="${urlException}/css/${page}.css"
          id="page-style"
          rel="stylesheet"
        />
        ${pageData.previewDevHeaderScripts} ${pageData.headerScripts}
        ${projectSetting.enable_spline_viewer
          ? `<script src="${SPLINE_VIEWER_CDN_URL}" type="module"></script>`
          : ""}
      </head>

      <body
        ${Object.keys(pageData.bodyAttributes || {})
          .filter((key) => Boolean(pageData.bodyAttributes[key]))
          .map((key) => `${key}="${pageData.bodyAttributes[key]}"`)
          .join(" ")}
      >
        ${pageData.content} ${pageData.footerScripts} ${pageData.globalScript}
        ${pageData.mainScripts} ${pageData.localScript}
      </body>
    </html>
  `;

  return content;
}

/**
 *
 * @param {{
 * projectData:import('@/helpers/types').Project ,
 * projectSetting:import('@/helpers/types').ProjectSetting,
 * editorData:{
 * canvasCss:string,
 * editorCss:string
 * }}} param0
 */
export async function buildPagesAsBlobForSecrviceWorker({
  projectData,
  editorData,
  projectSetting = {},
}) {
  const pages = projectData.pages;
  const pagesAsBlob = {};
  for (const key in pages) {
    const pageKey = new URL(
      `/pages/${key}.html`,
      self?.origin || window?.origin,
    ).pathname
      .split("/")
      .pop();

    pagesAsBlob[pageKey] = new Blob(
      [
        await buildPageContentFromData({
          page: key,
          projectData,
          editorData,
          projectSetting,
        }),
      ],
      { type: "text/html" },
    );
  }
  return pagesAsBlob;
}

/**
 *
 * @param {{
 * projectData:import('@/helpers/types').Project ,
 * pageName:string,
 * projectSetting:import('@/helpers/types').ProjectSetting,
 * editorData:{
 * canvasCss:string,
 * editorCss:string
 * }}} param0
 */
export async function buildPageAsBlobForSecrviceWorker({
  projectData,
  editorData,
  pageName,
  projectSetting = {},
}) {
  if (!pageName) {
    console.error(
      `From pages builder worker buildPageAsBlobForSecrviceWorker : no page name founded`,
    );
  }
  // const page = projectData.pages[pageName];
  const pageContent = await buildPageContentFromData({
    page: pageName,
    projectData,
    editorData,
    projectSetting,
  });
  // const pageKey = new URL(
  //   `/pages/${pageName}.html`,
  //   self?.origin || window?.origin
  // ).pathname
  //   .split("/")
  //   .pop();

  return {
    [`${pageName}.html`]: new File([pageContent], `${pageName}.html`, {
      type: "text/html",
    }),
  };
}

/**
 * @param {number} projectId
 * @returns {Promise<import('@/helpers/types').StorageDetails>}
 */
export async function getStorageDetails(projectId) {
  const storageDetails = await navigator.storage.estimate();
  // const projectLength = await db.projects.count();
  // const quotaPerProject = toMB(storageDetails.quota) / projectLength;
  // const currentProject = await db.projects.get(projectId);
  // const currentProjectSize = await getTotalSizeProject(currentProject);

  const quotaInMB = toMB(storageDetails.quota);
  const usageInMB = toMB(storageDetails.usage);

  // const projectsFolder = await opfs.getFolder(await opfs.root, "projects");
  const projectsLength = (await opfs.getAllFolders("projects")).length;
  const availableInStorageMB = quotaInMB - usageInMB;

  // const projectsFolderSize = await opfs.getFolderSize(getProjectRoot());
  const quotaPerProject = MAX_UPLOAD_SIZE;

  const currentProjectSize = await getTotalSizeProject(+projectId);
  const assetsRoot = await opfs.getFolder(defineRoot(`assets`));
  const filesLength = (await assetsRoot.children()).length;

  //  getFilesSize(
  //   currentProject?.assets?.map?.((asset) => asset.file) || []
  // ).MB;
  const projectSpace =
    availableInStorageMB > quotaPerProject
      ? quotaPerProject
      : availableInStorageMB;
  const availableSize = projectSpace - currentProjectSize;
  const totalAviableSpace = availableSize < 0 ? 0 : availableSize;

  return {
    usage: storageDetails.usage,
    quota: storageDetails.quota,
    usageInMB: toMB(storageDetails.usage),
    usageInGB: toGB(storageDetails.usage),
    quotaInMB: toMB(storageDetails.quota),
    quotaInGB: toGB(storageDetails.quota),
    availableSpaceInMB: Math.ceil(totalAviableSpace),
    availableSpaceInGB: toGB(Math.ceil(totalAviableSpace)),
    usedSpace: currentProjectSize,
    projectSpace,
    filesLength,
  };
}

export async function sendDataToServiceWorker(data) {
  navigator.serviceWorker.controller.postMessage({
    command: "setVar",
    props: {
      obj: data,
    },
  });
}

export function inlineWorker(callback = () => {}, scope = {}) {
  let strScope = ``;
  for (const key in scope) {
    strScope += `const  ${key} = ${serializeJavascript(scope[key])};\n`;
  }
  const code = `${strScope} (${callback.toString()})()`;
  console.log("code  : ", code);

  const urlCode = URL.createObjectURL(
    new Blob([code], {
      type: "application/javascript",
    }),
  );

  const worker = new Worker(urlCode, { credentials: "omit" });
  return {
    worker,
    revoker() {
      URL.revokeObjectURL(urlCode);
      worker.terminate();
    },
  };
}

/**
 *
 * @param {string} path
 * @param {import('jszip').JSZipObject} file
 */

/**
 *
 * @param {{
 * pageName:string,
 * file:import('jszip').JSZipObject | Blob | File,
 * css : {
 *  [key : string]:import('jszip').JSZipObject
 * } | undefined,
 * js : {
 *  [key : string]:import('jszip').JSZipObject
 * } | undefined,
 * }} param0
 * @returns
 */
export async function buildPage({ pageName, file, css, js }) {
  const { parseHTML } = await import("linkedom");
  const isJSZipObject = file.async && file.async instanceof Function;
  const isBlobOrFile = file instanceof Blob || file instanceof File;
  const name = pageName.toLowerCase();
  console.log(
    "is instance from : ",
    file.async && file.async instanceof Function,
    file instanceof Blob,
    file instanceof File,
  );
  const content = isJSZipObject
    ? await file.async("text")
    : isBlobOrFile
      ? await file.text()
      : file; // Assuming file is a string if not a Blob or JSZipObject
  if (!content) {
    throw new Error(`File is empty`);
  }
  const pageCss = css
    ? new Blob([await css[`css/${pageName}.css`].async("blob")], {
        type: "text/css",
      })
    : new Blob([""], { type: "text/css" });

  const pageJs = js
    ? new Blob([await js[`js/${pageName}.js`].async("blob")], {
        type: "application/js",
      })
    : new Blob([""], { type: "application/js" });

  const { document } = parseHTML(content);
  const pageTitle = document.title;
  const bodyAttributes = document.body.getAttributeNames().length
    ? Object.fromEntries(
        document.body
          .getAttributeNames()
          .map((attr) => [attr, document.body.getAttribute(attr)]),
      )
    : {};

  const descMetaEl = document.querySelector('meta[name="description"]');
  const descMeta = descMetaEl?.getAttribute?.("content") || "";

  const authorMetaEl = document.querySelector('meta[name="author"]');
  const authorMeta = authorMetaEl?.getAttribute?.("content") || "";

  const keywordsMetaEl = document.querySelector('meta[name="keywords"]');
  const keywordsMeta = keywordsMetaEl?.getAttribute?.("content") || "";

  /**
   *
   * @param {import('@/helpers/types').LibraryConfig} lib
   * @param {boolean} isHeader
   * @returns
   */
  // const defineJsLibs = (lib, isHeader) => {
  //   if(lib.src && lib.src.toLowerCase() == `js/${pageName}.js`) return;
  //   const isInline = !lib.src;
  //   const inlineContent = isInline ? lib.innerHTML : "";

  //   const isCDN =
  //     !isInline &&
  //     (lib.src.startsWith("http://") || lib.src.startsWith("https://"));
  //   const isDefer = lib.defer ? true : false;
  //   const isAsync = lib.async ? true : false;
  //   const name = isCDN
  //     ? ""
  //     : lib.getAttribute("name") || !isInline
  //     ? lib.src.split("/").pop().split(".").shift()
  //     : "";
  //   return {
  //     async: isAsync,
  //     defer: isDefer,
  //     header: isHeader,
  //     footer: !isHeader,
  //     id: uniqueId(`js-header-lib-${random(10000, 9999999)}`),
  //     name,
  //     inlineContent,
  //     isInline,
  //     isCDN,
  //     path: isInline ? "" : lib.src,
  //     fileUrl: isCDN ? lib.src : "",
  //     type: "js",
  //   };
  // };

  //  /**
  //  * @type {import('@/helpers/types').LibraryConfig[]}
  //  */
  // const cssLibs = [...document.querySelectorAll('link[rel="stylesheet"]')]
  //   .map((lib) => {
  //     if (!lib.href) return;
  //     // if(lib.href.startsWith("data:")) return;
  //     if(lib.href.toLowerCase() == `css/${pageName}.css`)return;
  //     const isCDN =
  //       lib.href.startsWith("http://") || lib.href.startsWith("https://");
  //     const path = isCDN ? el.href : el.href; //maybe i will put logic here
  //     return {
  //       path,
  //       isCDN,
  //     };
  //   })
  //   .filter(Boolean);

  // /**
  //  * @type {import('@/helpers/types').LibraryConfig[]}
  //  */
  // const jsHeaderLibs = [...document.head.querySelectorAll("script")].map(
  //   (lib) => {
  //     return defineJsLibs(lib, true);
  //   }
  // ).filter(Boolean);

  // const jsFooterLibs = [...document.body.querySelectorAll("script")].map(
  //   (lib) => {
  //     return defineJsLibs(lib, false);
  //   }
  // ).filter(Boolean);

  //Remove none important els
  descMetaEl?.remove?.();
  authorMetaEl?.remove?.();
  keywordsMetaEl?.remove?.();
  document.body.querySelectorAll("script").forEach((el) => el.remove());
  document.body.querySelectorAll("style").forEach((el) => el.remove());
  document.body.querySelectorAll("link").forEach((el) => el.remove());

  console.log("helmet : ", pageTitle, descMeta, authorMeta, keywordsMeta);
  const allMeta = new Blob(
    [
      [...document.querySelectorAll("meta")]
        .map((el) => el.outerHTML)
        .join("\n"),
    ],
    { type: "text/html" },
  );

  /**
   * @type {import('@/helpers/types').InfinitelyPage}
   */
  const page = {
    html: new File([document.body.innerHTML], `${name}.html`, {
      type: "text/html",
    }),
    css: pageCss,
    js: pageJs,
    pathes: {
      html: `editor/pages/${name}.html`,
      css: `css/${name}.css`,
      js: `js/${name}.js`,
    },
    name,
    bodyAttributes,
    id: uniqueId(`page-id-${random(1000, 9999)}`),
    helmet: {
      description: descMeta,
      author: authorMeta,
      keywords: keywordsMeta,
      title: pageTitle,
      customMetaTags: allMeta,
    },
  };
  return page;
}

export function defineRoot(root = "") {
  const projectRoot = getProjectRoot();
  return `${projectRoot}/${root.replace(`${projectRoot}/`, "")}`;
}

export function getPageURLException(pageName = "") {
  if (!pageName) {
    throw new Error(`Page name is not founded!`);
  }
  return pageName.toLowerCase() == "index" ? `.` : `..`;
}

/**
 *
 * @param {string} html
 * @returns {string[]}
 */
export function chunkHtmlElements(html = "") {
  const pattern = /<([a-zA-Z0-9\-]+)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
  return html.match(pattern) || [];
}

/**
 *
 * @param {import("@/helpers/types").Project & import("@/helpers/types").WpProject} param0
 * @returns {import("@/helpers/types").Project & import("@/helpers/types").WpProject}
 */
export function getInitProjectData({
  name = "",
  description = "This is a new project created with Infinitely Editor.",
  logo = "",
  pages = {
    index: {
      // html: new Blob([``], { type: "text/html" }),
      // css: new Blob([``], { type: "text/css" }),
      // js: new Blob([``], { type: "text/javascript" }),
      pathes: {
        html: "editor/pages/index.html",
        css: "css/index.css",
        js: "js/index.js",
      },
      cmds: {},
      id: "index",
      name: "index",
      symbols: [],
      components: {},
      helmet: {},
      bodyAttributes: {},
    },
    playground: {
      // html: new Blob([``], { type: "text/html" }),
      // css: new Blob([``], { type: "text/css" }),
      // js: new Blob([``], { type: "text/javascript" }),
      pathes: {
        html: "editor/pages/playground.html",
        css: "css/playground.css",
        js: "js/playground.js",
      },
      id: "playground",
      symbols: [],
      cmds: {},
      name: "playground",
      components: {},
      helmet: {},
      bodyAttributes: {},
    },
  },
}) {
  return {
    name,
    description,
    logo,
    blocks: {},
    // cssLibraries: [],
    // jsHeaderLocalLibraries: [],
    // jsHeaderCDNLibraries: [],
    // jsFooterLocalLibraries: [],
    // jsFooterCDNLibraries: [],
    // cssFooterCDNLibraries: [],
    // cssFooterLocalLibraries: [],
    // cssHeaderCDNLibraries: [],
    // cssHeaderLocalLibraries: [],
    cssLibs: [],
    jsHeaderLibs: [],
    jsFooterLibs: [],
    pages,
    // globalCss: new Blob([``], { type: "text/css" }),
    // globalJs: new Blob([``], { type: "text/javascript" }),
    symbols: {},
    assets: [],
    dynamicTemplates: {},
    restAPIModels: [],
    symbolBlocks: [],
    globalRules: {},
    fonts: {},
    motions: {},
    interactions: {},
    inited: false,
  };
}

/**
 *
 * @param {{asJson:boolean , projectId:number , toastId:string, projectSetting : import('@/helpers/types').ProjectSetting}} props
 */
export async function uploadProjectToTMP(props) {
  const projectData = await db.projects.get(props.projectId);
  const project = await (
    await buildProject(props)
  ).generateAsync({
    compression: "STORE",
    type: "blob",
    streamFiles: true,
  });
  const formData = new FormData();
  formData.append("file", project, `${projectData.name}.zip`);
  const res = await fetch(tmp, {
    method: "POST",
    body: formData,
  });
  return res.json();
}

export function doGlobalType(libName, globalTypeName, isExportDefault = false) {
  if (!libName) throw new Error(`libName param is required`);

  const importStatement = isExportDefault
    ? `import _lf from "${libName}";`
    : `import * as _lf from "${libName}";`;
  //   const moduleDeclaration = `
  // declare module "${libName}" {
  //   ${isExportDefault ? "export default _lf;" : ""}
  // }
  // `;

  const globalDeclaration =
    globalTypeName && globalTypeName.trim().length > 0
      ? `
declare global {
  var ${globalTypeName}: typeof _lf;
}
`
      : "";

  return `
${importStatement}
${globalDeclaration}
export {};
`;
}

export function needsWrapping(code) {
  // Normalize for easier regex detection
  const clean = code.replace(/\s+/g, " ");

  // Skip if already wrapped in a module declaration
  if (/\bdeclare\s+module\s+['"][^'"]+['"]\s*{/.test(clean)) {
    return false;
  }

  // Skip if it's declaring globals only (no exports)
  if (/\bdeclare\s+(global|namespace)\b/.test(clean)) {
    return false;
  }

  // Wrap only if it has real exports (ESM or TS)
  return /\bexport\s+(default|const|class|function|interface|type|enum|namespace)\b/.test(
    clean,
  );
}

export function wrapModule(libName, code) {
  return `declare module "${libName}" {\n${code}\n}`;
}

export function hasExportDefault(code = "") {
  return /export default/gi.test(code);
}

export function styleToString(styleObj = {}) {
  return Object.entries(styleObj)
    .map(
      ([k, v]) => `${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}:${v}`,
    )
    .join(";");
}

export function isDaysAgo(date, days) {
  const now = Date.now(); // current time in ms
  const targetTime = !(date instanceof Date) ? new Date(date) : date.getTime(); // convert Date object to ms
  const daysInMs = days * 24 * 60 * 60 * 1000; // days → ms

  return now - targetTime >= daysInMs;
}

/**
 * Extract all relevant CSS rules for one or more HTML elements.
 * - Fully supports @media, @supports, @keyframes, etc.
 * - Handles pseudo selectors like :hover, :focus, etc.
 * - Designed to run inside Web Worker (no real DOM required)
 * - Very fast: parses CSS once and matches selectors in memory
 *
 * @param {Object} params
 * @param {string|string[]} params.html - HTML string or array of HTML strings
 * @param {string} params.cssCode - Raw CSS code
 * @param {boolean} [params.nested=true] - Include child elements recursively
 * @returns {Promise<{rules: any[], stringRules: string}>}
 */
export async function getElementRulesWithAst({ html, cssCode, nested = true }) {
  if (!cssCode) throw new Error("CSS code is required");

  const { parse, stringify } = await import("css"); // npm: css
  const { parseHTML } = await import("linkedom"); // npm: linkedom

  // Normalize input
  const htmlArray = Array.isArray(html) ? html : [html];

  // Parse CSS once
  const ast = parse(cssCode);

  const matchedRules = [];
  const seenSelectors = new Set();
  const stack = [];

  // --- Build initial elements stack ---
  for (const htmlString of htmlArray) {
    const { document } = parseHTML(doDocument(htmlString));
    if (document.body?.firstElementChild) {
      stack.push(document.body.firstElementChild);
    }
  }

  // --- Helper: Get all selectors for a given element ---
  const getElementSelectors = (el) => {
    const selectors = [];

    // Tag
    if (el.tagName) selectors.push(el.tagName.toLowerCase());

    // Classes
    if (el.classList?.length) {
      el.classList.forEach((cls) => selectors.push(`.${cls}`));
    }

    // ID
    if (el.id) selectors.push(`#${el.id}`);

    // Attributes
    if (el.getAttributeNames) {
      for (const name of el.getAttributeNames()) {
        const value = el.getAttribute(name);
        selectors.push(value ? `[${name}="${value}"]` : `[${name}]`);
      }
    }

    return selectors;
  };

  // --- Helper: Does a selector match this element ---
  const selectorMatches = (ruleSelector, elementSelectors) => {
    return elementSelectors.some((sel) => {
      return (
        ruleSelector === sel || // exact match
        ruleSelector.startsWith(sel + ":") || // pseudo class
        ruleSelector.includes(sel + "::") || // pseudo element
        ruleSelector.split(/\s+/).includes(sel) // part of complex selector
      );
    });
  };

  // --- Walk through CSS AST recursively ---
  const walk = (rules, parentAtRule = null, selectorsToMatch = []) => {
    for (const rule of rules) {
      // Normal CSS rule
      if (rule.type === "rule" && rule.selectors) {
        if (
          rule.selectors.some((rSel) => selectorMatches(rSel, selectorsToMatch))
        ) {
          const uniqueKey =
            (parentAtRule ? parentAtRule.type : "root") +
            "|" +
            rule.selectors.join(",");

          if (!seenSelectors.has(uniqueKey)) {
            seenSelectors.add(uniqueKey);

            if (parentAtRule) {
              // Clone parent at-rule and only include this rule
              const cloned = JSON.parse(JSON.stringify(parentAtRule));
              cloned.rules = [rule];
              matchedRules.push(cloned);
            } else {
              matchedRules.push(rule);
            }
          }
        }
      }

      // Nested @media / @supports / etc.
      if (rule.rules) {
        walk(rule.rules, rule, selectorsToMatch);
      }

      // Keyframes, font-face, layer → always include
      if (["keyframes", "font-face", "layer"].includes(rule.type)) {
        const key = JSON.stringify(rule);
        if (!matchedRules.find((r) => JSON.stringify(r) === key)) {
          matchedRules.push(rule);
        }
      }
    }
  };

  // === Main Matching Loop ===
  while (stack.length > 0) {
    const el = stack.pop();
    if (!el) continue;

    const selectors = getElementSelectors(el);

    if (nested && el.children?.length) {
      stack.push(...Array.from(el.children));
    }

    walk(ast.stylesheet.rules, null, selectors);
  }

  // Build filtered AST
  const filteredAst = {
    type: "stylesheet",
    stylesheet: { rules: matchedRules },
  };

  return {
    rules: matchedRules,
    stringRules: stringify(filteredAst),
  };
}

/**
 *
 * @param {{elementsHTML : string | string[]  , cssCode:string}} param0
 * @returns
 */
export async function extractElementStyles({ elementsHTML, cssCode }) {
  if (!elementsHTML) return { rules: [], stringRules: "" };
  const { parse, stringify } = await import("css"); // npm: css
  const { parseHTML } = await import("linkedom"); // npm: linkedom

  // لو العنصر جاي كـ array، نجمعه
  const htmlString = Array.isArray(elementsHTML)
    ? elementsHTML.join("")
    : elementsHTML;

  // نجهز DOM وهمي
  const { document } = parseHTML(doDocument(htmlString));
  const root = document.firstElementChild;

  // نجمع كل العناصر (الابن + الأحفاد)
  const allElements = [root, ...root.querySelectorAll("*")];

  // نجمع جميع selectors الممكنة (id, class, attributes)
  const selectorsToMatch = new Set();
  allElements.forEach((el) => {
    // الكلاسات
    el.classList.forEach((cls) => selectorsToMatch.add(`.${cls}`));

    // id
    if (el.id) selectorsToMatch.add(`#${el.id}`);

    // attributes
    [...el.attributes].forEach((attr) => {
      selectorsToMatch.add(
        `[${attr.name}${attr.value ? `="${attr.value}"` : ""}]`,
      );
    });
  });

  // Parse الـCSS مرة واحدة
  const ast = parse(cssCode);
  const matchedRules = [];

  /**
   * recursive function to walk nested rules
   */
  const walk = (rules, parentAtRule = null) => {
    for (const rule of rules) {
      if (rule.type === "rule" && rule.selectors) {
        // لو أي selector موجود ضمن العنصر أو ولاده
        const match = rule.selectors.some((sel) =>
          [...selectorsToMatch].some((target) => sel.includes(target)),
        );

        if (match) {
          if (parentAtRule) {
            const cloned = JSON.parse(JSON.stringify(parentAtRule));
            cloned.rules = [rule];
            matchedRules.push(cloned);
          } else {
            matchedRules.push(rule);
          }
        }
      }

      // لو فيه nested rules زي media queries
      if (rule.rules) {
        walk(rule.rules, rule);
      }

      // قواعد خاصة زي keyframes أو font-face أو layer
      if (["keyframes", "font-face", "layer"].includes(rule.type)) {
        matchedRules.push(rule);
      }
    }
  };

  walk(ast.stylesheet.rules);

  const filteredAst = {
    type: "stylesheet",
    stylesheet: { rules: matchedRules },
  };

  return {
    rules: matchedRules,
    stringRules: stringify(filteredAst),
  };
}

export function infinitelyCallback(callback = () => {}, timeout = 0) {
  if (window.requestIdleCallback) {
    return requestIdleCallback(callback, { timeout });
  } else {
    return setTimeout(callback, timeout);
  }
}

export function getStringSizeBytes(str) {
  return new Blob([str]).size;
}

export function svgToDataURL(svg) {
  const url = "data:image/svg+xml;base64," + btoa(svg);
  return url;
}

export function deepValues(obj = {}) {
  return flatMapDeep(obj, (val) => (isObject(val) ? deepValues(val) : val));
}

export function toQueryParams(obj) {
  return Object.entries(obj)
    .map(
      ([key, value]) =>
        encodeURIComponent(key) + "=" + encodeURIComponent(value),
    )
    .join("&");
}

/**
 *
 * @param {{data : {
 * name:string,
 * description:string,
 * projectSetting:import('@/helpers/types').ProjectSetting
 * id:number;
 * projectData:import('@/helpers/types').WpProject
 * app_type:string,
 * wp_meta:{
 * website_url: string,
 * username: string,
 * password: string,
 *  app_password: string,
 * }
 * }}} param0
 */
export async function initMainAndGlobalFilesForWp({ data }) {
  const id = data.id;
  const attributes = {};
  // Build main (header) scripts
  const mainHeaderScripts = await Promise.all(
    buildWpHeaderScripts({
      projectSetting: data.projectSetting,
    }).map(async (item) => {
      const blob = await (await fetch(item.localUrl)).blob();
      if (isBoolean(item.condition)) {
        if (item.attributes) {
          attributes[fileNameToMediaSlug(item.name)] = item.attributes;
        }
        if (item.condition) {
          return new File([blob], item.name, { type: blob.type });
        } else {
          return new File([" "], item.name, { type: blob.type });
        }
      }
      return new File([blob], item.name, { type: blob.type });
    }),
  );

  // Build main (footer) scripts. External scripts keep their canonical CDN URL
  // in the saved config and are never downloaded into WordPress uploads.
  const wpScriptDefinitions = buildWpScripts({
    projectSetting: data.projectSetting,
  });
  const externalScriptConfigs = getExternalWpScriptConfigs({
    projectSetting: data.projectSetting,
  });
  const mainScripts = await Promise.all(
    wpScriptDefinitions
      .filter((item) => !item.external)
      .map(async (item) => {
        const blob = await (await fetch(item.localUrl)).blob();
        if (isBoolean(item.condition)) {
          if (item.attributes) {
            attributes[fileNameToMediaSlug(item.name)] = item.attributes;
          }
          if (item.condition) {
            return new File([blob], item.name, { type: blob.type });
          } else {
            return new File([" "], item.name, { type: blob.type });
          }
        }
        return new File([blob], item.name, { type: blob.type });
      }),
  );

  // Build style files. This file is uploaded into wp-content/uploads/YYYY/MM,
  // so relative ../fonts URLs would point at the wrong directory and filename.
  const fontsCss = new File(
    [
      getFonts(data.projectData, "", { preferAbsoluteUrls: true }) || " ",
    ],
    "fonts.css",
    {
      type: "text/css",
    },
  );

  const mainStyles = await Promise.all(
    buildWpStyles({
      projectSetting: data.projectSetting,
    }).map(async (item) => {
      const blob = await (await fetch(item.localUrl)).blob();
      if (isBoolean(item.condition)) {
        if (item.attributes) {
          attributes[fileNameToMediaSlug(item.name)] = item.attributes;
        }
        if (item.condition) {
          return new File([blob], item.name, { type: blob.type });
        } else {
          return new File([" "], item.name, { type: blob.type });
        }
      }
      return new File([blob], item.name, { type: blob.type });
    }),
  );

  // const infinitelyStyles = new File(
  //   [
  //     data.projectSetting.include_canvas_styles_in_build_file
  //       ? await (await fetch("/styles/style.css")).blob()
  //       : " ",
  //   ],
  //   "infinitely.css",
  //   { type: "text/css" },
  // );

  // const globalRules = new File(
  //   [
  //     !data.projectSetting.enable_tailwind
  //       ? await (await fetch(`/styles/global-rules.css`)).blob()
  //       : " ",
  //   ],
  //   "global-rules.css",
  //   { type: "text/css" },
  // );

  // Build global files
  const gCss = new File([" html{ --_init: 0} "], "global.css", {
    type: "text/css",
  });
  const gJs = new File(["console.log('global.js')"], "global.js", {
    type: "application/javascript",
  });

  const globals = [
    !isPlainObject(data.projectData.globalCss) ? gCss : null,
    !isPlainObject(data.projectData.globalJs) ? gJs : null,
  ].filter(Boolean);

  // Collect all files to upload
  const allFiles = [
    ...mainHeaderScripts,
    ...mainScripts,
    fontsCss,
    ...mainStyles,
    // infinitelyStyles,
    // globalRules,
    ...globals,
  ];

  // Upload all files in one API call
  const uploadRes = await wp_upload_multiple_files({
    projectId: id,
    files: allFiles,
  });

  if (!uploadRes.success) {
    throw new Error(
      `Failed to upload media files: ${JSON.stringify(uploadRes)}`,
    );
  }

  /**
   * @type {{[slug: string]: import('@/helpers/types').InfinitelyWpMedia}}
   */
  const files = uploadRes.files;

  const headerCDN = externalScriptConfigs;

  /**
   * @type {import('@/helpers/types').WpProject}
   */
  const newUpdatedConfig = {
    mainEditorScripts: {
      footer: [],
      header: [...headerCDN],
    },
    mainEditorStyles: [],
  };

  // Map main scripts to footer
  for (const script of mainScripts) {
    const slug = fileNameToMediaSlug(script.name);
    if (files[slug]) {
      newUpdatedConfig.mainEditorScripts.footer.push({
        ...files[slug],
        attributes: attributes[slug],
      });
    }
  }

  // Map main header scripts to header
  for (const script of mainHeaderScripts) {
    const slug = fileNameToMediaSlug(script.name);
    if (files[slug]) {
      newUpdatedConfig.mainEditorScripts.header.push({
        ...files[slug],
        attributes: attributes[slug],
      });
    }
  }

  // Map style files
  const styleFiles = [fontsCss, ...mainStyles]; //infinitelyStyles, globalRules];
  for (const file of styleFiles) {
    const slug = fileNameToMediaSlug(file.name);
    if (files[slug]) {
      newUpdatedConfig.mainEditorStyles.push({ ...files[slug] });
    }
  }

  // Map global files
  const gCssSlug = fileNameToMediaSlug(gCss.name);
  const gJsSlug = fileNameToMediaSlug(gJs.name);

  if (files[gCssSlug]) {
    newUpdatedConfig.globalCss = { ...files[gCssSlug] };
  }

  if (files[gJsSlug]) {
    newUpdatedConfig.globalJs = { ...files[gJsSlug] };
  }
  console.log("script config update : ", newUpdatedConfig, files);

  return {
    success: true,
    files,
    config: newUpdatedConfig,
  };
}

export function objToAttributes(objAttrs = {}) {
  return Object.entries(objAttrs)
    .map(([key, value]) => `${key} = "${value}"`)
    .join(" ");
}

export function functionToString(callback = () => {}) {
  return callback.toString();
}

export function functionFromString(callback = "()=>{}", ...params) {
  return new Function(`return ${callback} `)()(...params);
}

export function createRestartableAsync(fn) {
  let running = false;
  let rerun = false;
  let lastArgs = null;

  async function runner(...args) {
    lastArgs = args;

    if (running) {
      rerun = true;
      return;
    }

    running = true;
    rerun = false;

    try {
      await fn(...lastArgs);
    } finally {
      running = false;

      if (rerun) {
        rerun = false;
        runner(...lastArgs);
      }
    }
  }

  return runner;
}

export function mediaSlugToFileName(slug = "") {
  return slug.replaceAll("-", ".");
}

export function fileNameToMediaSlug(slug = "") {
  return slug.replaceAll(".", "-");
}

export function normalizeComponent(node) {
  if (!node || typeof node !== "object") return node;

  if (node.components) {
    if (!Array.isArray(node.components)) {
      node.components = [node.components];
    }

    node.components = node.components.map(normalizeComponent);
  }

  return node;
}

export function normalizeComponentsTree(components) {
  if (!Array.isArray(components)) return [];
  return components.map(normalizeComponent);
}

/**
 *
 * @param {number} projectId
 * @param {(project : import('@/helpers/types').WpProject)=>any} callack
 */
export async function doInWordpressAsyncInWorker(
  projectId,
  callack = async () => {},
) {
  if (!projectId) {
    throw new Error(`Project id not founded in doInWordpressAsyncInWorker`);
  }

  const app = await db.projects.get(projectId);
  if (app.app_type === "wordpress") {
    await callack(app);
  }
}

/**
 *
 * @param {number} projectId
 * @param {(project : import('@/helpers/types').Project)=>any} callack
 */
export async function doInNormalAsyncInWorker(
  projectId,
  callack = async () => {},
) {
  if (!projectId) {
    throw new Error(`Project id not founded in doInNormalAsyncInWorker`);
  }

  const app = await db.projects.get(projectId);
  if (!app.app_type || app.app_type === "normal") {
    try {
      await callack(app);
    } catch (error) {
      console.error(error);
      throw error;
    }
  }
}

export async function isProjectExist(projectId) {
  return Boolean(await db.projects.get(projectId));
}

export const groupArrayAsObject = (groupArray = [], targetKey) =>
  groupArray.reduce((acc, curr) => {
    if (!acc[curr[targetKey]]) acc[curr[targetKey]] = [];
    acc[curr[targetKey]].push(curr);
    return acc;
  }, {});

export function cleanUrl(url) {
  return url.split("?")[0];
}

/**
 * Builds a CSS string from the themes object.
 * @param {import('@/helpers/types').Themes} themes
 * @returns {string} The generated CSS text
 */
export const buildThemesCss = (themes) => {
  if (!themes) return "";

  const cssBlocks = [];

  const slugify = (text) => {
    return String(text || "")
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^\w-]+/g, "")
      .replace(/--+/g, "-")
      .replace(/^-+/, "")
      .replace(/-+$/, "");
  };

  const formatCssVar = (key) => {
    const cleanKey = String(key).trim();
    return cleanKey.startsWith("--") ? cleanKey : `--${cleanKey}`;
  };

  const buildVariablesBlock = (categories, indent = "  ") => {
    const lines = [];
    for (const category of categories || []) {
      if (!category.vars || typeof category.vars !== "object") continue;

      // Get category name and slugify it to be CSS-safe
      const categorySlug = slugify(category.name || category.id);

      for (const [key, value] of Object.entries(category.vars)) {
        if (
          value !== undefined &&
          value !== null &&
          String(value).trim() !== ""
        ) {
          const rawKey = String(key).trim();
          // Variables authored as absolute names (--color-primary) keep their
          // exact CSS name. Category-relative keys (primary) are still prefixed
          // with the category slug (--colors-primary), which is what the Themes
          // panel creates. Both forms are supported so an agent-created theme
          // and the var(--...) references it writes always resolve.
          const absolute = rawKey.startsWith("--");
          const keySlug = slugify(absolute ? rawKey.slice(2) : rawKey);

          const finalKey = absolute
            ? keySlug
              ? `--${keySlug}`
              : ""
            : categorySlug
              ? `${categorySlug}-${keySlug}`
              : keySlug;

          if (finalKey) {
            lines.push(`${indent}${formatCssVar(finalKey)}: ${value};`);
          }
        }
      }
    }
    return lines.join("\n");
  };

  // ==========================================
  // 1. ROOT THEME (Global Fallbacks)
  // ==========================================
  if (themes.root) {
    if (
      Array.isArray(themes.root.root_categories) &&
      themes.root.root_categories.length > 0
    ) {
      const vars = buildVariablesBlock(themes.root.root_categories);
      if (vars) {
        cssBlocks.push(`/* Global Root Variables */\n:root {\n${vars}\n}`);
      }
    }

    // Root Modes
    if (themes.root.modes && typeof themes.root.modes === "object") {
      for (const [modeName, mode] of Object.entries(themes.root.modes)) {
        if (
          !mode ||
          !Array.isArray(mode.categories) ||
          mode.categories.length === 0
        )
          continue;

        const modeSlug = slugify(modeName);
        const modeSelectors = [`:root[data-mode="${modeSlug}"]`];

        const vars = buildVariablesBlock(mode.categories);
        if (vars) {
          cssBlocks.push(
            `/* Root Mode: ${modeName} */\n${modeSelectors.join(",\n")} {\n${vars}\n}`,
          );
        }
      }
    }
  }

  // ==========================================
  // 2. CONFIG THEMES
  // ==========================================
  if (Array.isArray(themes.config)) {
    for (const theme of themes.config) {
      const slug = slugify(theme.name || theme.id);

      // Theme Base Selectors
      const themeSelectors = [`[data-theme="${slug}"]`];
      if (theme.is_default) {
        themeSelectors.unshift(":root");
      }

      // Theme Base Variables
      if (
        Array.isArray(theme.root_categories) &&
        theme.root_categories.length > 0
      ) {
        const vars = buildVariablesBlock(theme.root_categories);
        if (vars) {
          cssBlocks.push(
            `/* Theme: ${theme.name} */\n${themeSelectors.join(",\n")} {\n${vars}\n}`,
          );
        }
      }

      // Theme Modes
      if (theme.modes && typeof theme.modes === "object") {
        for (const [modeName, mode] of Object.entries(theme.modes)) {
          if (
            !mode ||
            !Array.isArray(mode.categories) ||
            mode.categories.length === 0
          )
            continue;

          const modeSlug = slugify(modeName);
          const modeSelectors = [
            `[data-theme="${slug}"][data-mode="${modeSlug}"]`,
          ];

          if (theme.is_default) {
            modeSelectors.unshift(`:root[data-mode="${modeSlug}"]`);
          }

          // NEW: If this mode is the default mode, apply it to the base theme selector
          if (mode.is_default) {
            modeSelectors.unshift(`[data-theme="${slug}"]`);
            if (theme.is_default) {
              modeSelectors.unshift(`:root`);
            }
          }

          const vars = buildVariablesBlock(mode.categories);
          if (vars) {
            cssBlocks.push(
              `/* Theme: ${theme.name} | Mode: ${modeName} ${mode.is_default ? "(Default)" : ""} */\n${modeSelectors.join(",\n")} {\n${vars}\n}`,
            );
          }
        }
      }
    }
  }

  return cssBlocks.join("\n\n");
};

export async function htmlToGrapesJS(html) {
  const { parseHTML } = await import("linkedom");

  const { document } = parseHTML(`
    <!doctype html>
    <html>
      <body>${html}</body>
    </html>
  `);

  function parseNode(node) {
    // Text
    if (node.nodeType === 3) {
      const content = node.textContent;

      if (!content?.trim()) return null;

      return {
        type: "text",
        content,
      };
    }

    // Element
    if (node.nodeType !== 1) {
      return null;
    }

    const component = {
      tagName: node.tagName.toLowerCase(),
    };

    // Attributes
    if (node.attributes?.length) {
      component.attributes = {};

      for (const attr of node.attributes) {
        component.attributes[attr.name] = attr.value;
      }
    }

    // Children
    const components = [];

    for (const child of node.childNodes) {
      const parsed = parseNode(child);

      if (parsed) {
        components.push(parsed);
      }
    }

    if (components.length) {
      component.components = components;
    }

    return component;
  }

  return Array.from(document.body.childNodes).map(parseNode).filter(Boolean);
}

export function fixHTML(html = "") {
  const dom = parseDocument(html, {
    decodeEntities: true,
    lowerCaseAttributeNames: false,
    recognizeSelfClosing: true,
  });

  return render(dom, {
    encodeEntities: true,
    decodeEntities: true,
  });
}
