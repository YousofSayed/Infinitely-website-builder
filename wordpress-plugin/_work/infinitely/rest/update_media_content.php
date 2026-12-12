<?php

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/update-content', [
        'methods'  => 'POST',
        'callback' => 'inf_update_media_content',
        'permission_callback' => function ($request) {
            return current_user_can('upload_files') && inf_query_permission($request);
        },
    ]);
});

function inf_update_media_content(WP_REST_Request $request)
{
    $files_content = $request->get_param('files_content');

    if (!is_array($files_content)) {
        return new WP_Error('invalid_param', 'files_content must be object', ['status' => 400]);
    }

    $results = [];

    foreach ($files_content as $media_id => $new_content) {
        $media_id = (int) $media_id;

        if (!get_post($media_id)) {
            $results[$media_id] = 'media_not_found';
            continue;
        }

        $file_path = get_attached_file($media_id);

        if (!$file_path || !file_exists($file_path)) {
            $results[$media_id] = 'file_not_found';
            continue;
        }

        // 🔥 overwrite file content
        $written = file_put_contents($file_path, $new_content);

        if ($written === false) {
            $results[$media_id] = 'write_failed';
            continue;
        }

        // OPTIONAL: regenerate metadata (images etc)
        $mime = mime_content_type($file_path);
        if (strpos($mime, 'image/') === 0) {
            require_once ABSPATH . 'wp-admin/includes/image.php';
            $meta = wp_generate_attachment_metadata($media_id, $file_path);
            wp_update_attachment_metadata($media_id, $meta);
        }

        $results[$media_id] = 'updated';
    }

    return [
        'success' => true,
        'results' => $results,
    ];
}