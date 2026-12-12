<?php

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/editor/read', [
        'methods'  => 'POST',
        'callback' => 'inf_read_editor_files',
        'permission_callback' => function () {
            return current_user_can('manage_options') && inf_query_permission(null);
        },
    ]);
});

function inf_read_editor_files(WP_REST_Request $request)
{

    $files = $request->get_param('files');

    if (!is_array($files) || empty($files)) {
        return new WP_Error(
            'invalid_data',
            'Files object is required',
            ['status' => 400]
        );
    }

    $editor_dir      = plugin_dir_path(__FILE__) . 'editor/';
    $real_editor_dir = realpath($editor_dir);

    require_once ABSPATH . 'wp-admin/includes/file.php';
    WP_Filesystem();
    global $wp_filesystem;

    $results   = [];
    $hasError  = false;

    foreach ($files as $relative_path => $_) {

        $relative_path = trim($relative_path);

        // ✅ Remove leading "editor/" if present
        if (str_starts_with($relative_path, 'editor/')) {
            $relative_path = substr($relative_path, 7);
        }

        // ❌ Path traversal / invalid path
        if (!$relative_path || str_contains($relative_path, '..') || str_starts_with($relative_path, '/')) {
            $results[$relative_path] = [
                'success' => false,
                'error'   => 'Invalid path',
            ];
            $hasError = true;
            continue;
        }

        $target_file = $editor_dir . $relative_path;
        $target_dir  = dirname($target_file);

        $real_target_dir = realpath($target_dir) ?: $target_dir;

        // ❌ Ensure target stays in editor folder
        if (strpos($real_target_dir, $real_editor_dir) !== 0) {
            $results[$relative_path] = [
                'success' => false,
                'error'   => 'Forbidden path',
            ];
            $hasError = true;
            continue;
        }

        if (!$wp_filesystem->exists($target_file)) {
            $results[$relative_path] = [
                'success' => false,
                'error'   => 'File not found',
            ];
            $hasError = true;
            continue;
        }

        $content = $wp_filesystem->get_contents($target_file);

        if ($content === false) {
            $results[$relative_path] = [
                'success' => false,
                'error'   => 'Read failed',
            ];
            $hasError = true;
            continue;
        }

        $results[$relative_path] = [
            'success' => true,
            'content' => $content,
            'bytes'   => strlen($content),
        ];
    }

    return [
        // ✅ top-level success false if any file failed
        'success' => !$hasError,
        'files'   => $results,
    ];
}
