<?php
/**
 * Infinitely Studio — CORS for builder requests.
 *
 * The builder runs on a different origin than the WordPress site: the Vite dev
 * server (https://localhost:5173), the packaged Electron app (Origin: null) or
 * https://infinitely.pages.dev. Every builder call is cross-origin, and the
 * browser sends a preflight (OPTIONS) before it.
 *
 * Why this file is written the way it is:
 *   - Headers are sent the moment the plugin file loads, not on `init`. Any
 *     plugin, theme or stray whitespace that prints before `init` sends the
 *     headers first, and then the browser sees no Access-Control-Allow-Origin.
 *     Sending at load means our headers are already queued when that happens.
 *   - The origin is echoed exactly. There is no allowlist: an unknown origin
 *     used to get no header at all, and the browser reports that as a CORS
 *     error. CORS only decides who may READ a response, so the REST endpoints
 *     keep their own permission callbacks and Authorization checks.
 *   - The headers the browser asks for (Access-Control-Request-Headers) are
 *     echoed back. A fixed list rejected requests that carried anything else.
 *   - Private-network preflights are answered. Chrome blocks a public or
 *     localhost origin from reaching a local/LAN site (koko.test, 192.168.x.x)
 *     unless the reply has Access-Control-Allow-Private-Network: true.
 *   - Access-Control-Allow-Credentials is NOT sent. The builder authenticates
 *     with the Authorization header, not cookies, and Chromium refuses
 *     `Origin: null` together with credentials. It is also the one combination
 *     that would let any website read the user's logged-in responses.
 *   - Each header is written once. Core and other plugins are removed first, so
 *     a response can never carry two different Access-Control-Allow-Origin
 *     values (browsers reject that too).
 *   - A REST reply is never cached with its CORS headers. A page cache that
 *     stores one origin's reply hands it to the next origin, and that origin
 *     gets a CORS error. REST responses here are always no-store.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * The requesting origin, cleaned. Empty string when missing or malformed.
 */
function inf_cors_request_origin()
{
    $origin = isset($_SERVER['HTTP_ORIGIN']) ? trim((string) $_SERVER['HTTP_ORIGIN']) : '';

    // Control characters, spaces and DEL are never part of an origin. Echoing
    // them would send an invalid header and the browser would reject it.
    if ($origin === '' || preg_match('/[\x00-\x20\x7F]/', $origin)) {
        return '';
    }

    return substr($origin, 0, 255);
}

/**
 * True for any REST request: /wp-json/..., ?rest_route=..., or a REST base that
 * a site moved with the `rest_url_prefix` filter.
 */
function inf_cors_is_rest_request()
{
    static $is_rest = null;
    if ($is_rest !== null) {
        return $is_rest;
    }

    $uri = isset($_SERVER['REQUEST_URI']) ? (string) $_SERVER['REQUEST_URI'] : '';

    if (strpos($uri, '/wp-json/') !== false || substr($uri, -8) === '/wp-json') {
        return $is_rest = true;
    }

    if (isset($_GET['rest_route']) && $_GET['rest_route'] !== '') {
        return $is_rest = true;
    }

    // The REST base can be renamed. Compare against the real REST path too, but
    // only when WordPress can build one (after rewrite rules exist).
    if (function_exists('rest_get_url_prefix') && function_exists('get_option')) {
        $prefix = '/' . trim((string) rest_get_url_prefix(), '/') . '/';
        if ($prefix !== '//' && strpos($uri, $prefix) !== false) {
            return $is_rest = true;
        }
    }

    return $is_rest = false;
}

/**
 * Write the CORS headers for the current request.
 *
 * Safe to call more than once: every call rewrites the same single values, so
 * a later call (after core or another plugin) still wins.
 *
 * @return bool True when the headers were written.
 */
function inf_cors_set_headers()
{
    if (headers_sent()) {
        return false;
    }

    $origin = inf_cors_request_origin();

    // One value per header: drop anything set before us, including core's.
    header_remove('Access-Control-Allow-Origin');
    header_remove('Access-Control-Allow-Credentials');
    header_remove('Access-Control-Allow-Headers');
    header_remove('Access-Control-Allow-Methods');
    header_remove('Access-Control-Allow-Private-Network');

    header('Access-Control-Allow-Origin: ' . ($origin !== '' ? $origin : '*'), true);
    header('Access-Control-Allow-Methods: OPTIONS, GET, POST, PUT, PATCH, DELETE', true);

    $requested = isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS'])
        ? (string) $_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS']
        : '';
    $requested = trim((string) preg_replace('/[^A-Za-z0-9\-, _]/', '', $requested));

    if ($requested === '') {
        $requested = 'Authorization, Content-Type, X-WP-Nonce, X-Requested-With, Accept, Origin';
    }

    header('Access-Control-Allow-Headers: ' . $requested, true);
    header(
        'Access-Control-Expose-Headers: Authorization, X-WP-Nonce, X-WP-Total, X-WP-TotalPages, Location, Content-Disposition, Content-Range',
        true
    );
    header('Access-Control-Max-Age: 86400', true);

    if (!empty($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_PRIVATE_NETWORK'])) {
        header('Access-Control-Allow-Private-Network: true', true);
    }

    // `false` appends, so a host or plugin that already set Vary keeps it.
    // A static guard stops repeated calls from adding the same token twice.
    static $vary_sent = false;
    if (!$vary_sent) {
        header('Vary: Origin', false);
        $vary_sent = true;
    }

    return true;
}

/**
 * Answer a REST preflight. Called at `init` and again at `parse_request`, so a
 * redirect, a capability check or a route 404 cannot answer it first.
 *
 * @return bool True when the preflight was answered and the request ended.
 */
function inf_cors_answer_preflight()
{
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'OPTIONS') {
        return false;
    }

    if (!inf_cors_is_rest_request()) {
        return false;
    }

    // Even if another plugin already printed something, the headers written at
    // load are on the wire, so answer with a clear status and stop.
    if (!headers_sent()) {
        inf_cors_set_headers();
        header('Allow: OPTIONS, GET, POST, PUT, PATCH, DELETE', true);
        // Cache plugins must not store one origin's preflight for another.
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0', true);
        header('Pragma: no-cache', true);
        status_header(204);
        header('Content-Length: 0', true);
    }

    exit;
}

/* -------------------------------------------------------------------------
 * 1. Immediately: the earliest point a plugin can write headers.
 * ---------------------------------------------------------------------- */
if (inf_cors_is_rest_request()) {
    inf_cors_set_headers();

    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        // Answer at the first hook, then again after rewrite rules, which is
        // where hosts and security plugins handle OPTIONS. The first one wins.
        add_action('init', 'inf_cors_answer_preflight', 0);
        add_action('parse_request', 'inf_cors_answer_preflight', 0);
    }
}

/* -------------------------------------------------------------------------
 * 2. Every REST response, including errors and preflights, keeps the headers.
 *    Runs last so nothing that runs before it can leave a stale or missing
 *    Access-Control-Allow-Origin behind.
 * ---------------------------------------------------------------------- */
add_filter('rest_pre_serve_request', function ($served) {
    if (!headers_sent()) {
        inf_cors_set_headers();
    }

    return $served;
}, PHP_INT_MAX, 1);

/* -------------------------------------------------------------------------
 * 3. Core sends its own CORS headers late. Rewrite them right after it, so the
 *    reply never carries core's credentials flag and never loses ours.
 * ---------------------------------------------------------------------- */
add_filter('rest_post_dispatch', function ($result) {
    if (!headers_sent()) {
        inf_cors_set_headers();
    }

    return $result;
}, PHP_INT_MAX, 1);

/* -------------------------------------------------------------------------
 * 4. A REST reply is never stored by a page cache, because a cached copy of
 *    one origin's CORS headers is a CORS error for every other origin.
 * ---------------------------------------------------------------------- */
add_action('rest_api_init', function () {
    if (!defined('DONOTCACHEPAGE')) {
        define('DONOTCACHEPAGE', true);
    }

    if (!headers_sent()) {
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0', true);
        header('Pragma: no-cache', true);
    }
}, 0);
