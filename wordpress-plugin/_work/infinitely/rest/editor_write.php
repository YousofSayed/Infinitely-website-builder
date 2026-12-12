<?php
//================Write_content_endpoint====================
add_action('rest_api_init', function () {
    register_rest_route('infinitley-api/v1', '/editor/write', [
        'methods' => 'POST',
        'callback' => 'inf_write_editor_file',
        'permission_callback' => function () {
            return current_user_can('manage_options') && inf_query_permission(null);
        },
    ]);
});

function inf_write_editor_file(WP_REST_Request $request)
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
    $real_editor_dir = wp_normalize_path($editor_dir);

    // Ensure editor folder exists
    if (!file_exists($editor_dir)) {
        mkdir($editor_dir, 0755, true);
    }

    require_once ABSPATH . 'wp-admin/includes/file.php';
    WP_Filesystem();
    global $wp_filesystem;

    $results  = [];
    $hasError = false;

    foreach ($files as $relative_path => $content) {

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

        // Full path inside editor
        $target_file = $editor_dir . $relative_path;
        $target_file_normalized = wp_normalize_path($target_file);

        // ❌ Ensure still inside editor folder
        if (strpos($target_file_normalized, $real_editor_dir) !== 0) {
            $results[$relative_path] = [
                'success' => false,
                'error'   => 'Forbidden path',
            ];
            $hasError = true;
            continue;
        }

        $target_dir = dirname($target_file);

        // ✅ Create all missing directories recursively
        if (!$wp_filesystem->is_dir($target_dir)) {
            $wp_filesystem->mkdir($target_dir, FS_CHMOD_DIR, true);
        }

        // Write file
        $written = $wp_filesystem->put_contents(
            $target_file,
            (string) $content,
            FS_CHMOD_FILE
        );

        if (!$written) {
            $results[$relative_path] = [
                'success' => false,
                'error'   => 'Write failed',
            ];
            $hasError = true;
            continue;
        }

        $results[$relative_path] = [
            'success' => true,
            'bytes'   => strlen((string) $content),
        ];
    }

    return [
        'success' => !$hasError,
        'files'   => $results,
    ];
}
