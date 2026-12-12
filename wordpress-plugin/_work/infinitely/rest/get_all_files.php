<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/get-all-files', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_media_as_files',
        'permission_callback' => 'inf_query_permission',
    ]);
});

function inf_get_all_media_as_files(WP_REST_Request $request)
{
    $query = new WP_Query([
        'post_type'      => 'attachment',
        'post_status'    => 'inherit',
        'posts_per_page' => -1,
    ]);

    $boundary = 'InfBoundary' . md5(uniqid());

    // clean buffers so binary isn't corrupted
    while (ob_get_level()) ob_end_clean();

    // CORS (same rules as every REST reply)
    if (function_exists('inf_cors_set_headers')) {
        inf_cors_set_headers();
    }

    header('Content-Type: multipart/form-data; boundary=' . $boundary);

    $meta = [];

    foreach ($query->posts as $post) {
        $file_path = get_attached_file($post->ID);
        if (!$file_path || !file_exists($file_path)) continue;

        $filename = basename($file_path);
        $mime     = get_post_mime_type($post->ID) ?: 'application/octet-stream';

        $meta[] = [
            'id'   => $post->ID,
            'name' => $filename,
            'desc' => $post->post_content,   // Description field
            'mime' => $mime,
        ];

        // ── file part (browser will turn this into a real File) ──
        echo "--{$boundary}\r\n";
        echo 'Content-Disposition: form-data; name="files"; filename="' . $filename . "\"\r\n";
        echo 'Content-Type: ' . $mime . "\r\n\r\n";
        readfile($file_path);               // streams bytes, no memory blowup
        echo "\r\n";
    }

    // ── metadata part ──
    echo "--{$boundary}\r\n";
    echo 'Content-Disposition: form-data; name="meta"' . "\r\n";
    echo 'Content-Type: application/json' . "\r\n\r\n";
    echo wp_json_encode($meta);
    echo "\r\n";

    echo "--{$boundary}--\r\n";
    exit;
}