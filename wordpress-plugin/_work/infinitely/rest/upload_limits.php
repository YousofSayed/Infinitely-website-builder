<?php
/**
 * Infinitely Studio — Upload Limit Prepare / Restore
 *
 * Flow:
 *   1. POST /upload/prepare  { total_bytes: X, files_count: N }
 *      → server raises limits in .htaccess
 *   2. POST /media/upload    → now accepts huge files
 *   3. POST /upload/restore  → server restores original .htaccess
 */

add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/upload/prepare', [
        'methods'             => 'POST',
        'callback'            => 'inf_upload_prepare_limits',
        'permission_callback' => 'inf_option_permission',
        'args' => [
            // Total size of all files the client is about to upload (bytes)
            'total_bytes' => [
                'required' => false,
                'type'     => 'integer',
                'default'  => 0,
            ],
            // How many files the client is about to upload
            'files_count' => [
                'required' => false,
                'type'     => 'integer',
                'default'  => 50,
            ],
        ],
    ]);

    register_rest_route(MAIN_ENDPOINT_NAME, '/upload/restore', [
        'methods'             => 'POST',
        'callback'            => 'inf_upload_restore_limits',
        'permission_callback' => 'inf_option_permission',
    ]);
});

/**
 * POST /upload/prepare
 * Calculates needed limits from payload, writes them to .htaccess.
 */
function inf_upload_prepare_limits(WP_REST_Request $request)
{
    $total_bytes = (int) $request->get_param('total_bytes');
    $files_count = max(1, (int) $request->get_param('files_count'));

    // Convert bytes → MB, add 20% safety margin, floor at 64 MB
    $needed_mb = max(64, (int) ceil(($total_bytes / 1024 / 1024) * 1.2));

    // post_max_size must be >= upload_max_filesize
    $post_mb = $needed_mb + 32;

    // max_file_uploads at least files_count + 20 buffer
    $max_files = max(50, $files_count + 20);

    $result = inf_htaccess_apply_limits($needed_mb, $post_mb, $max_files);

    return rest_ensure_response([
        'success' => true,
        'message' => 'Upload limits raised. Call /upload/restore after uploading.',
        'applied' => $result,
    ]);
}

/**
 * POST /upload/restore
 * Restores the original .htaccess from the backup.
 */
function inf_upload_restore_limits()
{
    $ok = inf_htaccess_restore();

    if (!$ok) {
        return new WP_Error(
            'restore_failed',
            'No backup found or write failed. .htaccess was not modified.',
            ['status' => 404]
        );
    }

    return rest_ensure_response([
        'success' => true,
        'message' => 'Original .htaccess restored.',
    ]);
}