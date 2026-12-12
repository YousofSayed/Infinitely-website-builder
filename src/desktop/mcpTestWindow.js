// Renderer bridge for the MCP agent testing environment.
//
// Thin layer over the desktop main process (desktop/utils/test-window.cjs):
// it resolves WHICH url to test (the built page output for the active
// project, exactly what the preview shows), forwards the call, and keeps
// results bounded. No editor instance is required - the test window shows the
// generated site, not the canvas.
//
// Activation is not involved and cannot be forced from here: the test window
// is a plain viewer for output that was already built.

import { electronApi } from "@/utils/electronApi";
import { getProjectData } from "@/helpers/functions";
import { wp_page_config } from "@/constants/shared";

const MAX_EVAL_CHARS = 100_000;

// Local structured error (same shape the renderer bridge throws). Declared
// here instead of imported to keep this module free of bridge cycles.
function testWindowError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

// The active app type, resolved exactly like the bridge does.
function activeAppTypeOf(projectData) {
  const stored = String(localStorage.getItem("app_type") || "").toLowerCase();
  if (stored === "wordpress" || stored === "normal") return stored;
  const fromData = String(projectData?.app_type || "").toLowerCase();
  if (fromData === "wordpress" || fromData === "normal") return fromData;
  return "normal";
}

const desktopApi = () => {
  if (!electronApi?.isDesktop || !electronApi?.testWindow?.open) {
    throw testWindowError(
      "UNSUPPORTED",
      "The test window needs the Infinitely desktop app (electronApi.testWindow). Web builds cannot open one.",
    );
  }
  return electronApi.testWindow;
};

async function resolveTestPageUrl(params) {
  if (params.url) {
    const url = String(params.url);
    if (!/^https?:\/\//i.test(url)) {
      throw testWindowError("INVALID_INPUT", "url must be an absolute http(s) URL.", { url });
    }
    return url;
  }

  const projectData = (await getProjectData()) || {};
  const page = String(params.page || "").trim() || null;
  const appType = activeAppTypeOf(projectData);

  if (appType === "wordpress") {
    let wpPost = {};
    try {
      wpPost = JSON.parse(localStorage.getItem(wp_page_config) || "{}");
    } catch {
      wpPost = {};
    }
    const link = wpPost?.link;
    if (!link) {
      throw testWindowError(
        "WORDPRESS_PAGE_NOT_SELECTED",
        "No WordPress page is selected for this project, so there is no live page URL to test. Select a page first or pass an explicit url.",
      );
    }
    return String(link);
  }

  const pageName = page || (localStorage.getItem("current_page_id") || "index").toLowerCase();
  if (pageName && projectData.pages && !projectData.pages[pageName]) {
    throw testWindowError("PAGE_NOT_FOUND", `Page "${pageName}" does not exist in this project.`, {
      page: pageName,
    });
  }
  const path = pageName === "index" ? "index.html" : `pages/${pageName}.html`;
  return `${window.location.origin}/${path}`;
}

export async function testWindowOpen(params, ctx) {
  const api = desktopApi();
  const url = await resolveTestPageUrl(params);
  const result = await api.open({
    url,
    width: params.width,
    height: params.height,
    show: params.show !== false,
    devtools: params.devtools === true,
  });
  return {
    ...result,
    requestedUrl: url,
    note:
      "Test window opened on the BUILT page output (what a visitor gets). " +
      "Read inf_test_window_console for runtime errors, inf_test_window_dom to verify markup, " +
      "inf_test_window_screenshot for visual proof. The window is a plain viewer: no editor, " +
      "no license or activation surface.",
  };
}

export async function testWindowConsole(params) {
  const api = desktopApi();
  const result = await api.console({
    id: params.id,
    level: params.level,
    search: params.search,
    limit: params.limit,
  });
  return {
    ...result,
    note: "Console messages + failed loads captured by this test window. level:'error' is the fastest way to find runtime problems.",
  };
}

export async function testWindowEval(params) {
  const api = desktopApi();
  const code = String(params.code ?? "");
  if (!code.trim()) {
    throw structuredError("INVALID_INPUT", "code is required for test window evaluation.");
  }
  if (code.length > MAX_EVAL_CHARS) {
    throw structuredError("OUTPUT_TOO_LARGE", "code exceeds the evaluation input budget.");
  }
  return api.eval({ id: params.id, code, timeoutMs: params.timeoutMs });
}

export async function testWindowDom(params) {
  const api = desktopApi();
  return api.dom({
    id: params.id,
    selector: params.selector,
    limit: params.limit,
    withText: params.withText,
    withRect: params.withRect,
    withAttrs: params.withAttrs,
  });
}

export async function testWindowScreenshot(params) {
  const api = desktopApi();
  return api.screenshot({
    id: params.id,
    format: params.format,
    quality: params.quality,
    maxBytes: params.maxBytes,
  });
}

export async function testWindowResize(params) {
  const api = desktopApi();
  return api.resize({ id: params.id, width: params.width, height: params.height });
}

export async function testWindowClose(params) {
  const api = desktopApi();
  return api.close({ id: params.id });
}

export async function testWindowList() {
  const api = desktopApi();
  return api.list();
}
