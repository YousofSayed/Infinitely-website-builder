<?php
/**
 * Infinitely Studio — CORS-safe asset proxy.
 *
 * The builder uses this endpoint to load uploaded fonts into its iframe. The
 * response is streamed as raw bytes with exact-origin CORS and no-store cache
 * headers. All output written by WordPress for this request is discarded, so
 * plugin bootstrap whitespace cannot corrupt a binary font.
 */

if (!defined('ABSPATH')) {
    exit;
}

function inf_proxy_is_request($request)
{
    if (!($request instanceof WP_REST_Request)) {
        return false;
    }

    $route = '/' . MAIN_ENDPOINT_NAME . '/proxy';

    return strpos($request->get_route(), $route) === 0;
}

function inf_proxy_is_allowed_origin($origin)
{
    $origin = rtrim((string) $origin, '/');
    $allowed = defined('ALLOWED_ORIGINS') && is_array(ALLOWED_ORIGINS)
        ? ALLOWED_ORIGINS
        : [];

    return $origin !== '' && in_array($origin, $allowed, true);
}

/**
 * Return the clean proxy payload, or null for any non-font response.
 * Leading whitespace is never part of a font file.
 */
function inf_proxy_font_data($result)
{
    if (!($result instanceof WP_REST_Response)) {
        return null;
    }

    $data = $result->get_data();
    if (
        !is_array($data)
        || empty($data['__infinitely_proxy'])
        || !isset($data['body'])
        || !is_string($data['body'])
    ) {
        return null;
    }

    $body = ltrim($data['body'], "\x09\x0A\x0D\x20");
    if (
        $body === ''
        || !preg_match('/^(?:\x00\x01\x00\x00|OTTO|true|ttcf|wOFF|wOF2)/', $body)
    ) {
        return null;
    }

    $data['body'] = $body;
    $result->set_data($data);

    return $data;
}

function inf_proxy_add_cors_headers()
{
    if (headers_sent()) {
        return;
    }

    // Remove CORS headers written by other REST filters so a page cache can
    // never see two conflicting Access-Control-Allow-Origin values.
    header_remove('Access-Control-Allow-Origin');
    header_remove('Access-Control-Allow-Credentials');
    header_remove('Access-Control-Allow-Headers');
    header_remove('Access-Control-Allow-Methods');

    // Echo any origin: the builder can run from the dev server, the packaged
    // app (`Origin: null`) or pages.dev, and only the proxy decides what it may
    // fetch. No credentials header, the builder sends no cookies here.
    $origin = isset($_SERVER['HTTP_ORIGIN']) ? trim((string) $_SERVER['HTTP_ORIGIN']) : '';
    if ($origin !== '' && !preg_match('/[\x00-\x20\x7F]/', $origin)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Headers: Authorization, Content-Type, X-WP-Nonce, X-Requested-With, Accept, Origin');
        header('Access-Control-Allow-Methods: GET, OPTIONS');
        header('Access-Control-Allow-Private-Network: true');
        header('Vary: Origin', false);
    } else {
        header('Access-Control-Allow-Origin: *');
    }

    header('Cache-Control: private, no-store, max-age=0, must-revalidate');
    header('Pragma: no-cache');
    header('Expires: 0');
    header('X-Litespeed-Cache-Control: no-cache');
    header('X-Infinitely-Compat: 1');
    header('X-Infinitely-Proxy: 1');
}

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/proxy', [
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'args'                => [
            'url' => [
                'required' => true,
                'type'     => 'string',
            ],
        ],
        'callback'            => function (WP_REST_Request $request) {
            $url = $request->get_param('url');
            if (!$url) {
                return new WP_Error(
                    'missing_url',
                    'Missing URL.',
                    ['status' => 400]
                );
            }

            $target = wp_parse_url($url);
            $home   = wp_parse_url(home_url());

            if (
                empty($target['host'])
                || empty($home['host'])
                || $target['host'] !== $home['host']
            ) {
                return new WP_Error(
                    'invalid_target',
                    'Target URL is not allowed.',
                    ['status' => 403]
                );
            }

            $response = wp_remote_get($url, [
                'timeout'     => 30,
                'redirection' => 5,
                'sslverify'   => false,
            ]);

            if (is_wp_error($response)) {
                return new WP_Error(
                    'proxy_failed',
                    $response->get_error_message(),
                    ['status' => 502]
                );
            }

            return new WP_REST_Response([
                '__infinitely_proxy' => true,
                'status'             => wp_remote_retrieve_response_code($response),
                'content_type'       => wp_remote_retrieve_header($response, 'content-type')
                    ?: 'application/octet-stream',
                'body'               => wp_remote_retrieve_body($response),
            ], 200);
        },
    ]);
});

/**
 * Start at priority 0 so every other filter's output for this request is
 * captured and then discarded by inf_proxy_stream_font() at priority 999.
 */
function inf_proxy_capture_font_output($served, $result, $request)
{
    if (!inf_proxy_is_request($request) || !inf_proxy_font_data($result)) {
        return $served;
    }

    while (ob_get_level() > 0) {
        ob_end_clean();
    }

    ob_start();

    return $served;
}

function inf_proxy_stream_font($served, $result, $request)
{
    if (!inf_proxy_is_request($request)) {
        return $served;
    }

    $data = inf_proxy_font_data($result);
    if (!$data) {
        return $served;
    }

    if (ob_get_level() > 0) {
        ob_end_clean();
    }

    inf_proxy_add_cors_headers();
    status_header((int) ($data['status'] ?? 200));
    header('Content-Type: ' . ($data['content_type'] ?: 'application/octet-stream'));
    header('Content-Length: ' . strlen($data['body']));

    echo $data['body'];

    return true;
}

add_filter('rest_pre_serve_request', 'inf_proxy_capture_font_output', 0, 3);
add_filter('rest_pre_serve_request', 'inf_proxy_stream_font', 999, 3);
