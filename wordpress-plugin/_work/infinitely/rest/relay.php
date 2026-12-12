<?php
/**
 * Infinitely Studio — same-origin bridge page.
 *
 * The builder runs on a different origin than the site (https://localhost:5173,
 * the Electron app, or https://infinitely.pages.dev). A browser refuses to read
 * a cross-origin reply that has no CORS header, and some hosts (InfinityFree,
 * iFastNet, several WAFs) go further: they answer every cross-origin request
 * with a "prove you are a browser" page. That request never reaches PHP, so no
 * header and no code in this plugin can repair it.
 *
 * This page removes the browser from the middle of that problem. It is a normal
 * page of the site, loaded inside a hidden frame of the builder. Because it is
 * the site's own page, four things are true at once:
 *
 *   - it runs JavaScript and keeps cookies, so host browser checks pass;
 *   - its requests to /wp-json/... are same-origin, so CORS never applies;
 *   - its requests carry the site's cookies when they are needed;
 *   - it can send the reply back to the builder with postMessage, which is
 *     allowed between different origins.
 *
 * The page is a closed pipe, not a proxy:
 *
 *   - it only accepts URLs on its own site;
 *   - it only accepts WordPress REST URLs (/wp-json/... or ?rest_route=...);
 *   - every message must carry the random token the builder puts in the URL
 *     hash, and the token is never stored or printed by the site;
 *   - it keeps no data, sets no cookie of its own and is never cached.
 *
 * It is public, like /wp-json/ itself: it forwards the Authorization header it
 * is given, so it can reach exactly what the caller could already reach. It adds
 * no permission of its own.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * True for the bridge page request: /?inf_relay=1
 */
function inf_relay_is_request()
{
    return isset($_GET['inf_relay']) && (string) $_GET['inf_relay'] === '1';
}

/**
 * Answer the bridge request and stop. Runs at `init` (before the theme, before
 * the REST server, before any redirect), so no other output can break the page.
 */
function inf_relay_render()
{
    if (!inf_relay_is_request()) {
        return;
    }

    if (!defined('DONOTCACHEPAGE')) {
        define('DONOTCACHEPAGE', true);
    }

    if (!headers_sent()) {
        // The builder frames this page. A site or security plugin that sends
        // X-Frame-Options / frame-ancestors would stop that, and WordPress adds
        // X-Frame-Options on some admin screens. Remove both for this page only.
        header_remove('X-Frame-Options');
        header_remove('Content-Security-Policy');
        header_remove('X-Content-Security-Policy');
        header('Content-Type: text/html; charset=utf-8', true);
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0', true);
        header('Pragma: no-cache', true);
        header('X-Robots-Tag: noindex, nofollow, noarchive', true);
        header('Referrer-Policy: no-referrer', true);
        header('X-Infinitely-Bridge: 1', true);
    }

    echo <<<'INF_RELAY_HTML'
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="referrer" content="no-referrer">
<title>Infinitely bridge</title>
</head>
<body>
<script>
(function () {
  "use strict";

  var TOKEN = String(location.hash || "").replace(/^#/, "");
  var CHUNK = 0x8000;

  function bytesToBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = "";
    for (var i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
  }

  function send(source, origin, message) {
    if (!source) return;
    var target = (!origin || origin === "null") ? "*" : origin;
    try { source.postMessage(message, target); } catch (error) {}
  }

  function buildBody(raw) {
    if (!raw || typeof raw !== "object") return null;

    if (raw.kind === "text") return String(raw.value == null ? "" : raw.value);
    if (raw.kind === "blob") return raw.blob || null;

    if (raw.kind === "form" && Array.isArray(raw.entries)) {
      var form = new FormData();
      raw.entries.forEach(function (entry) {
        var name = String(entry[0]);
        var value = entry[1];
        if (value && value.__file) {
          try {
            form.append(name, new File([value.blob], value.name || "file", { type: value.type || "" }));
          } catch (error) {
            form.append(name, value.blob, value.name || "file");
          }
        } else {
          form.append(name, value == null ? "" : String(value));
        }
      });
      return form;
    }

    return null;
  }

  function isRestTarget(url) {
    // A site in a subdirectory has /blog/wp-json/..., so look anywhere in the path.
    if (url.pathname.indexOf("/wp-json/") !== -1) return true;
    if (/\/wp-json$/.test(url.pathname)) return true;
    return url.searchParams.has("rest_route");
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.inf_relay !== 1 || data.token !== TOKEN) return;
    if (!data.id) return;

    var reply = { inf_relay: 1, token: TOKEN, id: data.id };
    var target = null;

    try { target = new URL(String(data.url || ""), location.origin); } catch (error) {}

    if (!target || target.origin !== location.origin) {
      reply.error = "The bridge only accepts URLs on this site.";
      send(event.source, event.origin, reply);
      return;
    }

    if (!isRestTarget(target)) {
      reply.error = "The bridge only accepts WordPress REST URLs.";
      send(event.source, event.origin, reply);
      return;
    }

    var method = String(data.method || "GET").toUpperCase();
    var init = {
      method: method,
      headers: data.headers && typeof data.headers === "object" ? data.headers : {},
      cache: "no-store",
      credentials: "same-origin",
      redirect: "follow"
    };

    var body = buildBody(data.body);
    if (body !== null && method !== "GET" && method !== "HEAD") init.body = body;

    fetch(target.href, init).then(function (response) {
      return response.arrayBuffer().then(function (buffer) {
        reply.status = response.status;
        reply.statusText = response.statusText;
        reply.headers = {};
        response.headers.forEach(function (value, key) { reply.headers[key] = value; });
        reply.encoding = "base64";
        reply.body = bytesToBase64(buffer);
        send(event.source, event.origin, reply);
      });
    }).catch(function (error) {
      reply.error = String((error && error.message) || error || "The request failed.");
      send(event.source, event.origin, reply);
    });
  });

  function announce() {
    if (!window.parent || window.parent === window) return;
    try {
      window.parent.postMessage({ inf_relay: 1, token: TOKEN, ready: true, version: "1.3.7" }, "*");
    } catch (error) {}
  }

  announce();
})();
</script>
</body>
</html>
INF_RELAY_HTML;

    exit;
}

add_action('init', 'inf_relay_render', 1);
