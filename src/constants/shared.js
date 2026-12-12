import { isChrome } from "@/helpers/bridge";

/**
 * Extensions the builder uploads to WordPress that the bundled `mime` package
 * does not know. The MIME values are mirrored by the compatibility plugin so
 * WordPress stores the same `post_mime_type` on every host.
 */
export const CUSTOM_UPLOAD_MIMES = Object.freeze({
  splinecode: "application/vnd.spline.scene",
  spline: "application/vnd.spline.scene",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  usdz: "model/vnd.usdz+zip",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  eot: "application/vnd.ms-fontobject",
});

/**
 * @param {string} fileName
 * @returns {string} Known custom MIME type, or an empty string.
 */
export function getCustomUploadMimeType(fileName = "") {
  const extension = String(fileName).split(".").pop()?.toLowerCase();
  return (extension && CUSTOM_UPLOAD_MIMES[extension]) || "";
}

/**
 * Normalizes MIME values before they reach FormData. A null File.type becomes
 * the literal string "null" in Electron's manual multipart serializer, which
 * some WordPress stacks reject.
 *
 * @param {string} fileName
 * @param {string} [detectedType]
 * @param {string} [fallback]
 */
export function getUploadMimeType(
  fileName = "",
  detectedType = "",
  fallback = "application/octet-stream",
) {
  const custom = getCustomUploadMimeType(fileName);
  if (custom) return custom;

  const value = String(detectedType || "").trim().toLowerCase();
  if (!value || value === "null" || value === "*/*") return fallback;
  return value;
}

export const current_project_id = `currentProjectId`;
export const gsap_animation_state = "gsap_animation_state";
export const current_page_id = `currentPageId`;
export const wp_meta = `wp_meta`;
export const wp_page_config = `wp_page_config`;
export const wp_edite_mode = `wp_edite_mode`;
export const app_type = `app_type`;
export const current_symbol_rule = "current-symbol-rule";
export const current_page_helmet = "current-page-helmet";
export const current_wp_page_helmet_id = "current-wp-page-helmet-id";
export const current_symbol_id = "current_symbol_id";
export const current_template_id = `current_template_id`;
export const current_dynamic_template_id = `current-dynamic-template-id`;
export const wp_rest_base_edite = `wp_rest_base_edite`;
export const types_not_allowed = [
  "inf_template",
  "inf_blocks",
  "inf_symbols",
  "inf_motions",
  "wp_font_face",
  "wp_font_family",
  "wp_navigation",
  "wp_global_styles",
  "wp_template_part",
  "wp_template",
  "wp_block",
  "nav_menu_item",
  "attachment",
  "inf_snippets",
];

//Attributes
export const inf_symbol_Id_attribute = `inf-symbol-id`;
export const inf_symbol_instance_Id_attribute = `inf-symbol-instance-id`;
export const inf_bridge_id = `inf-bridge-id`;
export const inf_class_name = `inf-class-name`;
export const inf_template_id = `inf-template-id`;
export const inf_template_name = `inf-template-name`;
export const inf_css_urls = `inf-css-urls`;
export const inf_build_url = `inf-build-url`;
export const inf_cmds_id = `inf-cmds-id`;
export const inf_style_my_child = "inf-style-my-child";
export const inf_tokens_container = "inf-tokens-container"; //for wp
export const inf_tokens_ignore = "inf-tokens-ignore";
export const inf_css_tokens_container = "inf-css-tokens-container";
export const inf_css_tokens_ignore = "inf-css-tokens-ignore";
export const wp_token_vars = "wp-token-vars";
export const data_disable_scripting = `data-disable-scripting`;
export const motionId = "motion-id";
export const mainMotionId = "main-motion-id";
export const interactionId = "interaction-id";
export const interactionInstanceId = "interaction-instance-id";
export const mainInteractionId = "main-interaction-id";
export const motionInstanceId = "motion-instance-id";

export const global_settings = "global_settings";
export const project_settings = "project_settings";
export const preview_url = "preview_url";
export const is_installation_checked = "is_installation_checked";
export const dbx_sign_in_state = "dbx_sign_in_state";
export const dropbox_token = "dropbox_token";
export const dropbox_refresh_token = "dropbox_refresh_token";
export const dropbox_code_verifier = "dropbox_code_verifier";
export const global_types = [
  { nameWithoutExt: "gsap", globalName: "gsap" },
  { nameWithoutExt: "swiper", globalName: "swiper" },
];
export const viewEvents = ["enterview", "leaveview", "view"];
export const heading_tags = ["h1", "h2", "h3", "h4", "h5", "h6"];
export const text_tags = [
  ...heading_tags,
  "p",
  // "span",
  // "strong",
  // "em",
  // "b",
  // "i",
  // "small",
  // "mark",
  // "del",
  // "ins",
  // "sub",
  // "sup",
  // "code",
  // "kbd",
  // "samp",
  // "var",
  // "cite",
  // "q",
  // "abbr",
  // "dfn",
  // "time",
  // "address",
  // "blockquote",
  // "pre",
  // "article",
];
export const editorComponentProps = [
  "draggable",
  "droppable",
  "editable",
  "layerable",
  "selectable",
  "hoverable",
  "copyable",
  "removable",
  "badgeable",
];
export const media_types = ["video", "audio", "iframe"];
export const headersProps = [
  "accept-ranges",
  "access-control-allow-origin",
  "cache-control",
  "content-encoding",
  "content-length",
  "content-type",
  "date",
  "etag",
  "last-modified",
  "server",
  "set-cookie",
  "strict-transport-security",
  "x-content-type-options",
  "x-frame-options",
];

export const LLM_PROVIDERS = [
  "openai",
  "google",
  "anthropic",
  "openrouter",
  "groq",
  "ollama",
  "xai",
  "deepseek",
  "nvidia",
  "opencode",
  "opencode-cli",
  "cerebras",
];

export const CANVAS_TRANSITION_DURATION = 350; //ms

export const mainScripts = [
  "/scripts/infImport.js",
  "/scripts/alpine.js",
  "/scripts/test.js",
];

export const codeEditorScripts = [
  "/scripts/infinitely.js",
  "/scripts/petite-router.js",
];
export const gsapScripts = [
  "/scripts/gsap.min.js",
  "/scripts/scrollTrigger.min.js",
  "/scripts/splitText.min.js",
  // "https://cdn.jsdelivr.net/npm/gsap@latest/dist/gsap.min.js",
  // "https://cdn.jsdelivr.net/npm/gsap@latest/dist/ScrollTrigger.min.js",
];

export const mainScriptsForEditor = [
  "/scripts/infinitely.js",
  "/scripts/dev.js",

  ...gsapScripts,
  "/scripts/gsapRuner.dev.js",
  "/scripts/pVuePlugins.js",
  "/scripts/p-vue.js",
  "/scripts/pvMount.js",
  // '/scripts/test.js',
  //  "/scripts/previewHmr.dev.js", used only in buildPageData in bridge.js
];

export const preivewScripts = [
  ///Unused until now
  "/scripts/infinitely.js",
  "/scripts/dev.js",

  ...gsapScripts,
  "/scripts/initGsap.js",
  "/scripts/pVuePlugins.js",
  "/scripts/p-vue.js",
  "/scripts/initPVue.js",
  "/scripts/previewHmr.dev.js",
  // {
  //   src: "/scripts/spline-viewer.js",
  //   type: "module",
  // },
];

export const pVueScripts = [
  "/scripts/pVuePlugins.js",
  "/scripts/p-vue.js",
  "/scripts/initPVue.js",
];

export const MAX_UPLOAD_SIZE = 250;
export const MAX_FILE_SIZE = isChrome() ? 50 : 5;
export const MAX_FILES_COUNT = 500;

/**
 * Spline scene files are versioned by schema. The old 1.10.27 viewer only
 * understands schema 116, while current exported scenes use schema 136. Pin the
 * exact viewer/runtime pair so exports are reproducible and cannot silently
 * regress when Spline publishes a breaking release.
 */
export const SPLINE_VIEWER_VERSION = "2.0.218";
export const SPLINE_VIEWER_CDN_URL = `https://cdn.spline.design/@splinetool/viewer@${SPLINE_VIEWER_VERSION}/build/spline-viewer.js`;

/**
 * True for saved media records that represent a viewer which must stay on its
 * canonical CDN. Used to ignore stale locally uploaded copies in old projects.
 */
export function isExternalManagedScript(script = {}) {
  const identity = `${script?.slug || ""} ${script?.name || ""} ${
    script?.source_url || ""
  } ${script?.fileUrl || ""}`.toLowerCase();

  return (
    identity.includes("spline-js.js") ||
    identity.includes("@splinetool/viewer") ||
    /(?:\s|^)spline-js(?:\s|$)/.test(identity)
  );
}

/**
 * Scripts marked `external` must never be downloaded into uploads/ or a static
 * export. Spline's viewer dynamically imports sibling chunks (`process.js`,
 * etc.) relative to its own URL, so self-hosting only the entry file breaks it.
 */
export function getExternalWpScriptConfigs({ projectSetting = {} } = {}) {
  const now = new Date().toISOString();

  return buildWpScripts({ projectSetting })
    .filter((script) => script.external && script.condition !== false)
    .map((script) => ({
      source_url: script.localUrl,
      fileUrl: script.localUrl,
      link: script.localUrl,
      date: now,
      id: null,
      modified: now,
      slug: String(script.name || "")
        .replaceAll(".", "-")
        .toLowerCase(),
      title: script.name,
      caption: script.caption || script.name,
      isCDN: true,
      attributes: script.attributes || {},
    }));
}

export const loading_project_msg = `Loading project please wait...`;
export const project_successfully_build_msg = `Project built successfully`;
export const project_faild_build_msg = `Project faild to build successfully`;
export const file_deleted_success_msg = `File deleted successfully`;
export const apps = ["normal", "wordpress"];
export const WP_DEFAULT_TEMPLATES = [
  // ========== GLOBAL ==========
  {
    key: "index",
    label: "Index (Fallback)",
    description: "Fallback template for all content",
    type: "global",
    slug: "index",
    appliesTo: "all",
  },

  // ========== SINGULAR ==========
  {
    key: "singular",
    label: "Singular (All Single Items)",
    description: "All single posts, pages, and custom post types",
    type: "singular",
    slug: "singular",
    appliesTo: "any",
  },
  {
    key: "single",
    label: "Single Post",
    description: "Blog posts only",
    type: "singular",
    slug: "single",
    appliesTo: "post",
  },
  {
    key: "page",
    label: "Page",
    description: "Static pages",
    type: "singular",
    slug: "page",
    appliesTo: "page",
  },

  // ========== ARCHIVES ==========
  {
    key: "archive",
    label: "Archive (All)",
    description: "All archives fallback",
    type: "archive",
    slug: "archive",
    appliesTo: "all",
  },
  {
    key: "home",
    label: "Blog Home",
    description: "Posts index (/blog)",
    type: "archive",
    slug: "home",
    appliesTo: "post",
  },
  {
    key: "front-page",
    label: "Front Page",
    description: "Site homepage",
    type: "singular",
    slug: "front-page",
    appliesTo: "site",
  },

  // ========== TAXONOMY ==========
  {
    key: "category",
    label: "Category Archive",
    description: "Category pages",
    type: "taxonomy",
    slug: "category",
    appliesTo: "category",
  },
  {
    key: "tag",
    label: "Tag Archive",
    description: "Tag pages",
    type: "taxonomy",
    slug: "tag",
    appliesTo: "post_tag",
  },
  {
    key: "taxonomy",
    label: "Custom Taxonomy",
    description: "All custom taxonomies",
    type: "taxonomy",
    slug: "taxonomy",
    appliesTo: "taxonomy",
  },

  // ========== AUTHOR / DATE ==========
  {
    key: "author",
    label: "Author Archive",
    description: "Posts by author",
    type: "archive",
    slug: "author",
    appliesTo: "author",
  },
  {
    key: "date",
    label: "Date Archive",
    description: "Posts by date",
    type: "archive",
    slug: "date",
    appliesTo: "date",
  },

  // ========== SEARCH / 404 ==========
  {
    key: "search",
    label: "Search Results",
    description: "Search results page",
    type: "system",
    slug: "search",
    appliesTo: "search",
  },
  {
    key: "404",
    label: "404 Not Found",
    description: "Page not found",
    type: "system",
    slug: "404",
    appliesTo: "error",
  },
];
export const makeCPTTemplates = (postTypes = []) =>
  postTypes.flatMap((type) => [
    {
      key: `single-${type}`,
      label: `Single ${type}`,
      description: `Single ${type} page`,
      type: "singular",
      slug: `single-${type}`,
      appliesTo: type,
    },
    {
      key: `archive-${type}`,
      label: `${type} Archive`,
      description: `${type} archive page`,
      type: "archive",
      slug: `archive-${type}`,
      appliesTo: type,
    },
  ]);

// /**
//  *
//  * @param {{
//  * projectSetting:import('@/helpers/types').ProjectSetting
//  * disablePvue:boolean,
//  * disableGsapCore:boolean,
//  * disableGsapScrollTrigger:boolean,
//  * inserts:{
//  *  index:number,
//  *  item:{
//  *  name:string,
//  *  content:string,
//  *  localUrl:string,
//  *  buildUrl:string,
//  *  },
//  *}[]
//  * }} param0
//  *
//  * @returns {{name:string, localUrl:string , buildUrl?:string}[]}
//  */
// export const buildScripts = ({ projectSetting = {}, inserts = [] }) => {
//   let scripts = [
//     {
//       name: "infinitely.js",
//       localUrl: "/scripts/infinitely.js",
//     },
//     {
//       name: "dev.js",
//       localUrl: "/scripts/dev.js",
//     },

//     ...(projectSetting.enable_swiperjs
//       ? [
//         {
//           name: "swiper.js",
//           localUrl:
//             "https://cdn.jsdelivr.net/npm/swiper@latest/swiper-bundle.min.js",
//         },

//         {
//           name: "swiper-element.js",
//           localUrl:
//             "https://cdn.jsdelivr.net/npm/swiper@latest/swiper-element-bundle.min.js",
//         },
//       ]
//       : []),
//     ...(projectSetting.enable_spline_viewer
//       ? [
//         {
//           name: "spline.js",
//           localUrl:
//             "https://cdn.spline.design/@splinetool/viewer@2.0.218/build/spline-viewer.js",
//         },
//       ]
//       : []),

//     ...((!projectSetting.disable_gsap_core && [
//       {
//         name: "gsap.min.js",
//         localUrl: "/scripts/gsap.min.js",
//       },
//     ]) ||
//       []),

//     ...((!projectSetting.disable_gsap_scrollTrigger && [
//       {
//         name: "scrollTrigger.js",
//         localUrl: "/scripts/scrollTrigger.min.js",
//       },
//     ]) ||
//       []),

//     ...((!projectSetting.disable_gsap_splitText && [
//       {
//         name: "splitText.js",
//         localUrl: "/scripts/splitText.min.js",
//       },
//     ]) ||
//       []),

//     ...((!projectSetting.disable_petite_vue && [
//       {
//         name: "pVuePlugins.js",
//         localUrl: `/scripts/pVuePlugins.js`,
//       },
//       {
//         name: "p-vue.js",
//         localUrl: "/scripts/p-vue.js",
//       },
//       { name: "initPVue.js", localUrl: "/scripts/initPVue.js" },
//     ]) ||
//       []),

//     // {
//     //   name: "infImportsBuild.js",
//     //   localUrl: "/scripts/infImportsBuild.js",
//     // },
//   ];

//   inserts.forEach(({ index, useLastIndex, item }) => {
//     scripts.splice(useLastIndex ? scripts.length : index, 0, item);
//   });

//   return scripts;
// };
// /**
//  *
//  * @param {{
//  * projectSetting:import('@/helpers/types').ProjectSetting
//  * disablePvue:boolean,
//  * disableGsapCore:boolean,
//  * disableGsapScrollTrigger:boolean,
//  * inserts:{
//  *  index:number,
//  *  item:{
//  *  name:string,
//  *  condition:boolean;
//  *  content:string,
//  *  localUrl:string,
//  *  buildUrl:string,
//  *  },
//  *}[]
//  * }} param0
//  *
//  * @returns {{name:string, localUrl:string , buildUrl?:string}[]}
//  */
// export const buildWpScripts = ({ projectSetting = {}, inserts = [] }) => {
//   let scripts = [
//     {
//       name: "infinitely.js",
//       localUrl: "/scripts/infinitely.js",
//     },
//     {
//       name: "dev.js",
//       localUrl: "/scripts/dev.js",
//     },

//     {
//       name: "swiper.js",
//       localUrl:
//         "https://cdn.jsdelivr.net/npm/swiper@latest/swiper-bundle.min.js",
//       condition: projectSetting.enable_swiperjs,
//     },

//     {
//       name: "swiper-element.js",
//       localUrl:
//         "https://cdn.jsdelivr.net/npm/swiper@latest/swiper-element-bundle.min.js",
//       condition: projectSetting.enable_swiperjs,
//     },

//     // {
//     //   name: "spline.js",
//     //   localUrl:
//     //     "https://cdn.spline.design/@splinetool/viewer@2.0.218/build/spline-viewer.js",
//     //   condition: projectSetting.enable_spline_viewer,
//     // },
//     {
//       name: "gsap.min.js",
//       localUrl: "/scripts/gsap.min.js",
//       condition: !projectSetting.disable_gsap_core,
//     },

//     {
//       name: "scrollTrigger.js",
//       localUrl: "/scripts/scrollTrigger.min.js",
//       condition: !projectSetting.disable_gsap_scrollTrigger,
//     },

//     {
//       name: "splitText.js",
//       localUrl: "/scripts/splitText.min.js",
//       condition: !projectSetting.disable_gsap_splitText,
//     },

//     {
//       name: "pVuePlugins.js",
//       localUrl: `/scripts/pVuePlugins.js`,
//       condition: !projectSetting.disable_petite_vue,
//     },
//     {
//       name: "p-vue.js",
//       localUrl: "/scripts/p-vue.js",
//       condition: !projectSetting.disable_petite_vue,
//     },
//     {
//       name: "initPVue.js",
//       localUrl: "/scripts/initPVue.js",
//       condition: !projectSetting.disable_petite_vue,
//     },

//     // {
//     //   name: "infImportsBuild.js",
//     //   localUrl: "/scripts/infImportsBuild.js",
//     // },
//   ];

//   inserts.forEach(({ index, useLastIndex, item }) => {
//     scripts.splice(useLastIndex ? scripts.length : index, 0, item);
//   });

//   return scripts;
// };
// /**
//  *
//  * @param {{
//  * projectSetting:import('@/helpers/types').ProjectSetting
//  * disablePvue:boolean,
//  * disableGsapCore:boolean,
//  * disableGsapScrollTrigger:boolean,
//  * inserts:{
//  *  index:number,
//  *  item:{
//  *  name:string,
//  *  condition:boolean;
//  *  content:string,
//  *  localUrl:string,
//  *  buildUrl:string,
//  *  },
//  *}[]
//  * }} param0
//  *
//  * @returns {{name:string, localUrl:string , buildUrl?:string}[]}
//  */
// export const buildWpHeaderScripts = ({ projectSetting = {}, inserts = [] }) => {
//   let scripts = [

//     // {
//     //   name: "spline.js",
//     //   localUrl:
//     //   // "https://cdn.jsdelivr.net/npm/@splinetool/viewer@1.12.56/build/spline-viewer.min.js"
//     //     "https://cdn.spline.design/@splinetool/viewer@2.0.218/build/spline-viewer.js",
//     //   condition: projectSetting.enable_spline_viewer,
//     //   attributes: {
//     //     type: "module"
//     //   }
//     // },

//     // {
//     //   name: "infImportsBuild.js",
//     //   localUrl: "/scripts/infImportsBuild.js",
//     // },
//   ];

//   inserts.forEach(({ index, useLastIndex, item }) => {
//     scripts.splice(useLastIndex ? scripts.length : index, 0, item);
//   });

//   return scripts;
// };
export const DEV_SCRIPT_DEFINITIONS_BEFORE_HEADER_FOR_ALL = [
  // {
  //   name: "iframeLogs.js",
  //   src: "/scripts/iframeLogs.js",
  //   type: "module",
  //   defer:true
  // },
];
export const DEV_SCRIPT_DEFINITIONS_BEFORE = [
  // {
  //   name: "iframeLogs.js",
  //   localUrl: "/scripts/iframeLogs.js",
  //   attributes: {
  //     type: "module",
  //   },
  // },
];
/**
 * Central script definitions - single source of truth
 */
export const SCRIPT_DEFINITIONS = [
  {
    name: "infinitely.js",
    localUrl: "/scripts/infinitely.js",
  },

  {
    name: "dev.js",
    localUrl: "/scripts/dev.js",
  },

  {
    name: "swiper.js",
    localUrl: "https://cdn.jsdelivr.net/npm/swiper@latest/swiper-bundle.min.js",
    condition: (settings) => settings.enable_swiperjs,
  },

  {
    name: "swiper-element.js",
    localUrl:
      "https://cdn.jsdelivr.net/npm/swiper@latest/swiper-element-bundle.min.js",
    condition: (settings) => settings.enable_swiperjs,
  },

  {
    name: "spline.js",
    localUrl: SPLINE_VIEWER_CDN_URL,
    condition: (settings) => settings.enable_spline_viewer,
    external: true,
    caption: "spline js for 3d",
    attributes: {
      type: "module",
    },
  },

  {
    name: "gsap.min.js",
    localUrl: "/scripts/gsap.min.js",
    condition: (settings) => !settings.disable_gsap_core,
  },

  {
    name: "scrollTrigger.js",
    localUrl: "/scripts/scrollTrigger.min.js",
    condition: (settings) => !settings.disable_gsap_scrollTrigger,
  },

  {
    name: "splitText.js",
    localUrl: "/scripts/splitText.min.js",
    condition: (settings) => !settings.disable_gsap_splitText,
  },

  {
    name: "initGsap.js",
    localUrl: "/scripts/initGsap.js",
    condition: (settings) => !settings.disable_gsap_splitText,
    is_dev: false,
  },

  // {
  //   name:'auto-animate.js',
  //   localUrl: 'https://cdnjs.cloudflare.com/ajax/libs/auto-animate/0.10.0/index.min.js', //'/scripts/auto-animate.js',
  //    attributes: {
  //     type: "module",
  //   },
  // },
  // {
  //     name:'init-auto-animate.js',
  //     localUrl: '/scripts/init-auto-animate.js', //'/scripts/auto-animate.js',
  //      attributes: {
  //       type: "module",
  //     },
  //   },
  {
    name: "auto-animate.js",
    localUrl: "/scripts/auto-animate.js", //'/scripts/auto-animate.js',
    // attributes: {
    //   type: "module",
    // },
  },
  {
    name: "petite-vue-animated.js",
    localUrl: `/scripts/petite-vue-animated.js`,
    condition: (settings) => !settings.disable_petite_vue,
  },

  {
    name: "pVuePlugins.js",
    localUrl: `/scripts/pVuePlugins.js`,
    condition: (settings) => !settings.disable_petite_vue,
  },

  // {
  //   name: "vCatch.js",
  //   localUrl: `/scripts/vCatch.js`,
  //   condition: (settings) => !settings.disable_petite_vue,
  // },

  {
    name: "p-vue.js",
    localUrl: "/scripts/p-vue.js",
    condition: (settings) => !settings.disable_petite_vue,
  },

  //  {
  //   name: "initPVue.js",
  //   localUrl: "/scripts/initPVue.js",
  //   condition: (settings) => !settings.disable_petite_vue,
  //   is_dev: false,
  // },

];


export const SCRIPT_DEFINITIONS_FOR_BUILD_AND_PREVIEW = [
   {
    name: "initPVue.js",
    localUrl: "/scripts/initPVue.js",
    condition: (settings) => !settings.disable_petite_vue,
  },
]

export const DEV_SCRIPT_DEFINITIONS = [
  // {
  //   name: "iframeLogs.js",
  //   localUrl: "/scripts/iframeLogs.js?source=grapesjs",
  //   // condition: (settings) => !settings.disable_will_change_in_editor,
  // },
  // {
  //   name: "willChange.js",
  //   localUrl: "/scripts/willChange.js",
  //   condition: (settings) => !settings.disable_will_change_in_editor,
  // },
  {
    name: "optimizeOutlines.js",
    localUrl: "/scripts/optimizeOutlines.js",
    condition: (settings) => settings.optimize_outlines,
  },
  {
    name: "gsapRuner.dev.js",
    localUrl: "/scripts/gsapRuner.dev.js",
  },

  {
    name: "pvMount.js",
    localUrl: "/scripts/pvMount.js",
    condition: (settings) => !settings.disable_petite_vue,
  },
];

export const DEV_SCRIPT_DEFINITIONS_EXCLUDES_IN_EDITOR_FOR_HEADER = [
  // {
  //   name: "iframeLogs.js",
  //   src: "/scripts/iframeLogs.js?source=grapesjs",
  //   type:'module'
  //   // condition: (settings) => !settings.disable_will_change_in_editor,
  // },
];

export const DEV_PREVIEW_SCRIPT_DEFINITIONS_BEFORE_HEADER_FOR_ALL = [
  {
    name: "logsHandler.js",
    localUrl: "/scripts/logsHandler.js?source=preview",
  },
  {
    name: "iframeLogs.js",
    localUrl: "/scripts/iframeLogs.js?source=preview",
    attributes: {
      type: "module",
    }
  },
]

export const DEV_PREVIEW_SCRIPT_DEFINITIONS = [
  // {
  //   name: "iframeLogs.js",
  //   localUrl: "/scripts/iframeLogs.js?source=preview",
  //   attributes: {
  //     type: "module",
  //   }
  // },
  { localUrl: "/scripts/previewHmr.dev.js", name: "previewHmr.dev.js" },
];

export const STYLE_DEFINITIONS = [
  {
    name: "global-rules.css",
    localUrl: "/styles/global-rules.css",
    condition: (settings) => !settings.enable_tailwind,
  },
  {
    name: "style.css",
    localUrl: "/styles/style.css",
    condition: (settings) => settings.include_canvas_styles_in_build_file,
  },
];

export const DEV_STYLE_DEFINITIONS = [
  {
    name: "dev.css",
    localUrl: "/styles/dev.css",
  },
];

// export const STYLE_DEFINITIONS_EXCLUDES_IN_EDITOR = [
//   {
//     name: "style.css",
//     is_wordpress: true,
//   },
// ];

/**
 * Helper to filter scripts based on conditions
 */
const filterScriptsByCondition = (scripts, projectSetting) => {
  return scripts.filter((script) => {
    // If no condition, include it
    if (!script.condition) return true;
    // If condition exists, evaluate it
    return script.condition(projectSetting);
  });
};

/**
 * Helper to apply inserts to scripts array
 */
const applyInserts = (scripts, inserts , includeBuildAndPreview = true) => {
  const result = [...scripts];

  inserts.forEach(({ index, useLastIndex, item }) => {
    result.splice(useLastIndex ? result.length : index, 0, item);
  });

  return includeBuildAndPreview ?  result.concat(SCRIPT_DEFINITIONS_FOR_BUILD_AND_PREVIEW) : result;
};

/**
 * @param {{
 *  projectSetting: import('@/helpers/types').ProjectSetting,
 *  disablePvue: boolean,
 *  disableGsapCore: boolean,
 *  disableGsapScrollTrigger: boolean,
 * includeBuildAndPreview: boolean
 *  inserts: {
 *    index: number,
 *    useLastIndex?: boolean,
 *    item: {
 *      name: string,
 *      content: string,
 *      localUrl: string,
 *      buildUrl: string,
 *    },
 *  }[]
 * }} param0
 *
 * @returns {{name: string, localUrl: string, buildUrl?: string}[]}
 */
export const buildScripts = ({ projectSetting = {}, inserts = []  , includeBuildAndPreview = true}) => {
  // Filter scripts based on conditions
  let scripts = filterScriptsByCondition(SCRIPT_DEFINITIONS, projectSetting);

  // Apply inserts
  scripts = applyInserts(scripts, inserts , includeBuildAndPreview);

  return scripts;
};

/**
 * @param {{
 *  projectSetting: import('@/helpers/types').ProjectSetting,
 *  disablePvue: boolean,
 *  disableGsapCore: boolean,
 *  disableGsapScrollTrigger: boolean,
 *  inserts: {
 *    index: number,
 *    useLastIndex?: boolean,
 *    item: {
 *      name: string,
 *      condition: boolean,
 *      content: string,
 *      localUrl: string,
 *      buildUrl: string,
 *    },
 *  }[]
 * }} param0
 *
 * @returns {{name: string, localUrl: string, buildUrl?: string}[]}
 */
export const buildWpScripts = ({ projectSetting = {}, inserts = [] }) => {
  // Filter scripts based on conditions
  let scripts = filterScriptsByCondition(SCRIPT_DEFINITIONS, projectSetting);

  // For WP, you might want to keep the condition property in the output
  // If so, map them back
  scripts = scripts.map((script) => ({
    ...script,
    condition: script.condition ? script.condition(projectSetting) : undefined,
  }));

  // Apply inserts
  scripts = applyInserts(scripts, inserts );

  return scripts;
};

/**
 * @param {{
 *  projectSetting: import('@/helpers/types').ProjectSetting,
 *  disablePvue: boolean,
 *  disableGsapCore: boolean,
 *  disableGsapScrollTrigger: boolean,
 *  inserts: {
 *    index: number,
 *    useLastIndex?: boolean,
 *    item: {
 *      name: string,
 *      condition: boolean,
 *      content: string,
 *      localUrl: string,
 *      buildUrl: string,
 *    },
 *  }[]
 * }} param0
 *
 * @returns {{name: string, localUrl: string, buildUrl?: string}[]}
 */
export const buildWpStyles = ({ projectSetting = {}, inserts = [] }) => {
  // Filter scripts based on conditions
  let scripts = filterScriptsByCondition(STYLE_DEFINITIONS, projectSetting);

  // For WP, you might want to keep the condition property in the output
  // If so, map them back
  scripts = scripts.map((script) => ({
    ...script,
    condition: script.condition ? script.condition(projectSetting) : undefined,
  }));

  // Apply inserts
  scripts = applyInserts(scripts, inserts , false);

  return scripts;
};

/**
 * @param {{
 *  projectSetting: import('@/helpers/types').ProjectSetting,
 *  disablePvue: boolean,
 *  disableGsapCore: boolean,
 *  disableGsapScrollTrigger: boolean,
 *  inserts: {
 *    index: number,
 *    useLastIndex?: boolean,
 *    item: {
 *      name: string,
 *      condition: boolean,
 *      content: string,
 *      localUrl: string,
 *      buildUrl: string,
 *    },
 *  }[]
 * }} param0
 *
 * @returns {{name: string, localUrl: string, buildUrl?: string}[]}
 */
export const buildWpHeaderScripts = ({ projectSetting = {}, inserts = [] }) => {
  // Start with empty or specific header scripts
  let scripts = [];

  // Optionally filter from main definitions if needed
  // scripts = filterScriptsByCondition(SCRIPT_DEFINITIONS, projectSetting);

  // Apply inserts
  scripts = applyInserts(scripts, inserts , false);

  return scripts;
};
