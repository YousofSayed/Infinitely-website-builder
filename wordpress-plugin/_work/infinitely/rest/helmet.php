<?php
// rest/helmet.php

add_action('rest_api_init', function () {

    // GET /infinitely-api/v1/helmet/get?post_id=123
    register_rest_route(MAIN_ENDPOINT_NAME, '/helmet/get', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_post_helmet',
        'permission_callback' => 'inf_option_permission',
        'args' => [
            'post_id' => [
                'required' => true,
                'type'     => 'integer',
                'minimum'  => 1,
            ],
        ],
    ]);

    // POST /infinitely-api/v1/helmet/update
    register_rest_route(MAIN_ENDPOINT_NAME, '/helmet/update', [
        'methods'             => 'POST',
        'callback'            => 'inf_update_post_helmet',
        'permission_callback' => 'inf_option_permission',
        'args' => [
            'post_id' => [
                'required' => true,
                'type'     => 'integer',
                'minimum'  => 1,
            ],
            'helmet' => [
                'required' => true,
            ],
            'preview_post_id' => [
                'required' => false,
                'type'     => 'integer',
                'default'  => null,
            ],
        ],
    ]);
});


/**
 * GET HELMET
 */
function inf_get_post_helmet(WP_REST_Request $request)
{
    $post_id = absint($request->get_param('post_id'));

    $post = get_post($post_id);

    if (!$post) {
        return new WP_Error(
            'post_not_found',
            'Post not found.',
            ['status' => 404]
        );
    }

    // Read from separate inf_helmet meta.
    $helmet = get_post_meta($post_id, 'inf_helmet', true);

    if (!is_array($helmet)) {
        $helmet = [];
    }

    // Logo override with featured image.
    $thumbnail_url = get_the_post_thumbnail_url($post_id, 'full');

    if ($thumbnail_url && empty($helmet['logo'])) {
        $helmet['logo'] = $thumbnail_url;
    }

    // Return the exact WordPress meta key name.
    $helmet['inf_meta_disable_theme_style'] = rest_sanitize_boolean(
        get_post_meta($post_id, 'inf_meta_disable_theme_style', true)
    );

    // Remove the old property if it exists in previously saved data.
    unset($helmet['disable_theme_style']);

    // Inject preview_post_id into the helmet object.
    if ($post->post_type === 'inf_template') {
        $helmet['preview_post_id'] = (int) get_post_meta(
            $post_id,
            'inf-template-post-preview-id',
            true
        ) ?: null;
    }

    return rest_ensure_response([
        'success' => true,
        'post_id' => $post_id,
        'helmet'  => $helmet,
    ]);
}


/**
 * UPDATE HELMET
 */
function inf_update_post_helmet(WP_REST_Request $request)
{
    $post_id = absint($request->get_param('post_id'));
    $helmet  = $request->get_param('helmet');

    if (is_string($helmet)) {
        $helmet = json_decode($helmet, true);
    }

    $post = get_post($post_id);

    if (!$post) {
        return new WP_Error(
            'post_not_found',
            'Post not found.',
            ['status' => 404]
        );
    }

    if (!is_array($helmet)) {
        return new WP_Error(
            'invalid_helmet',
            'helmet must be an object.',
            ['status' => 400]
        );
    }

    // Extract preview_post_id.
    $preview_post_id = $helmet['preview_post_id'] ?? null;
    unset($helmet['preview_post_id']);

    // Extract theme styles setting.
    // Support both the canonical meta key and the old property name.
    $disable_theme_style = null;

    if (array_key_exists('inf_meta_disable_theme_style', $helmet)) {
        $disable_theme_style = rest_sanitize_boolean(
            $helmet['inf_meta_disable_theme_style']
        );
    } elseif (array_key_exists('disable_theme_style', $helmet)) {
        $disable_theme_style = rest_sanitize_boolean(
            $helmet['disable_theme_style']
        );
    }

    // These properties are stored separately, not inside inf_helmet.
    unset(
        $helmet['disable_theme_style'],
        $helmet['inf_meta_disable_theme_style']
    );

    // Handle Logo Upload.
    $logo_url = $helmet['logo'] ?? null;
    $files = $request->get_file_params();

    if (!empty($files['logo'])) {
        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $uploaded_file = $files['logo'];

        if ($uploaded_file['error'] !== UPLOAD_ERR_OK) {
            return new WP_Error(
                'upload_failed',
                'Logo upload failed.',
                ['status' => 400]
            );
        }

        $upload = wp_handle_upload($uploaded_file, [
            'test_form' => false,
        ]);

        if (isset($upload['error'])) {
            return new WP_Error(
                'upload_failed',
                $upload['error'],
                ['status' => 400]
            );
        }

        $attachment = [
            'guid'           => $upload['url'],
            'post_mime_type' => mime_content_type($upload['file']),
            'post_title'     => pathinfo(
                $uploaded_file['name'],
                PATHINFO_FILENAME
            ),
            'post_content'   => '',
            'post_status'    => 'inherit',
        ];

        $attachment_id = wp_insert_attachment(
            $attachment,
            $upload['file'],
            $post_id
        );

        if (is_wp_error($attachment_id)) {
            return new WP_Error(
                'attachment_failed',
                $attachment_id->get_error_message(),
                ['status' => 500]
            );
        }

        $attach_data = wp_generate_attachment_metadata(
            $attachment_id,
            $upload['file']
        );

        wp_update_attachment_metadata($attachment_id, $attach_data);

        set_post_thumbnail($post_id, $attachment_id);

        $logo_url = $upload['url'];

    } elseif (array_key_exists('logo', $helmet)) {

        if (is_string($helmet['logo']) && $helmet['logo'] !== '') {
            $logo_url = sanitize_text_field($helmet['logo']);

        } elseif ($helmet['logo'] === null || $helmet['logo'] === '') {
            delete_post_thumbnail($post_id);
            $logo_url = null;
        }
    }

    // Sanitize helmet data.
    $helmet_data = [
        'title'           => sanitize_text_field($helmet['title'] ?? ''),
        'description'     => sanitize_textarea_field($helmet['description'] ?? ''),
        'author'          => sanitize_text_field($helmet['author'] ?? ''),
        'keywords'        => sanitize_text_field($helmet['keywords'] ?? ''),
        'robots'          => sanitize_text_field($helmet['robots'] ?? ''),
        'template'        => sanitize_text_field($helmet['template'] ?? ''),
        'customMetaTags'  => $helmet['customMetaTags'] ?? '',
        'logo'            => $logo_url,
        'is_maintainance' => isset($helmet['is_maintainance'])
            ? rest_sanitize_boolean($helmet['is_maintainance'])
            : false,
    ];

    // Update WordPress core post fields.
    $post_update = [
        'ID' => $post_id,
    ];

    $should_update = false;

    /*
     * Do not overwrite an existing post title or excerpt with an empty string.
     * This prevents WordPress's empty_content error when the post content
     * is also empty.
     */

    if (
        array_key_exists('title', $helmet) &&
        trim((string) $helmet['title']) !== ''
    ) {
        $post_update['post_title'] = $helmet_data['title'];
        $should_update = true;
    }

    if (
        array_key_exists('description', $helmet) &&
        trim((string) $helmet['description']) !== ''
    ) {
        $post_update['post_excerpt'] = $helmet_data['description'];
        $should_update = true;
    }

    // Update author only when a valid non-empty user ID is supplied.
    if (
        isset($helmet['author']) &&
        $helmet['author'] !== '' &&
        is_numeric($helmet['author'])
    ) {
        $author_id = absint($helmet['author']);

        if ($author_id > 0 && get_user_by('id', $author_id)) {
            $post_update['post_author'] = $author_id;
            $should_update = true;
        }
    }

    if ($should_update) {
        $result = wp_update_post(wp_slash($post_update), true);

        if (is_wp_error($result)) {
            return new WP_Error(
                $result->get_error_code(),
                $result->get_error_message(),
                ['status' => 400]
            );
        }
    }

    // Update inf_template_type meta.
    if (array_key_exists('template', $helmet)) {
        $template_val = $helmet_data['template'];

        if (is_array($template_val)) {
            $template_val = reset($template_val) ?: '';
        }

        update_post_meta(
            $post_id,
            'inf_template_type',
            (string) $template_val
        );
    }

    // Save theme styles setting separately.
    // Strict comparison ensures false is saved correctly.
    if ($disable_theme_style !== null) {
        update_post_meta(
            $post_id,
            'inf_meta_disable_theme_style',
            $disable_theme_style
        );
    }

    // Save to separate inf_helmet meta.
    update_post_meta(
        $post_id,
        'inf_helmet',
        $helmet_data
    );

    // Save preview_post_id for inf_template posts.
    if ($post->post_type === 'inf_template' && $preview_post_id !== null) {
        $preview_post_id = absint($preview_post_id);

        if ($preview_post_id > 0 && get_post($preview_post_id)) {
            update_post_meta(
                $post_id,
                'inf-template-post-preview-id',
                $preview_post_id
            );
        } else {
            delete_post_meta(
                $post_id,
                'inf-template-post-preview-id'
            );
        }
    }

    // Clear cache.
    wp_cache_delete($post_id, 'post_meta');

    // Return the exact meta key name and its stored boolean value.
    $helmet_data['inf_meta_disable_theme_style'] = rest_sanitize_boolean(
        get_post_meta($post_id, 'inf_meta_disable_theme_style', true)
    );

    // Return preview_post_id.
    if ($post->post_type === 'inf_template') {
        $helmet_data['preview_post_id'] = (int) get_post_meta(
            $post_id,
            'inf-template-post-preview-id',
            true
        ) ?: null;
    }

    return rest_ensure_response([
        'success' => true,
        'post_id' => $post_id,
        'helmet'  => $helmet_data,
    ]);
}
