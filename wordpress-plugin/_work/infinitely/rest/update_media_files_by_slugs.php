<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/update-media-by-slugs', [
        'methods'  => 'POST',
        'callback' => 'inf_update_media_text_by_slug',
        'permission_callback' => function ($request) {
            return current_user_can('upload_files') && inf_query_permission($request);
        },
    ]);
});


function inf_update_media_text_by_slug(WP_REST_Request $request)
{
    $files = $request->get_param('files');

    if (!is_array($files)) {
        return new WP_REST_Response([
            'error' => 'Invalid payload'
        ], 400);
    }

    $allowed_ext = ['js', 'css', 'json', 'txt', 'html', 'svg'];

    $results = [];

    foreach ($files as $slug => $content) {

        // Find attachment
        $attachment = get_page_by_path($slug, OBJECT, 'attachment');

        if (!$attachment) {
            $results[$slug] = 'Attachment not found';
            continue;
        }

        $file_path = get_attached_file($attachment->ID);

        if (!$file_path || !file_exists($file_path)) {
            $results[$slug] = 'File not found on disk';
            continue;
        }

        $ext = strtolower(pathinfo($file_path, PATHINFO_EXTENSION));

        if (!in_array($ext, $allowed_ext, true)) {
            $results[$slug] = "Extension .$ext not allowed";
            continue;
        }

        // Normalize line endings (important for CSS/JS)
        $content = str_replace(["\r\n", "\r"], "\n", $content);

        // Write file (LOCK_EX avoids race conditions)
        $written = file_put_contents($file_path, $content, LOCK_EX);

        if ($written === false) {
            $results[$slug] = 'Write failed';
            continue;
        }

        $results[$slug] = 'Updated';
    }

    return new WP_REST_Response([
        'success' => true,
        'results' => $results
    ]);
}
