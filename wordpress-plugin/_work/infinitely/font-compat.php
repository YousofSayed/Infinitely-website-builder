<?php
/**
 * Infinitely Studio — font delivery and CORS compatibility.
 *
 * This logic lives in the main plugin. No companion compatibility plugin or
 * mu-plugin is required. It keeps uploaded fonts usable from the builder's
 * approved renderer origins and repairs legacy `../fonts/...` CSS URLs.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * The builder origins that may make cross-origin font requests.
 */
function inf_font_allowed_origins()
{
    if (defined('ALLOWED_ORIGINS') && is_array(ALLOWED_ORIGINS)) {
        return ALLOWED_ORIGINS;
    }

    return [
        'https://infinitely.pages.dev',
        'http://localhost:5173',
        'https://localhost:5173',
        'http://127.0.0.1:5173',
        'https://127.0.0.1:5173',
    ];
}

function inf_font_is_allowed_origin($origin)
{
    $origin = rtrim((string) $origin, '/');

    return $origin !== '' && in_array($origin, inf_font_allowed_origins(), true);
}

/**
 * Uploads rename `Alexandria-600.ttf` to `Alexandria-600-ttf.ttf`. Legacy CSS
 * can still contain the original name, so try both without touching any other
 * uploaded file.
 */
function inf_font_candidates($basename)
{
    $basename = sanitize_file_name(basename((string) $basename));
    $ext = strtolower(pathinfo($basename, PATHINFO_EXTENSION));
    if (!$ext) {
        return [];
    }

    $base = preg_replace('/\.' . preg_quote($ext, '/') . '$/i', '', $basename);
    $candidates = [
        $basename,
        $base . '-ttf.' . $ext,
        $base . '-ttf-ttf.' . $ext,
        $base . '-ttf-ttf-ttf.' . $ext,
    ];

    return array_values(array_unique(array_map('strtolower', array_filter($candidates))));
}

/**
 * Find a real font inside uploads, never anywhere else.
 */
function inf_font_find_uploaded_font($basename)
{
    $upload = wp_upload_dir();
    $basedir = !empty($upload['basedir']) ? realpath($upload['basedir']) : false;
    if (!$basedir) {
        return null;
    }

    $cache_key = 'inf_font_file_' . md5(strtolower(basename((string) $basename)));
    $cached = get_transient($cache_key);
    if (is_string($cached) && $cached !== '') {
        $cached_real = realpath($cached);
        if ($cached_real && strpos($cached_real, $basedir) === 0 && is_file($cached_real)) {
            return $cached_real;
        }
    }

    $candidates = inf_font_candidates($basename);
    if (!$candidates) {
        return null;
    }

    $found = null;
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($basedir, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::LEAVES_ONLY
    );

    foreach ($iterator as $file) {
        if (!$file->isFile() || !in_array(strtolower($file->getFilename()), $candidates, true)) {
            continue;
        }

        $real = realpath($file->getPathname());
        if ($real && strpos($real, $basedir) === 0) {
            $found = $real;
            break;
        }
    }

    if ($found) {
        set_transient($cache_key, $found, DAY_IN_SECONDS);
    }

    return $found;
}

/**
 * Detect a legacy `../fonts/<file>` request from an uploaded fonts.css.
 *
 * WordPress routes missing uploads through index.php, so template_redirect
 * sees the 404 without any extra rewrite rule. Existing uploads are still
 * served directly by Apache/Nginx and never reach this callback.
 */
function inf_font_requested_legacy_font()
{
    if (empty($_SERVER['REQUEST_URI'])) {
        return '';
    }

    $path = wp_parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (!is_string($path)) {
        return '';
    }

    $upload = wp_upload_dir();
    $base_path = !empty($upload['baseurl'])
        ? wp_parse_url((string) $upload['baseurl'], PHP_URL_PATH)
        : '';
    if (!is_string($base_path) || trim($base_path, '/') === '') {
        $base_path = '/wp-content/uploads';
    }

    $pattern = '#^' . preg_quote('/' . trim($base_path, '/'), '#')
        . '/(?:.*/)?fonts/([^/]+\.(?:ttf|otf|woff2?|eot))$#i';

    if (!preg_match($pattern, rawurldecode($path), $matches)) {
        return '';
    }

    return sanitize_file_name(basename($matches[1]));
}

function inf_maybe_serve_missing_font()
{
    $basename = inf_font_requested_legacy_font();
    if (!$basename || !preg_match('/\.(ttf|otf|woff2?|eot)$/i', $basename)) {
        return;
    }

    $file = inf_font_find_uploaded_font($basename);
    if (!$file || !is_file($file)) {
        return;
    }

    // WordPress reached this callback through its 404 path. The request is
    // being fulfilled, so replace that status before streaming the font.
    status_header(200);

    $ext = strtolower(pathinfo($basename, PATHINFO_EXTENSION));
    $mimes = [
        'ttf'   => 'font/ttf',
        'otf'   => 'font/otf',
        'woff'  => 'font/woff',
        'woff2' => 'font/woff2',
        'eot'   => 'application/vnd.ms-fontobject',
    ];

    // Echo any origin: a blocked font is a broken page, and the file is public
    // upload content. Never send two Allow-Origin values.
    $origin = get_http_origin();
    if ($origin) {
        header('Access-Control-Allow-Origin: ' . $origin, true);
    } else {
        header('Access-Control-Allow-Origin: *', true);
    }

    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept');
    header('Cross-Origin-Resource-Policy: cross-origin');
    header('Vary: Origin', false);
    header('Content-Type: ' . ($mimes[$ext] ?? 'application/octet-stream'));
    header('Content-Length: ' . filesize($file));
    header('Cache-Control: public, max-age=31536000');
    header('X-Infinitely-Font: 1');

    // Discard anything WordPress captured before this callback. A single
    // leading blank byte makes browsers reject the font as corrupt.
    while (ob_get_level() > 0) {
        ob_end_clean();
    }

    readfile($file);
    exit;
}

add_action('template_redirect', 'inf_maybe_serve_missing_font', 0);

/**
 * One authoritative Apache rule for static font uploads. It replaces the
 * earlier overlapping blocks rather than adding a fourth one.
 */
function inf_font_htaccess_rules()
{
    return [
        '<IfModule mod_headers.c>',
        '  <FilesMatch "\.(ttf|ttc|otf|eot|woff|woff2|svg|splinecode|spline)$">',
        '    Header always unset Access-Control-Allow-Origin',
        '    Header always unset Access-Control-Allow-Credentials',
        '    Header always set Access-Control-Allow-Origin "*"',
        '    Header always set Access-Control-Allow-Methods "GET, OPTIONS"',
        '    Header always set Cross-Origin-Resource-Policy "cross-origin"',
        '    Header always merge Vary "Origin"',
        '  </FilesMatch>',
        '</IfModule>',
    ];
}

function inf_font_htaccess_strip_legacy_blocks($content)
{
    $content = (string) $content;
    $blocks = [
        ['# BEGIN Infinitely Fonts CORS', '# END Infinitely Fonts CORS'],
        ['# BEGIN Infinitely Compat Fonts CORS', '# END Infinitely Compat Fonts CORS'],
        ['# BEGIN Infinitely Studio Font CORS', '# END Infinitely Studio Font CORS'],
        ['# --- CORS for fonts and uploads (generated by plugin) ---', '# --- END CORS ---'],
    ];

    foreach ($blocks as $block) {
        $pattern = '/' . preg_quote($block[0], '/') . '.*?' . preg_quote($block[1], '/') . '\R?/is';
        $content = preg_replace($pattern, '', $content);
    }

    return preg_replace("/\n{3,}/", "\n\n", $content);
}

/**
 * Idempotently rewrite .htaccess. Runs once per plugin version, on activation
 * and on the first normal request after an update.
 */
function inf_font_htaccess_ensure()
{
    $version = '2';
    if (get_option('inf_font_htaccess_version') === $version) {
        return true;
    }

    require_once ABSPATH . 'wp-admin/includes/misc.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';

    if (!function_exists('insert_with_markers') || !function_exists('get_home_path')) {
        return false;
    }

    $home_path = rtrim((string) get_home_path(), DIRECTORY_SEPARATOR);
    if ($home_path === '') {
        return false;
    }

    $htaccess = $home_path . DIRECTORY_SEPARATOR . '.htaccess';

    if (file_exists($htaccess) && is_writable($htaccess)) {
        $current = file_get_contents($htaccess);
        if ($current !== false) {
            $clean = inf_font_htaccess_strip_legacy_blocks($current);
            if ($clean !== $current) {
                file_put_contents($htaccess, $clean, LOCK_EX);
            }
        }
    }

    $ok = insert_with_markers($htaccess, 'Infinitely Fonts CORS', inf_font_htaccess_rules());
    if ($ok) {
        update_option('inf_font_htaccess_version', $version, true);
    }

    return (bool) $ok;
}

add_action('init', 'inf_font_htaccess_ensure', 1);

if (defined('INF_PLUGIN_FILE')) {
    register_activation_hook(INF_PLUGIN_FILE, 'inf_font_htaccess_ensure');
}
