<?php
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/insert-post', [
        'methods'  => 'POST',
        'callback' => 'inf_rest_insert_post',
        'permission_callback' => function () {
            // App Password authentication happens before this
            return is_user_logged_in() && current_user_can('edit_posts');
        },
        'args' => [
            'post' => [
                'required' => true,
                'type'     => 'string',
            ],
            'meta' => [
                'required' => false,
                'type'     => 'string',
            ],
        ],
    ]);
});

// function inf_rest_insert_post(WP_REST_Request $request)
// {
//     $post_data = (array) $request->get_param('post');
//     $meta_data = (array) $request->get_param('meta');

//     if (empty($post_data)) {
//         return new WP_Error(
//             'missing_post_data',
//             'Post object is required',
//             ['status' => 400]
//         );
//     }

//     // Allowed post fields (important for security)
//     $allowed_fields = [
//         'ID',
//         'post_title',
//         'post_content',
//         'post_excerpt',
//         'post_status',
//         'post_type',
//         'post_name',
//         'post_author',
//         'post_parent',
//         'menu_order',
//     ];

//     $filtered_post = array_intersect_key(
//         $post_data,
//         array_flip($allowed_fields)
//     );

//     // Insert or update post
//     if (!empty($filtered_post['ID'])) {
//         $post_id = wp_update_post($filtered_post, true);
//     } else {
//         $post_id = wp_insert_post($filtered_post, true);
//     }

//     // $post_id = wp_update_post($post_data, true);

//     if (is_wp_error($post_id)) {
//         return $post_id;
//     }

//     // Save post meta
//     if (!empty($meta_data)) {
//         foreach ($meta_data as $meta_key => $meta_value) {
//             update_post_meta($post_id, sanitize_key($meta_key), $meta_value);
//         }
//     }

//     return rest_ensure_response([
//         'success' => true,
//         'post_id' => $post_id,
//         'post'=>get_post($post_id)
//     ]);
// }

function inf_rest_insert_post(WP_REST_Request $request)
{
    $post_data = json_decode($request->get_param('post'), true);
    $meta_data = json_decode($request->get_param('meta'), true);

    if (empty($post_data)) {
        return new WP_Error(
            'missing_post_data',
            'Post object is required',
            ['status' => 400]
        );
    }

    $allowed_fields = [
        'ID',
        'post_title',
        'post_content',
        'post_excerpt',
        'post_status',
        'post_type',
        'post_name',
        'post_author',
        'post_parent',
        'menu_order',
    ];

    $filtered_post = array_intersect_key(
        $post_data,
        array_flip($allowed_fields)
    );

    // Insert or update post
    if (!empty($filtered_post['ID'])) {
        $post_id = wp_update_post($filtered_post, true);
    } else {
        $post_id = wp_insert_post($filtered_post, true);
    }

    if (is_wp_error($post_id)) {
        return $post_id;
    }

    // Save meta
    if (!empty($meta_data)) {
        foreach ($meta_data as $meta_key => $meta_value) {
            update_post_meta($post_id, sanitize_key($meta_key), $meta_value);
        }
    }

    /*
     * ✅ HANDLE FILE UPLOAD
     */
    $files = $request->get_file_params();

    $debug = [
        'received_files' => $files,
    ];

    if (!empty($files['featured_image'])) {

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $uploaded_file = $files['featured_image'];

        $upload = wp_handle_upload($uploaded_file, ['test_form' => false]);

        $debug['upload'] = $upload;

        if (!isset($upload['error'])) {

            $attachment = [
                'guid'           => $upload['url'],
                'post_mime_type' => mime_content_type($upload['file']),
                'post_title'     => pathinfo($uploaded_file['name'], PATHINFO_FILENAME),
                'post_content'   => '',
                'post_status'    => 'inherit',
            ];

            $attachment_id = wp_insert_attachment(
                $attachment,
                $upload['file'],
                $post_id
            );

            if (is_wp_error($attachment_id)) {
                return rest_ensure_response([
                    'attachment_error' => $attachment_id->get_error_message(),
                ]);
            }

            $attach_data = wp_generate_attachment_metadata(
                $attachment_id,
                $upload['file']
            );

            wp_update_attachment_metadata($attachment_id, $attach_data);

            $set = set_post_thumbnail($post_id, $attachment_id);

            $debug['attachment_id'] = $attachment_id;
            $debug['attach_data'] = $attach_data;
            $debug['is_image'] = wp_attachment_is_image($attachment_id);
            $debug['mime'] = get_post_mime_type($attachment_id);
            $debug['mime_content_type'] = mime_content_type($upload['file']);
            $debug['gd_loaded'] = extension_loaded('gd');
            $debug['imagick_loaded'] = extension_loaded('imagick');
            $debug['set_post_thumbnail'] = $set;
            $debug['thumbnail_id'] = get_post_thumbnail_id($post_id);
            $debug['thumbnail_url'] = get_the_post_thumbnail_url($post_id, 'full');
        }
    }

   return rest_ensure_response([
    'success' => true,
    'post_id' => $post_id,
    'debug' => $debug,
    'post_type' => get_post_type($post_id),
    'supports_thumbnail' => post_type_supports(get_post_type($post_id), 'thumbnail'),
]);
}
