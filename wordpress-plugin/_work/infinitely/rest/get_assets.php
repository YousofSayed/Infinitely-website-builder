<?php
//=====================media_as_blob_endpoint
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/asset', [
        'methods'             => 'GET',
        'permission_callback' => 'inf_query_permission',
        'callback'            => function ($req) {
            $slug = sanitize_text_field($req->get_param('slug'));

            if (!$slug) {
                return new WP_Error('missing_slug', 'Missing slug', ['status' => 400]);
            }

            global $wpdb;
            $attachment = null;

            // 🔥 Generate search variants
            // "wp_dummy_content_generator_602-jpg" → also search "wp_dummy_content_generator_602.jpg"
            $search_variants = [$slug];

            // Convert trailing "-ext" to ".ext" (e.g., "-jpg" → ".jpg")
            if (preg_match('/^(.+)-([a-zA-Z0-9]+)$/', $slug, $m)) {
                $with_dot = $m[1] . '.' . $m[2];
                if ($with_dot !== $slug) {
                    $search_variants[] = $with_dot;
                }
            }

            // Also try without any extension suffix at all
            $base_name = preg_replace('/[-.][a-zA-Z0-9]+$/', '', $slug);
            if ($base_name !== $slug) {
                $search_variants[] = $base_name;
            }

            foreach ($search_variants as $variant) {
                // STRATEGY 1: Exact post_name
                if (!$attachment || $attachment->post_type !== 'attachment') {
                    $attachment = get_page_by_path($variant, OBJECT, 'attachment');
                }

                // STRATEGY 2: _wp_attached_file meta
                if (!$attachment || $attachment->post_type !== 'attachment') {
                    $id = $wpdb->get_var($wpdb->prepare(
                        "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_wp_attached_file' AND meta_value LIKE %s LIMIT 1",
                        '%' . $wpdb->esc_like($variant) . '%'
                    ));
                    if ($id) $attachment = get_post($id);
                }

                // STRATEGY 3: guid
                if (!$attachment || $attachment->post_type !== 'attachment') {
                    $id = $wpdb->get_var($wpdb->prepare(
                        "SELECT ID FROM {$wpdb->posts} WHERE post_type = 'attachment' AND guid LIKE %s LIMIT 1",
                        '%' . $wpdb->esc_like($variant) . '%'
                    ));
                    if ($id) $attachment = get_post($id);
                }

                // STRATEGY 4: post_title
                if (!$attachment || $attachment->post_type !== 'attachment') {
                    $id = $wpdb->get_var($wpdb->prepare(
                        "SELECT ID FROM {$wpdb->posts} WHERE post_type = 'attachment' AND post_title LIKE %s LIMIT 1",
                        '%' . $wpdb->esc_like($variant) . '%'
                    ));
                    if ($id) $attachment = get_post($id);
                }

                // Found it — stop searching
                if ($attachment && $attachment->post_type === 'attachment') {
                    break;
                }
            }

            if (!$attachment || $attachment->post_type !== 'attachment') {
                return rest_ensure_response([
                    'success' => false,
                    'error'   => 'Media not found for slug: ' . $slug,
                    'tried'   => $search_variants,
                ]);
            }

            $file_path = get_attached_file($attachment->ID);

            if (!$file_path || !file_exists($file_path)) {
                return new WP_Error('file_missing', 'File not found on server: ' . basename($file_path), ['status' => 404]);
            }

            $mime     = get_post_mime_type($attachment->ID);
            $size     = filesize($file_path);
            $contents = file_get_contents($file_path);

            if ($contents === false) {
                return new WP_Error('read_failed', 'Could not read file', ['status' => 500]);
            }

            // Return base64 inside proper JSON (avoids binary corruption through REST API)
            return rest_ensure_response([
                'success'  => true,
                'mime'     => $mime ?: 'application/octet-stream',
                'filename' => basename($file_path),
                'data'     => base64_encode($contents),
            ]);
        },
    ]);
});