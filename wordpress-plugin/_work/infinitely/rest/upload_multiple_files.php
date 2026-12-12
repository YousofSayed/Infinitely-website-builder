<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/upload', [
        'methods'             => 'POST',
        'callback'            => 'inf_upload_multiple_files',
        'permission_callback' => 'inf_query_permission',
    ]);
});

function inf_upload_multiple_files(WP_REST_Request $request)
{
    // 🔥 Capture any stray PHP warnings (like max_file_uploads)
    // so they don't corrupt the JSON response
    ob_start();

    if (empty($_FILES['files'])) {
        ob_end_clean();
        return new WP_REST_Response(['error' => 'No files'], 400);
    }

    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';

    $controller = new WP_REST_Attachments_Controller('attachment');
    $results = [];

    // 🔥 Detect how many files the frontend INTENDED to upload
    // vs how many PHP actually received (truncation detection)
    $received_count = count($_FILES['files']['name'] ?? []);

    // We can't know the exact intended count from PHP alone,
    // but we can check if PHP flagged a truncation error
    $php_max = (int) ini_get('max_file_uploads');
    $truncated = ($php_max > 0 && $received_count >= $php_max);

    foreach ($_FILES['files']['name'] as $slug => $name) {

        $filename = wp_basename($_FILES['files']['name'][$slug]);

        $existing = get_posts([
            'post_type'      => 'attachment',
            'posts_per_page' => 1,
            'post_status'    => 'inherit',
            'meta_query'     => [
                [
                    'key'     => '_wp_attached_file',
                    'value'   => $filename,
                    'compare' => 'LIKE',
                ]
            ],
        ]);

        if (!empty($existing)) {
            $attachment = $existing[0];
            $updated = false;

            $existing_path = get_attached_file($attachment->ID);

            if ($existing_path && file_exists($existing_path)) {

                $old_content = file_get_contents($existing_path);
                $new_content = file_get_contents($_FILES['files']['tmp_name'][$slug]);

                if ($old_content !== $new_content) {

                    file_put_contents($existing_path, $new_content);

                    $attach_data = wp_generate_attachment_metadata(
                        $attachment->ID,
                        $existing_path
                    );
                    wp_update_attachment_metadata($attachment->ID, $attach_data);

                    $updated = true;
                }
            }

            $response = $controller->prepare_item_for_response(
                $attachment,
                $request
            );

            $data = $controller->prepare_response_for_collection($response);
            $data['is_exist']  = true;
            $data['is_updated'] = $updated;

            $results[$slug] = $data;
            continue;
        }

        // ⬆️ 2️⃣ Normal upload path
        if ($_FILES['files']['error'][$slug] !== UPLOAD_ERR_OK) {
            $results[$slug] = ['error' => 'Upload failed'];
            continue;
        }

        $file = [
            'name'     => $_FILES['files']['name'][$slug],
            'type'     => $_FILES['files']['type'][$slug],
            'tmp_name' => $_FILES['files']['tmp_name'][$slug],
            'error'    => $_FILES['files']['error'][$slug],
            'size'     => $_FILES['files']['size'][$slug],
        ];

        $attachment_id = media_handle_sideload($file, 0);

        if (is_wp_error($attachment_id)) {
            $results[$slug] = ['error' => $attachment_id->get_error_message()];
            continue;
        }

        $attachment = get_post($attachment_id);

        // 🔥 FORCE the slug
        wp_update_post([
            'ID'        => $attachment_id,
            'post_name' => sanitize_title($slug),
        ]);

        $response = $controller->prepare_item_for_response(
            $attachment,
            $request
        );

        $data = $controller->prepare_response_for_collection($response);
        $data['is_exist'] = false;

        $results[$slug] = $data;
    }

    // 🔥 Discard any PHP warnings that were printed before JSON
    ob_end_clean();

    $response_data = [
        'success'  => true,
        'files'    => $results,
        'received' => $received_count,
    ];

    // 🔥 If PHP truncated uploads, warn the frontend clearly
    if ($truncated) {
        $response_data['warning'] = 'upload_limit_reached';
        $response_data['message'] = sprintf(
            'PHP max_file_uploads limit (%d) reached. Some files may not have been uploaded. Increase max_file_uploads in php.ini or upload in smaller batches.',
            $php_max
        );
        $response_data['php_max_file_uploads'] = $php_max;
    }

    return new WP_REST_Response($response_data, 200);
}