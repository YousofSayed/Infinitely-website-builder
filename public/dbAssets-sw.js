const bridgeMap = new Map();
let vars = {};

/*
 * In development this file is registered directly instead of the generated
 * Workbox sw.js, so it must replace an already-controlling worker itself.
 * Without skipWaiting() a new worker stays in `waiting` while the old script
 * keeps answering fetches (including the pre-guard version that broke
 * cross-origin Google Fonts requests).
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (ev) => {
  const { command, props } = ev.data;
  console.log(`Sw : data : `, command, props);
  const cond = command?.toLowerCase?.() === "setVar".toLowerCase();
  if (
    Object.keys(props?.obj || {}).includes("previewPage") &&
    props?.obj?.updateOnce
  ) {
    vars = {
      ...vars,
      previewPages: {
        ...(vars?.previewPages || {}),
        ...props.obj.previewPage,
      },
    };

    const previewBroadCastChannel = new BroadcastChannel("preview");
    previewBroadCastChannel.postMessage({
      command: "setPreviewUrl",
      props: {
        url: `${props?.obj?.pageUrl}`,
      },
    });
    previewBroadCastChannel.close();
    console.log(
      `Send Preview URL to Broadcast Channel Is Done 👍`,
      props?.obj?.pageUrl,
      "vars is :",
      props.obj.previewPage,
      vars,
    );

    return;
  }
  vars = { ...vars, ...props.obj };
});

function getOPFSFile(path) {
  navigator.sendBeacon;
}

function parseTextToURI(text = "") {
  const searcher = new URLSearchParams(`value=${text}`);
  return searcher.get("value");
}

const folders = [
  "assets",
  "fonts",
  "pages",
  "libs",
  "js",
  "css",
  "global",
  "editor",
  "index.html",
  "logo.png",
  "logo.webp",
  "logo.avif",
  "screentshot.png",
  "screentshot.webp",
  "screentshot.avif",
];

// Reuse a single BroadcastChannel for all OPFS requests
const opfsBroadcastChannel = new BroadcastChannel("opfs");

async function handleWpPreview(request) {
  const requestUrl = new URL(request.url);

  const target = requestUrl.searchParams.get("url");

  if (!target) {
    return new Response("Missing ?url=", {
      status: 400,
      headers: {
        "Content-Type": "text/plain",
      },
    });
  }

  let targetUrl;

  try {
    targetUrl = new URL(target);
  } catch {
    return new Response("Invalid preview URL", {
      status: 400,
      headers: {
        "Content-Type": "text/plain",
      },
    });
  }

  if (targetUrl.protocol !== "https:") {
    return new Response("Only HTTPS URLs are allowed", {
      status: 400,
      headers: {
        "Content-Type": "text/plain",
      },
    });
  }

  try {
    // WordPress performs the actual server-side request.
    const proxyUrl = new URL(
      "https://infinitely.test/wp-json/infinitely-api/v1/proxy"
    );

    proxyUrl.searchParams.set("url", targetUrl.href);

    console.log("🔥 WP REST PROXY:", proxyUrl.href);

    const response = await fetch(proxyUrl.href, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "follow",
    });

    if (!response.ok) {
      const errorText = await response.text();

      console.error(
        "🔥 WP proxy returned:",
        response.status,
        errorText
      );

      return new Response(errorText || `WP proxy returned ${response.status}`, {
        status: response.status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    }

    const headers = new Headers(response.headers);

    // This response becomes the iframe document on localhost.
    headers.delete("content-security-policy");
    headers.delete("content-security-policy-report-only");
    headers.delete("x-frame-options");
    headers.delete("content-encoding");
    headers.delete("content-length");

    headers.set(
      "Content-Type",
      "text/html; charset=utf-8"
    );

    headers.set(
      "Cache-Control",
      "no-store"
    );

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });

  } catch (error) {
    console.error("🔥 WP preview proxy failed:", error);

    return new Response(
      `Preview failed: ${error.message}`,
      {
        status: 502,
        headers: {
          "Content-Type": "text/plain",
        },
      }
    );
  }
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const req = event.request;

  /*
   * OPFS-backed assets only exist on the app's own origin. A cross-origin
   * `/css` path (for example fonts.googleapis.com/css) used to be treated as a
   * local stylesheet, producing "File name mismatch" and 404 responses. Let
   * every external stylesheet/script go to the network untouched.
   */
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate" && url.pathname === "/wp-preview") {
    console.log("🔥 WP PREVIEW INTERCEPTED");
    event.respondWith(handleWpPreview(event.request));
    return;
  }
  // if (
  //   (req.destination === "iframe" || req.destination === "frame") &&
  //   !req.url.startsWith(self.location.origin)
  // ) {
  //   event.respondWith(fetch(req));
  //   return;
  // }

  let pathname = parseTextToURI(url.pathname);

  const routePrefixes = [
    "edite/styling",
    "edite/motions",
    "edite/interactions",
    "edite/traits",
    "edite/commands",
    "wordpress/select",
    "wordpress/create",
    "wordpress/preview",
    "/edite/",
    "/preview/",
    "/workspace/",
    "/add-blocks/",
  ];
  for (const prefix of routePrefixes) {
    if (pathname.startsWith(prefix)) {
      pathname = `/${pathname.replace(prefix, "")}`;
      break;
    }
  }

  const splittedUrl = pathname.split("/");
  const fileName = splittedUrl.pop();
  let folderPath = splittedUrl.join("/");

  folderPath = folderPath.startsWith("/") ? folderPath.slice(1) : folderPath;
  const entryPoint = folderPath.split("/")[0] || fileName;
  const projectId = vars["projectId"];

  // Handle keep-alive requests
  if (url.pathname.includes("/keep-alive")) {
    event.respondWith(new Response(new Blob(["ok"], { type: "text/plain" })));
    return;
  }

  // Only intercept if the request matches known folders
  if (!folders.includes(entryPoint)) return;

  event.respondWith(
    (async () => {
      const path = `${folderPath}/${fileName}`;
      const fileBraodCastChannel = new BroadcastChannel(path);

      try {
        opfsBroadcastChannel.postMessage({
          type: "getFile",
          from: "sw",
          folderPath,
          fileName,
          projectId,
        });

        const responseFile = await new Promise((resolve, reject) => {
          const callback = (ev) => {
            const { type, file, isExisit, fileName: returnedName } = ev.data;

            if (type !== "sendFile") {
              reject("Invalid response type");
              return;
            }

            if (fileName !== returnedName) {
              reject(
                `File name mismatch: expected ${fileName}, got ${returnedName}`,
              );
              return;
            }

            if (isExisit && file) {
              resolve(file);
            } else {
              reject(`No file found: ${path}`);
            }
          };

          fileBraodCastChannel.addEventListener("message", callback, {
            once: true,
          });
        });

        console.log("file from response : ", responseFile);

        return new Response(responseFile.stream(), {
          status: 200,
          headers: {
            "Content-Type": responseFile.type || "image/webp",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Credentials": "true",
            // 🟢 Disable isolation, match Vite’s relaxed mode
            "Cross-Origin-Embedder-Policy": "unsafe-none",
            "Cross-Origin-Opener-Policy": "unsafe-none",
          },
        });
      } catch (err) {
        console.error("SW Fetch error:", err);
        return new Response("File not found", {
          status: 404,
          statusText: `File Not Found for Path: ${folderPath}`,
        });
      } finally {
        fileBraodCastChannel.close();
      }
    })(),
  );
});
