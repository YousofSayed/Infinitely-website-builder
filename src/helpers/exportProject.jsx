import {
  wp_get_all_files,
  wp_get_option,
  wp_get_posts_with_inf_meta,
} from "@/Apps/wordpress/functions";
import {
  buildScripts,
  inf_build_url,
  inf_symbol_Id_attribute,
  loading_project_msg,
  motionId,
  project_faild_build_msg,
  project_successfully_build_msg,
  SCRIPT_DEFINITIONS_FOR_BUILD_AND_PREVIEW,
} from "@/constants/shared";
import {
  buildGsapMotionsScript,
  buildThemesCss,
  chunkHtmlElements,
  cleanMotions,
  defineFontFace,
  defineRoot,
  getFontFamilyAliases,
  getWpFontProxyUrl,
  doDocument,
  doInNormalAsyncInWorker,
  doInWordpressAsyncInWorker,
  filterMotionsByPage,
  html,
  minifyBlobJSAndCssStream,
  replaceBlobs,
} from "@/helpers/bridge";
import { db } from "@/helpers/db";
import { opfs } from "@/helpers/initOpfs";
import { workerSendToast } from "@/helpers/workerCommands";
import { html_beautify } from "js-beautify";
import JSZip from "jszip";
import { parseHTML } from "linkedom";
import { cloneDeep, cloneDeepWith, isPlainObject, uniqueId } from "lodash";

/**
 * /
 * /index.html
 *
 * /infinitely.json
 *
 * /pages
 * ...html files
 * /js
 *  ...js files
 * /css
 * ...css files
 * /fonts
 * ...font files
 * /assets
 * ...any files
 */

/**
 * @typedef  {import('@/helpers/types')} Types
 */

//

//

/**
 * @type {{[key:string]:string[]}}
 */
let exportTimeout;

/**
 *
 * @param {{asJson:boolean , projectId:number , toastId:string, projectSetting : import('@/helpers/types').ProjectSetting}} props
 */
export async function buildProject(props) {
  const JSZip = (await import("jszip")).default;
  const mime = (await import("mime")).default;
  const zip = new JSZip();
  const projectData = await db.projects.get(props.projectId);
  await opfs.init(+props.projectId);

  await doInNormalAsyncInWorker(props.projectId, async () => {
    const pageBuildSettings = {
      grapStyles: props.projectSetting.grap_all_css_libs_in_single_file,
      grapHeaderScripts:
        props.projectSetting.grap_all_header_scripts_in_single_file,
      grapeFooterScripts:
        props.projectSetting.grap_all_footer_scripts_in_single_file,
      isHeaderGrapedDefer: props.projectSetting.is_defer_graped_header_script,
      isFooterGrapedDefer: props.projectSetting.is_defer_graped_footer_script,
      isHeaderGrapedAsync: props.projectSetting.is_async_graped_header_script,
      isFooterGrapedAsync: props.projectSetting.is_async_graped_footer_script,
      disablePvue: props.projectSetting.disable_petite_vue,
    };

    /**
     *
     * @param {File} file
     */
    const transformImageToWebp = (file) => {
      return props.projectSetting.transform_Image_To_Webp &&
        file.type.includes("image")
        ? new File([file], file.name, { type: "image/webp" })
        : file;
    };

    projectData.logo &&
      zip.file(
        "logo.png",
        await (
          await opfs.getFile(defineRoot(projectData.logo))
        ).getOriginFile(),
      );

    zip.file(
      "index.html",
      new Blob(
        [
          await buildPage({
            page: projectData.pages[`index`],
            projectData,
            projectSetting: props.projectSetting,
            ...pageBuildSettings,
            urlException: true,
          }),
        ],
        { type: "text/html;charset=UTF-8" },
      ),
    );
    // zip.file("libs/alpine.js", alpineBlob);
    // zip.file("libs/infImportsBuild.js", infImportsBuildBlob);
    await Promise.all(
      buildScripts({
        disablePvue: props.projectSetting.disable_petite_vue,
        disableGsapCore: props.projectSetting.disable_gsap_core,
        disableGsapScrollTrigger:
          props.projectSetting.disable_gsap_scrollTrigger,
        projectSetting: props.projectSetting,
      }).map(async (url) => {
        if (url.external) return null;
        return zip.file(
          `libs/js/${url.name}`,
          await (await fetch(url.localUrl)).blob(),
        );
      }),
    );

    //Handling assets folder
    console.log(`Start loading assets....`);

    const assetsHandles = await opfs.getAllFiles(defineRoot(`assets`), {
      recursive: true,
    });
    for (const handle of assetsHandles) {
      const file = await handle.getOriginFile();
      zip.file(`assets/${file.name}`, transformImageToWebp(file), {
        compression: "STORE",
      });
    }
    console.log(`End loading assets....`);

    const cleanedMotions = await cleanMotions(
      projectData.motions,
      projectData.pages,
    );

    //Handling js folder
    for (const page of Object.values(projectData.pages)) {
      const jsHandle = await opfs.getFile(defineRoot(page.pathes.js));
      const cssHandle = await opfs.getFile(defineRoot(page.pathes.css));
      const jsFile = await jsHandle.getOriginFile();
      const cssFile = await cssHandle.getOriginFile();
      zip.file(
        page.pathes.js,
        props.projectSetting.minify_Js
          ? await minifyBlobJSAndCssStream(jsFile, "js")
          : jsFile,
      );

      zip.file(
        page.pathes.css,
        props.projectSetting.minify_Css
          ? await minifyBlobJSAndCssStream(cssFile, "css")
          : cssFile,
      );

      if (props.projectSetting.enable_tailwind) {
        const path = `css/tailwind/${page.name}.css`;
        const tailwindCssHandle = await opfs.getFile(defineRoot(path));
        if (tailwindCssHandle) {
          const twFile = await tailwindCssHandle.getOriginFile();
          zip.file(
            path,
            // props.projectSetting.minify_Css
            //   ? await minifyBlobJSAndCssStream(twFile, "css")
            // :
            twFile,
          );
        }
      }

      console.log(`Start loading motions`);

      if (!props.projectSetting.disable_gsap_core) {
        const filterdMotions = buildGsapMotionsScript(
          filterMotionsByPage(cleanedMotions, page.name),
          false,
          props.projectSetting.remove_gsap_markers_on_build,
          page.name,
        );

        console.log("filtered motions : ", filterdMotions, page.name);

        zip.file(
          `js/motions/${page.name}.js`,
          props.projectSetting.minify_Js
            ? (await (await import("terser")).minify(filterdMotions)).code
            : filterdMotions,
        );

        projectData.motions = cleanedMotions;
      }
      console.log(`End loading motions`);
    }

    const templates = Object.values(projectData.blocks || {}).filter(
      (block) => block.type == "template",
    );

    const symbols = Object.values(projectData.symbols || {});

    if (templates.length) {
      const files = await Promise.all(
        templates.map(async (template) => {
          const handle = await opfs.getFile(defineRoot(template.pathes.style));
          const file = await handle.getOriginFile();
          return file;
        }),
      );
      zip.file(
        `css/templates.css`,
        props.projectSetting.minify_Css
          ? await minifyBlobJSAndCssStream(
              new Blob(files, { type: "text/css" }),
              "css",
            )
          : new Blob(files, { type: "text/css" }),
      );
    }

    if (symbols.length) {
      const files = await Promise.all(
        symbols.map(async (symbol) => {
          const handle = await opfs.getFile(
            defineRoot(`editor/symbols/${symbol.id}/${symbol.id}.css`),
          );
          const file = await handle.getOriginFile();
          return file;
        }),
      );
      zip.file(
        `css/symbols.css`,
        props.projectSetting.minify_Css
          ? await minifyBlobJSAndCssStream(
              new Blob(files, { type: "text/css" }),
              "css",
            )
          : new Blob(files, { type: "text/css" }),
      );
    }

    zip.file("css/fonts.css", buildFontFaces(projectData));

    // Handling libs folder
    const cssHandles = await opfs.getAllFiles(defineRoot(`libs/css`), {
      recursive: true,
    });
    const cssLibsFiles = await Promise.all(
      cssHandles.map((handle) => handle.getOriginFile()),
    );
    if (props.projectSetting.grap_all_css_libs_in_single_file) {
      zip.file(
        `libs/css/lib.css`,
        props.projectSetting.minify_Css
          ? await minifyBlobJSAndCssStream(
              new Blob(cssLibsFiles, { type: `text/css` }),
            )
          : new Blob(cssLibsFiles, { type: "text/css" }),
      );
    } else {
      for (const lib of projectData.cssLibs) {
        if (lib.isCDN) continue;
        const handle = await opfs.getFile(defineRoot(lib.path));
        const file = await handle.getOriginFile();
        console.log(file, lib.path, lib);
        zip.file(
          lib.path,
          props.projectSetting.minify_Css
            ? await minifyBlobJSAndCssStream(file, "css")
            : file,
        );
      }
    }

    //Handling Js
    const jsHandles = await opfs.getAllFiles(defineRoot(`libs/js/header`), {
      recursive: true,
    });
    const jsLibsFiles = await Promise.all(
      jsHandles.map((handle) => handle.getOriginFile()),
    );
    if (props.projectSetting.grap_all_header_scripts_in_single_file) {
      zip.file(
        `libs/js/min/header/header.lib.js`,
        props.projectSetting.minify_Js
          ? await minifyBlobJSAndCssStream(
              new Blob(jsLibsFiles, { type: `application/javascript` }),
              "js",
            )
          : new Blob(jsLibsFiles, {
              type: "application/javascript",
            }),
      );
    } else {
      for (const lib of projectData.jsHeaderLibs) {
        if (lib.isCDN) continue;
        const handle = await opfs.getFile(defineRoot(lib.path));
        const file = await handle.getOriginFile();

        console.log(file, lib.path, lib);
        zip.file(
          lib.path,
          props.projectSetting.minify_Js
            ? await minifyBlobJSAndCssStream(file, "js")
            : file,
        );
      }
    }

    const jsFooterHandles = await opfs.getAllFiles(
      defineRoot(`libs/js/footer`),
      {
        recursive: true,
      },
    );

    const jsFooterLibsFiles = await Promise.all(
      jsFooterHandles.map((handle) => handle.getOriginFile()),
    );

    if (props.projectSetting.grap_all_footer_scripts_in_single_file) {
      zip.file(
        `libs/js/min/footer/footer.lib.js`,
        props.projectSetting.minify_Js
          ? await minifyBlobJSAndCssStream(
              new Blob(jsFooterLibsFiles, { type: "application/javascript" }),
              "js",
            )
          : new Blob(jsFooterLibsFiles, { type: "application/javascript" }),
      );
    } else {
      for (const lib of projectData.jsFooterLibs) {
        if (lib.isCDN) continue;
        const handle = await opfs.getFile(defineRoot(lib.path));
        const file = await handle.getOriginFile();
        console.log(file, lib.path, lib);
        zip.file(
          lib.path,
          props.projectSetting.minify_Js
            ? await minifyBlobJSAndCssStream(file, "js")
            : file,
        );
      }
    }

    //Handling fonts folder
    for (const font of Object.values(projectData.fonts)) {
      if (font.isCDN) continue;
      const handle = await opfs.getFile(defineRoot(font.path));
      const file = await handle.getOriginFile();
      zip.file(font.path, file);
    }

    //Handling globals folder
    const infinitelyStyles = props.projectSetting
      .include_canvas_styles_in_build_file
      ? await (await fetch("/styles/style.css")).blob()
      : "";

    const globalRules = !props.projectSetting.enable_tailwind
      ? await (await fetch(`/styles/global-rules.css`)).blob()
      : "";

    console.log(`Start loading Globals`);
    const globalJsFile = await (
      await opfs.getFile(defineRoot(`global/global.js`))
    ).getOriginFile();
    const globalCssFile = await (
      await opfs.getFile(defineRoot(`global/global.css`))
    ).getOriginFile();

    zip.file(
      `global/global.js`,
      props.projectSetting.minify_Js
        ? await minifyBlobJSAndCssStream(globalJsFile, "js")
        : globalJsFile,
    );
    zip.file(
      `global/global.css`,
      props.projectSetting.minify_Css
        ? await minifyBlobJSAndCssStream(globalCssFile, "css")
        : globalCssFile,
    );
    props.projectSetting.include_canvas_styles_in_build_file &&
      zip.file(`global/infinitely.css`, infinitelyStyles);
    console.log(`End loading Globals`);

    !props.projectSetting.enable_tailwind &&
      zip.file(`global/global-rules.css`, globalRules);

    //Handling pages folder
    console.log(`Start loading pages`);
    const pages = Object.values(projectData.pages).filter(
      (page) => page.name.toLowerCase() != "index",
      // && page.name.toLowerCase() != "playground"
    );
    console.log("pages build : ", pages);

    for (const page of pages) {
      zip.file(
        page.pathes.html.replace("editor/", ""),
        new Blob(
          [
            await buildPage({
              projectData,
              page,
              projectSetting: props.projectSetting,
              ...pageBuildSettings,
            }),
          ],
          { type: "text/html;charset=UTF-8" },
        ),
      );
    }
    console.log(`End loading pages`);

    for (const rm of projectData.restAPIModels) {
      rm.response = "";
    }

    //Handling Editor Data
    console.log(`Start loading Editor Data`);
    const allLibs = projectData.jsHeaderLibs
      .concat(projectData.jsFooterLibs)
      .concat(projectData.cssLibs);

    for (const lib of allLibs) {
      if (!lib.isLocal) continue;

      const fileHandle = await opfs.getFile(defineRoot(lib.path));
      const file = await fileHandle.getOriginFile();
      lib.file = file;
    }

    const editorDataBlob = new Blob(
      [JSON.stringify(await replaceBlobs(projectData))],
      { type: "application/json" },
    );

    zip.file("editor/infinitely.json", editorDataBlob);

    const screenshot = await (
      await opfs.getFile(defineRoot(`screenshot.webp`))
    ).getOriginFile();

    zip.file("screenshot.webp", screenshot);

    //Handling Editor Data
    if (props.projectSetting.include_symbols_in_export) {
      const allSymbolsFiles = await opfs.getAllFiles(
        defineRoot(`editor/symbols`),
        { recursive: true },
      ); //Css & Js

      for (const handle of allSymbolsFiles) {
        const path = handle.path.replace(
          `projects/project-${props.projectId}/`,
          "",
        );
        const file = await handle.getOriginFile();
        zip.file(path, file);
      }
    }

    if (props.projectSetting.include_blocks_templates_in_export) {
      const allTemplatesFiles = await opfs.getAllFiles(
        defineRoot(`editor/templates`),
        { recursive: true },
      ); //Css & Js

      for (const handle of allTemplatesFiles) {
        const path = handle.path.replace(
          `projects/project-${props.projectId}/`,
          "",
        );
        const file = await handle.getOriginFile();
        zip.file(path, file);
      }
    }

    console.log(`Project end loading`);
  });

  await doInWordpressAsyncInWorker(props.projectId, async () => {
    /**
     * @type {File[]}
     */
    let files = [];
    let posts = await wp_get_posts_with_inf_meta({
      projectId: props.projectId,
    });

    if (!props.projectSetting.include_symbols_in_export) {
      posts = posts.filter((post) => !post.type !== "inf_symbols");
    }

    if (!props.projectSetting.include_blocks_templates_in_export) {
      posts = posts.filter((post) => !post.type !== "inf_blocks");
    }

    for (const post of posts) {
      zip.file(
        `posts/${post.slug}.json`,
        new Blob([JSON.stringify(post)], { type: "application/json" }),
      );
    }

    if (props.projectSetting.include_wp_assets_in_export) {
      const filesResFormData = await wp_get_all_files({
        projectId: props.projectId,
      });

      files = filesResFormData.getAll("files");

      for (const file of files) {
        zip.file(`assets/${file.name}`, file);
      }
    }

    const inf_config = await wp_get_option({
      optionName: "inf_config",
      projectId: props.projectId,
    });

    inf_config?.value?.wp_meta?.password &&
      delete inf_config.value.wp_meta.password;

    zip.file(
      `editor/infinitely.json`,
      new Blob([JSON.stringify(inf_config?.value || {})], {
        type: "application/json",
      }),
    );

    console.log(
      "All wordpres data you need to export : ",
      posts,
      files,
      inf_config,
    );
  });

  //in all cases
  //Include themes file
  if (projectData?.themes) {
    zip.file(
      "css/infinitely-themes.css",
      new Blob([buildThemesCss(projectData.themes)], { type: "text/css" }),
    );
  }

  if (props.projectSetting.include_ai_chats_in_export) {
    const chats = await opfs.getAllFiles(defineRoot(`ai/chats`), {
      recursive: true,
    });
    for (const handle of chats) {
      const path = handle.path.replace(
        `projects/project-${props.projectId}/`,
        "",
      );
      const file = await handle.getOriginFile();
      zip.file(path, file);
    }
  }

  return zip;
}

/**
 *
 * @param {{asJson:boolean , projectId:number , toastId:string, projectSetting : import('@/helpers/types').ProjectSetting}} props
 */
export const getProject = async (props) => {
  const projectData = await db.projects.get(props.projectId);

  const project = await buildProject(props);
  console.log("build file getProject:", props, projectData, project);
  const file = await project.generateAsync({
    type: "blob",
    compression: "STORE",
    streamFiles: true,
  });

  const response = {
    file,
    name: `${projectData.name}`,
  };

  self.postMessage({
    command: "getProject",
    props: response,
  });

  return response;
};

/**
 * Builds a deploy-ready archive. Unlike getProject/exportProject this contains
 * only files that belong on the published website — no editor metadata,
 * screenshots, AI chats or WordPress post JSON.
 *
 * @param {{projectId:number , projectSetting : import('@/helpers/types').ProjectSetting}} props
 * @returns {Promise<{file: ArrayBuffer, name: string}>}
 */
export const buildStaticSite = async (props) => {
  const projectData = await db.projects.get(+props.projectId);
  const zip = await buildProject(props);

  for (const filePath of Object.keys(zip.files)) {
    if (
      filePath.startsWith("editor/") ||
      filePath.startsWith("ai/") ||
      filePath.startsWith("posts/") ||
      filePath === "screenshot.webp" ||
      filePath === "infinitely.json"
    ) {
      zip.remove(filePath);
    }
  }

  const file = await zip.generateAsync({
    type: "arraybuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
    streamFiles: true,
  });

  const name = String(projectData?.name || "site")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return { file, name: `${name || "site"}.zip` };
};

/**
 *
 * @param {{asJson:boolean , projectId:number , toastId:string, projectSetting : import('@/helpers/types').ProjectSetting}} props
 */
export const exportProject = async (props) => {
  const toastId = uniqueId("toast-");
  exportTimeout && clearTimeout(exportTimeout);
  exportTimeout = setTimeout(async () => {
    try {
      workerSendToast({
        msg: loading_project_msg,
        type: "loading",
        dataProps: {
          toastId,
        },
      });
      const projectData = await db.projects.get(props.projectId);

      const project = await buildProject(props);
      self.postMessage({
        command: "exportProject",
        props: {
          file: await project.generateAsync({
            type: "blob",
            compression: "STORE",
            streamFiles: true,
          }),
          name: `${projectData.name}`,
        },
      });

      workerSendToast({
        isNotMessage: true,
        msg: toastId,
        type: "done",
      });

      workerSendToast({
        msg: project_successfully_build_msg,
        type: "success",
      });

      console.log(`From worker Project built successfully 👍`);
    } catch (error) {
      workerSendToast({
        isNotMessage: true,
        msg: toastId,
        type: "dismiss",
        dataProps: {
          progressClassName: "bg-[crimson]",
        },
      });

      workerSendToast({
        msg: project_faild_build_msg,
        type: "error",
      });
      throw new Error(error);
    }
  }, 10);
  // zip.file()
};

/**
 *
 * @param {{
 * projectData : import('@/helpers/types').Project ,
 * page:import('@/helpers/types').InfinitelyPage ,
 * grapHeaderScripts:boolean ,
 * grapeFooterScripts:boolean ,
 * isHeaderGrapedAsync:boolean ,
 * isHeaderGrapedDefer:boolean ,
 * isFooterGrapedDefer:boolean ,
 * isFooterGrapedAsync:boolean ,
 * grapStyles:boolean ,
 * disablePvue:boolean,
 * urlException : boolean,
 * projectSetting : import('@/helpers/types').ProjectSetting
 * }} param0
 * @returns
 */
async function buildPage({
  projectData,
  page,
  grapHeaderScripts = false,
  grapeFooterScripts = false,
  isHeaderGrapedDefer,
  isHeaderGrapedAsync,
  isFooterGrapedDefer,
  isFooterGrapedAsync,
  grapStyles = false,
  disablePvue = false,
  urlException = false,
  projectSetting = {},
}) {
  const helmet = page.helmet;
  // const { document } = parseHTML(doDocument(await page.html.text()));
  const pageFile = await (
    await opfs.getFile(defineRoot(page.pathes.html))
  ).getOriginFile();

  const isTailwindExist = await (
    await opfs.getFile(defineRoot(`css/tailwind/${page.name}.css`))
  ).exists();

  console.log(page.name, isTailwindExist, projectSetting.enable_tailwind);
  // ${page.symbols.length
  //       ? `<link href="${urlDots}/css/symbols/${page.name}.css" rel="stylesheet" />`
  //       : ""}

  const urlDots = urlException ? "." : "..";
  const helmetRaw = html`
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="author" content="${helmet.author || ""}" />
    <meta name="description" content="${helmet.description || ""}" />
    <meta name="keywords" content="${helmet.keywords || ""}" />
    <title>${helmet.title || ""}</title>
    <link
      rel="icon"
      href="${projectData.logo ? `${urlDots}/${projectData.logo}` : ""}"
    />

    <link rel="stylesheet" href="${urlDots}/css/infinitely-themes.css" />
    <link rel="stylesheet" href="${urlDots}/global/infinitely.css" />
    <link rel="stylesheet" href="${urlDots}/global/global.css" />
    <link rel="stylesheet" href="${urlDots}/css/fonts.css" />
    ${projectSetting.enable_tailwind && isTailwindExist
      ? `<link rel="stylesheet" href="${urlDots}/css/tailwind/${page.name}.css" />`
      : `<link rel="stylesheet" href="${urlDots}/global/global-rules.css" />`}
    ${page.symbols.length
      ? `<link href="${urlDots}/css/symbols.css" rel="stylesheet" />`
      : ""}
    ${Object.values(projectData.blocks).filter(
      (block) => block.type == "template",
    ).length
      ? `<link href="${urlDots}/css/templates.css" rel="stylesheet"/>`
      : ""}
    ${!grapStyles
      ? projectData.cssLibs
          .map((lib) =>
            lib.isCDN
              ? `<link rel="stylesheet" href="${lib.fileUrl}" />`
              : `<link rel="stylesheet" href="${urlDots}/${
                  lib.path.startsWith("/")
                    ? lib.path.replace("/", "")
                    : lib.path
                }" />`,
          )
          .join("\n")
      : `<link rel="stylesheet" href="${urlDots}/libs/css/lib.css"/>`}

    <link rel="stylesheet" href="${urlDots}/css/${page.name}.css" />

    ${!grapHeaderScripts
      ? projectData.jsHeaderLibs
          .map(
            (lib) =>
              `<script ${(lib.defer && 'defer="true"') || ""} ${
                (lib.async && 'async="true"') || ""
              }  src="${
                lib.isCDN
                  ? lib.fileUrl
                  : `${urlDots}/${
                      lib.path.startsWith("/")
                        ? lib.path.replace("/", "")
                        : lib.path
                    }`
              }" ></script>`,
          )
          .join("\n")
      : `<script ${(isHeaderGrapedDefer && 'defer="true"') || ""} ${
          (isHeaderGrapedAsync && 'async="true"') || ""
        }  src='${urlDots}/libs/js/min/header/header.lib.js'></script>`}
    ${helmet?.customMetaTags instanceof Blob
      ? await helmet?.customMetaTags?.text?.()
      : helmet?.customMetaTags || ""}


      `;

      // ${projectSetting.enable_spline_viewer
      //   ? `<script src="https://cdn.spline.design/@splinetool/viewer@2.0.218/build/spline-viewer.js" type="module"></script>`
      //   : ""}

  const { document } = parseHTML(doDocument(await pageFile.text()));
  const els = document.querySelectorAll(`[${inf_symbol_Id_attribute}]`);
  for (const el of els) {
    const symbolId = el.getAttribute(inf_symbol_Id_attribute);
    el.outerHTML = await (
      await opfs.getFile(
        defineRoot(`editor/symbols/${symbolId}/${symbolId}.html`),
      )
    ).text();
  }

  const themeName = projectData?.themes?.default_theme || "";
  const themeMode = projectData?.themes?.default_mode || "";
  const motionIndex = (() => {
                // Real base scripts before GSAP:
                // 0 - infinitely.js
                // 1 - dev.js
                // 2+ - swiper.js (optional)
                // 3+ - swiper-element.js (optional)
                // then GSAP group
                // then petite-vue group

                let index = 2; // infinitely.js + dev.js

                // swiper adds TWO scripts
                if (projectSetting.enable_swiperjs) {
                  index += 2;
                }

                // GSAP core
                if (!projectSetting.disable_gsap_core) index++;

                // ScrollTrigger
                if (!projectSetting.disable_gsap_scrollTrigger) index++;

                // SplitText
                if (!projectSetting.disable_gsap_splitText) index++;

                // insert AFTER GSAP group, BEFORE petite-vue
                return index;
              })();

  const pageRaw = html`
    <!DOCTYPE html>
    <html
      lang="en"
      ${themeName ? `data-theme="${themeName}"` : ""}
      ${themeMode ? `data-mode="${themeMode}"` : ""}
    >
      <head>
        ${helmetRaw}
      </head>
      <body
        ${Object.keys(page.bodyAttributes || {})
          .map((key) => `${key}="${page.bodyAttributes[key]}"`)
          .join(" ")}
      >
        ${document.body.innerHTML}
        ${grapeFooterScripts
          ? `<script ${(isFooterGrapedDefer && 'defer="true"') || ""} ${
              (isFooterGrapedAsync && 'async="true"') || ""
            } src="${urlDots}/libs/js/min/footer/footer.lib.js"></script>`
          : projectData.jsFooterLibs
              .map(
                (lib) =>
                  `<script ${(lib.defer && 'defer="true"') || ""} ${
                    (lib.async && 'async="true"') || ""
                  }  src="${
                    lib.isCDN
                      ? lib.fileUrl
                      : `${urlDots}/${
                          lib.path.startsWith("/")
                            ? lib.path.replace("/", "")
                            : lib.path
                        }`
                  }" ></script>`,
              )
              .join("\n")}

        <script src="${urlDots}/global/global.js"></script>
        ${buildScripts({
          disablePvue: projectSetting.disable_petite_vue,
          disableGsapCore: projectSetting.disable_gsap_core,
          disableGsapScrollTrigger: projectSetting.disable_gsap_scrollTrigger,
          projectSetting,
          includeBuildAndPreview:false,
          inserts: [
            {
              index: motionIndex ,

              item: {
                name: `${page.name}.js`,
                buildUrl: `/js/motions/${page.name}.js`,

              },
            },

            {
              index: motionIndex + 1,
              item:{
                name: `${page.name}.js`,
                buildUrl: `/js/${page.name}.js`,
              }
            }

          ],
        }).concat(SCRIPT_DEFINITIONS_FOR_BUILD_AND_PREVIEW)
          .map(
            (url) =>
              `<script src="${
                url.external
                  ? url.localUrl
                  : `${urlDots}${
                      url.buildUrl ? `${url.buildUrl}` : `/libs/js/${url.name}`
                    }`
              }" ${
                url.attributes && isPlainObject(url.attributes)
                  ? Object.entries(url.attributes).map(
                      ([key, value]) => `${key}="${value}"`,
                    )
                  : ""
              }></script>`,
          )
          .join("\n")}

          </body>
          </html>
          `;
          // <script src="${urlDots}/js/${page.name}.js"></script>

  return pageRaw;
}

/**
 *
 * @param {import('@/helpers/types').Project} projectData
 */
function buildFontFaces(projectData) {
  const fontEntries = Object.entries(projectData?.fonts || {}).filter(
    ([, font]) => Boolean(font),
  );
  const wp_meta =
    projectData?.wp_meta || projectData?.wpMeta || projectData?.wp_meta_init || {};

  const values = fontEntries
    .map(([key, font]) => {
      const absoluteUrl = font.isCDN
        ? font.url || font.source_url || font.fileUrl
        : font.source_url || font.url || font.fileUrl;
      const proxiedUrl = getWpFontProxyUrl(absoluteUrl, wp_meta);
      const relativePath = String(font.path || "").replace(/^\/+/, "");
      const source = relativePath
        ? `url("../${relativePath}")`
        : proxiedUrl
          ? `url("${proxiedUrl}")`
          : `url("")`;

      return defineFontFace({
        family: getFontFamilyAliases(font, key),
        url: source,
        weight: font.weight,
        style: font.style,
      });
    })
    .join("\n\n\n");

  return new Blob([values], { type: "text/css" });
}

/**
 *
 * @param {{motions : {[key:string] : import('@/helpers/types').MotionType} , pages : {[key:string]:import('@/helpers/types').InfinitelyPage} , projectSetting : import('@/helpers/types').ProjectSetting}}} param0
 */

// function buildMotionScripts({ motions, pages, projectSetting }) {
//   // const cleanedMotions = await cleanMotions(motions);
//   const finalMotions = {
//     index: "",
//     other: {},
//   };

//   // await Promise.all(
//   Object.entries(pages).map(([key, page]) => {
//     // const pageContent = await page.html.text();
//     Object.values(motions).map((motion) => {
//       if (motion.pages.includes("index")) {
//         finalMotions.index = buildGsapMotionsScript(
//           { [motion.id]: motion },
//           false,
//           projectSetting.remove_gsap_markers_on_build,
//           "index"
//         );
//       } else if (motion.pages.includes(page.name)) {
//         finalMotions.other[page.name] = buildGsapMotionsScript(
//           {
//             [motion.id]: motion,
//           },
//           false,
//           projectSetting.remove_gsap_markers_on_build,
//           page.name
//         );
//       }
//     });
//     return page;
//   });
//   // );

//   return finalMotions;
// }
