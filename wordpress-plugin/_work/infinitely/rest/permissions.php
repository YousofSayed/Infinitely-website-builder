<?php

/* ======================================================
 * 3️⃣ CORS
 *
 * Owned by rest/cors.php: one layer answers every preflight at init:0 and
 * sets the headers on every REST response. Do not add CORS headers here again,
 * duplicate values block the request in the browser.
 * ====================================================== */

/* ======================================================
 * 🔥 SINGLE SOURCE OF TRUTH — your mime whitelist
 * Used by both upload_mimes AND wp_check_filetype_and_ext
 * ====================================================== */
function inf_allowed_mimes() {
    return [
        // Images
        'jpg'  => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png'  => 'image/png',
        'gif'  => 'image/gif',
        'webp' => 'image/webp',
        'avif' => 'image/avif',
        'svg'  => 'image/svg+xml',
        // Video
        'mp4'  => 'video/mp4',
        'webm' => 'video/webm',
        'mov'  => 'video/quicktime',
        'avi'  => 'video/x-msvideo',
        'mkv'  => 'video/x-matroska',
        // Audio
        'mp3'  => 'audio/mpeg',
        'wav'  => 'audio/wav',
        'ogg'  => 'audio/ogg',
        'aac'  => 'audio/aac',
        // Scripts & styles
        'js'   => 'application/javascript',
        'css'  => 'text/css',
        'json' => 'application/json',
        // Fonts
        'woff'  => 'font/woff',
        'woff2' => 'font/woff2',
        'ttf'   => 'font/ttf',
        'otf'   => 'font/otf',
        'eot'   => 'application/vnd.ms-fontobject',
        // Builder-owned 3D/scene assets
        'splinecode' => 'application/vnd.spline.scene',
        'spline'     => 'application/vnd.spline.scene',
        'glb'        => 'model/gltf-binary',
        'gltf'       => 'model/gltf+json',
        'usdz'       => 'model/vnd.usdz+zip',
        // Docs
        'pdf'  => 'application/pdf',
        'doc'  => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'xls'  => 'application/vnd.ms-excel',
        'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ];
}

/* ======================================================
 * 1️⃣ Allow all common mime types (upload_mimes)
 * ====================================================== */
add_filter('upload_mimes', function ($mimes) {
    return array_merge($mimes, inf_allowed_mimes());
});

/* ======================================================
 * 2️⃣ Deterministic MIMEs for every builder-owned extension.
 *    Hosts/security plugins can strip upload_mimes entries later, so this
 *    filter uses our own whitelist instead of the context-filtered $mimes.
 * ====================================================== */
add_filter('wp_check_filetype_and_ext', function ($data, $file, $filename, $mimes, $real_mime) {
    $ext = strtolower(pathinfo((string) $filename, PATHINFO_EXTENSION));
    if (!$ext) {
        return $data;
    }

    $allowed = inf_allowed_mimes();

    if (!isset($allowed[$ext])) {
        // Not in our whitelist → fall through to the default WP check.
        return $data;
    }

    // Never '*/*' or application/octet-stream: WordPress persists this value
    // as post_mime_type and broken values break media grids/galleries.
    return [
        'ext'             => $ext,
        'type'            => $allowed[$ext],
        'proper_filename' => false,
    ];
}, 999999, 5);

/* ======================================================
 * REST: expose real mime + SVG content
 * ====================================================== */
add_filter('rest_prepare_attachment', function ($response, $attachment, $request) {
    $data      = $response->get_data();
    $file_path = get_attached_file($attachment->ID);

    if ($file_path && file_exists($file_path)) {
        $finfo   = new finfo(FILEINFO_MIME_TYPE);
        $real_mime = $finfo->file($file_path);

        if ($real_mime) {
            $data['mime_type'] = $real_mime;
            $type_parts        = explode('/', $real_mime);
            $data['media_type'] = $type_parts[0] ?? 'file';

            if ($real_mime === 'image/svg+xml') {
                $svg_content = file_get_contents($file_path);
                if ($svg_content !== false) {
                    $data['svg_content'] = $svg_content;
                }
            }

            $response->set_data($data);
        }
    }
    return $response;
}, 10, 3);

/* ======================================================
 * .htaccess CORS rules are owned by font-compat.php. This wrapper keeps the
 * old function name working while removing the previous overlapping blocks.
 * ====================================================== */
function inf_generate_htaccess_cors()
{
    if (function_exists('inf_font_htaccess_ensure')) {
        return inf_font_htaccess_ensure();
    }

    return false;
}
add_action('init', 'inf_generate_htaccess_cors', 1);

/* ======================================================
 * PERMISSION (LOGIN + ORIGIN)
 * ====================================================== */
function inf_query_permission($request)
{
    // if (!is_user_logged_in()) {
    //     return false;
    // }
    // $allowed_origins = ALLOWED_ORIGINS;
    // $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    // return in_array($origin, $allowed_origins, true);

    return is_user_logged_in() && current_user_can('edit_posts');

}

// TEMP — drop in functions.php, visit /wp-admin/?inf_repair=1, then delete
add_action('admin_init', function () {
    if (!isset($_GET['inf_repair']) || !current_user_can('manage_options')) return;

    require_once ABSPATH . 'wp-admin/includes/image.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';

    global $wpdb;
    $ids = $wpdb->get_col("SELECT ID FROM {$wpdb->posts} 
        WHERE post_type='attachment' 
        AND post_mime_type IN ('*/*','application/octet-stream','')");

    $report = [];
    foreach ($ids as $id) {
        $file = get_attached_file($id);
        if (!$file || !file_exists($file)) { $report[$id]='missing'; continue; }

        // Detect real mime
        $ft = wp_check_filetype($file);
        $mime = $ft['type'];
        if (!$mime && function_exists('finfo_open')) {
            $fi = finfo_open(FILEINFO_MIME_TYPE);
            $mime = finfo_file($fi, $file);
            finfo_close($fi);
        }
        if ($mime) wp_update_post(['ID'=>$id, 'post_mime_type'=>$mime]);

        wp_update_attachment_metadata($id, wp_generate_attachment_metadata($id, $file));
        $report[$id] = $mime ?: 'still unknown';
    }
    wp_die('<pre>'.esc_html(print_r($report, true)).'</pre>');
});