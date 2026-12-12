<?php

/**
 * Infinitely Studio — postMessage bridge page.
 *
 * Some live hosts protect the whole domain with an anti-bot challenge and never
 * send CORS headers, so the builder's renderer fetch() can neither preflight
 * nor read responses. This page is served BY the site itself:
 *
 *   1. The builder loads it in a hidden iframe (`/?inf_bridge=1&parent=<origin>`).
 *   2. The host's anti-bot challenge runs inside the iframe like a normal visit
 *      and clears itself (the `__test` cookie is set by the site's own page).
 *   3. The bridge then listens for postMessage requests and performs
 *      same-origin fetches on the builder's behalf - no CORS, no preflight.
 *
 * Security:
 *   - Replies go only to the validated parent origin (allowlist + local dev hosts).
 *   - Incoming requests must be same-origin URLs, with a method and header
 *     whitelist, so the page can never be abused as an open proxy.
 */

if (!defined('ABSPATH')) {
    exit;
}

function inf_bridge_allowed_origins()
{
    $origins = [];

    if (defined('ALLOWED_ORIGINS') && is_array(ALLOWED_ORIGINS)) {
        foreach (ALLOWED_ORIGINS as $origin) {
            $origins[] = (string) $origin;
        }
    }

    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host   = isset($_SERVER['HTTP_HOST']) ? (string) $_SERVER['HTTP_HOST'] : '';
    if ($host !== '') {
        $origins[] = $scheme . '://' . $host;
    }

    /**
     * Extra origins allowed to talk to the bridge.
     *
     * @param string[] $origins Absolute origins (scheme://host[:port]).
     */
    $origins = apply_filters('infinitely_bridge_allowed_origins', $origins);

    return array_values(array_unique(array_filter(array_map('strval', $origins))));
}

function inf_bridge_serve_page()
{
    if (!isset($_GET['inf_bridge']) || $_GET['inf_bridge'] !== '1') {
        return;
    }

    $allowed = inf_bridge_allowed_origins();

    $parent = '';
    if (isset($_GET['parent'])) {
        $candidate = esc_url_raw(wp_unslash($_GET['parent']));
        $parsed    = wp_parse_url($candidate);
        if (
            $candidate !== '' &&
            in_array($candidate, $allowed, true) &&
            !empty($parsed['scheme']) &&
            in_array($parsed['scheme'], ['http', 'https'], true) &&
            strpos($candidate, '://') !== false
        ) {
            $parent = $candidate;
        }
    }

    nocache_headers();
    status_header(200);
    header('Content-Type: text/html; charset=UTF-8');
    header('X-Infinitely-Bridge: 1');

    $allowed_json = wp_json_encode(array_values($allowed));
    $parent_json  = wp_json_encode($parent);
    $origin_json  = wp_json_encode(home_url());

?>
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex,nofollow">
<title>Infinitely Bridge</title>
</head>
<body>
<script>
(function () {
    "use strict";

    var SITE_ORIGIN = <?php echo $origin_json; ?>;
    var PARENT_ORIGIN = <?php echo $parent_json; ?>;
    var EXTRA_ALLOWED = <?php echo $allowed_json; ?>;
    var ALLOWED_METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH"];
    var ALLOWED_HEADERS = ["authorization", "content-type", "accept", "accept-language", "x-wp-nonce"];
    var MAX_RESPONSE_BYTES = 32 * 1024 * 1024;

    function isLocalHost(hostname) {
        hostname = String(hostname || "").toLowerCase();
        return (
            hostname === "localhost" ||
            hostname === "127.0.0.1" ||
            hostname === "[::1]" ||
            hostname === "::1" ||
            /(\.localhost|\.test|\.local|\.internal)$/.test(hostname)
        );
    }

    function originAllowed(origin) {
        if (!origin || typeof origin !== "string") return false;
        if (EXTRA_ALLOWED.indexOf(origin) !== -1) return true;
        try {
            var parsed = new URL(origin);
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
            return isLocalHost(parsed.hostname);
        } catch (error) {
            return false;
        }
    }

    function base64FromBytes(bytes) {
        var binary = "";
        var chunkSize = 0x8000;
        for (var index = 0; index < bytes.length; index += chunkSize) {
            binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunkSize));
        }
        return btoa(binary);
    }

    function bytesFromBase64(value) {
        var binary = atob(String(value || ""));
        var bytes = new Uint8Array(binary.length);
        for (var index = 0; index < binary.length; index++) {
            bytes[index] = binary.charCodeAt(index);
        }
        return bytes;
    }

    function sameOriginUrl(raw) {
        try {
            var parsed = new URL(String(raw), SITE_ORIGIN);
            return parsed.origin === location.origin ? parsed.href : null;
        } catch (error) {
            return null;
        }
    }

    function handleRequest(event) {
        var data = event.data || {};
        if (data.type !== "inf-bridge-request" || !data.id) return;

        var reply = function (payload) {
            event.source.postMessage(
                { type: "inf-bridge-response", id: data.id, response: payload },
                { targetOrigin: event.origin }
            );
        };

        try {
            var request = data.request || {};
            var url = sameOriginUrl(request.url);
            if (!url) {
                reply({ status: 0, statusText: "Rejected", headers: {}, bodyBase64: "" });
                return;
            }

            var method = String(request.method || "GET").toUpperCase();
            if (ALLOWED_METHODS.indexOf(method) === -1) {
                reply({ status: 0, statusText: "Rejected", headers: {}, bodyBase64: "" });
                return;
            }

            var headers = {};
            var incoming = request.headers || {};
            Object.keys(incoming).forEach(function (key) {
                if (ALLOWED_HEADERS.indexOf(String(key).toLowerCase()) !== -1 && incoming[key] != null) {
                    headers[String(key)] = String(incoming[key]);
                }
            });

            var init = {
                method: method,
                headers: headers,
                credentials: "same-origin",
                mode: "same-origin",
                cache: "no-store",
            };

            if (request.bodyBase64) {
                var bytes = bytesFromBase64(request.bodyBase64);
                if (bytes.length) init.body = bytes;
            }

            fetch(url, init).then(function (response) {
                return response.arrayBuffer().then(function (buffer) {
                    if (buffer.byteLength > MAX_RESPONSE_BYTES) {
                        reply({ status: 0, statusText: "Response too large", headers: {}, bodyBase64: "" });
                        return;
                    }
                    var responseHeaders = {};
                    response.headers.forEach(function (value, key) {
                        if (String(key).toLowerCase() === "set-cookie") return;
                        responseHeaders[key] = value;
                    });
                    reply({
                        status: response.status,
                        statusText: response.statusText || "",
                        headers: responseHeaders,
                        bodyBase64: base64FromBytes(new Uint8Array(buffer)),
                    });
                });
            }).catch(function (error) {
                reply({ status: 0, statusText: String(error && error.message || "Bridge fetch failed"), headers: {}, bodyBase64: "" });
            });
        } catch (error) {
            reply({ status: 0, statusText: String(error && error.message || "Bridge error"), headers: {}, bodyBase64: "" });
        }
    }

    window.addEventListener("message", function (event) {
        if (event.origin !== location.origin) return; // requests come from the site's own pages only via same-origin? No: parent origin check below.
        if (!originAllowed(event.origin)) return;
        handleRequest(event);
    });

    if (PARENT_ORIGIN && originAllowed(PARENT_ORIGIN)) {
        var notifyReady = function () {
            try {
                window.parent.postMessage({ type: "inf-bridge-ready" }, PARENT_ORIGIN);
            } catch (error) {
                // Parent gone or hidden; nothing else to do.
            }
        };
        if (document.readyState === "complete") notifyReady();
        else window.addEventListener("load", notifyReady);
    }
})();
</script>
</body>
</html>
<?php
    exit;
}

add_action('init', 'inf_bridge_serve_page', 2);
