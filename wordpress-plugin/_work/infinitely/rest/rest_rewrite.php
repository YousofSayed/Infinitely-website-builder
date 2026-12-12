<?php
/**
 * Infinitely Studio — make /wp-json/ reachable on every site.
 *
 * WordPress serves the REST API at `/wp-json/...` only when the site has pretty
 * permalinks: the `/wp-json/` prefix is a rewrite rule that core writes into
 * .htaccess. On a site with "Plain" permalinks the WordPress block in .htaccess
 * is empty, so Apache never hands `/wp-json/...` to PHP. Apache answers the
 * preflight (OPTIONS) itself, with no CORS header, and the browser reports a
 * CORS error. No PHP code can answer that request, because PHP never runs.
 *
 * This file adds one small, idempotent .htaccess block so `/wp-json/...` always
 * reaches `index.php` with the `rest_route` parameter WordPress understands:
 *
 *   /wp-json/infinitely-api/v1/connect
 *   -> /index.php?rest_route=/infinitely-api/v1/connect
 *
 * It works on a plain site, on a pretty-permalink site (the WordPress rules do
 * the same thing) and on a site in a subdirectory (the rewrite base comes from
 * home_url()). Servers that do not read .htaccess (nginx) ignore it, and the
 * REST URL with `?rest_route=` still works there.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * The rewrite base for the site: "/" for a domain root, "/blog/" for a site in
 * a subdirectory. Always starts and ends with a slash.
 */
function inf_rest_rewrite_base()
{
    $path = (string) wp_parse_url(home_url('/'), PHP_URL_PATH);
    $path = '/' . trim($path, '/');

    return $path === '/' ? '/' : $path . '/';
}

/**
 * The Apache rules. Only the `/wp-json` prefix is touched, so pages, uploads
 * and the WordPress block keep working exactly as they are.
 */
function inf_rest_rewrite_rules()
{
    return [
        '<IfModule mod_rewrite.c>',
        'RewriteEngine On',
        'RewriteBase ' . inf_rest_rewrite_base(),
        'RewriteRule ^index\\.php$ - [L]',
        'RewriteRule ^wp-json/?$ index.php?rest_route=/ [QSA,L]',
        'RewriteRule ^wp-json/(.*)$ index.php?rest_route=/$1 [QSA,L]',
        '</IfModule>',
    ];
}

/**
 * True when the current .htaccess already sends /wp-json to index.php.
 */
function inf_rest_htaccess_has_rule($content)
{
    return strpos((string) $content, '# BEGIN Infinitely REST API') !== false;
}

/**
 * Write the block once per plugin version, on activation and on the first
 * request after an update. It never runs on every request.
 */
function inf_rest_htaccess_ensure()
{
    $version = '1';
    if (get_option('inf_rest_htaccess_version') === $version) {
        return true;
    }

    // Nginx and other servers do not read .htaccess, so do not create one. The
    // REST URL with `?rest_route=` already works there.
    $software = isset($_SERVER['SERVER_SOFTWARE']) ? strtolower((string) $_SERVER['SERVER_SOFTWARE']) : '';
    if ($software !== '' && strpos($software, 'apache') === false) {
        return false;
    }

    // Without these helpers WordPress cannot merge a block into .htaccess.
    if (!function_exists('insert_with_markers')) {
        require_once ABSPATH . 'wp-admin/includes/misc.php';
    }
    if (!function_exists('get_home_path')) {
        require_once ABSPATH . 'wp-admin/includes/file.php';
    }
    if (!function_exists('insert_with_markers')) {
        return false;
    }

    $home_path = rtrim((string) get_home_path(), '/\\');
    if ($home_path === '') {
        return false;
    }

    $htaccess = $home_path . DIRECTORY_SEPARATOR . '.htaccess';

    // A read-only .htaccess (some hosts) is not an error: the site may already
    // have the rule, and `?rest_route=` keeps working without it.
    $current = file_exists($htaccess) ? (string) @file_get_contents($htaccess) : '';
    if (inf_rest_htaccess_has_rule($current)) {
        update_option('inf_rest_htaccess_version', $version, true);
        return true;
    }

    if ($current === '' && !is_writable(dirname($htaccess))) {
        return false;
    }
    if ($current !== '' && !is_writable($htaccess)) {
        return false;
    }

    $ok = insert_with_markers($htaccess, 'Infinitely REST API', inf_rest_rewrite_rules());

    if ($ok) {
        update_option('inf_rest_htaccess_version', $version, true);
    }

    return (bool) $ok;
}

add_action('init', 'inf_rest_htaccess_ensure', 2);

if (defined('INF_PLUGIN_FILE')) {
    register_activation_hook(INF_PLUGIN_FILE, 'inf_rest_htaccess_ensure');
}
