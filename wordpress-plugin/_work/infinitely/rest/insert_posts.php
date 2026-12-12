<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/insert-posts', [
        'methods'             => 'POST',
        'callback'            => 'inf_rest_insert_posts',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'posts' => [
                'required' => true,
                'type'     => 'string',
            ],
        ],
    ]);
});

function inf_rest_insert_posts(WP_REST_Request $request)
{
    $posts = json_decode($request->get_param('posts'), true);

    if (!is_array($posts) || empty($posts)) {
        return new WP_Error('missing_posts', 'Posts array is required', ['status' => 400]);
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

    $results = [];

    foreach ($posts as $index => $item) {
        $post_data = $item['post'] ?? [];
        $meta_data = $item['meta'] ?? [];

        $filtered_post = array_intersect_key($post_data, array_flip($allowed_fields));

        $post_type = $filtered_post['post_type'] ?? 'post';
        $action = 'created';

        // 🔥 1. FORCE inf-symbol-id to string in meta_data before checking
        $symbol_id = null;
        if (isset($meta_data['inf-symbol-id'])) {
            $val = $meta_data['inf-symbol-id'];
            if (is_array($val)) $val = reset($val) ?: '';
            $symbol_id = (string) $val;
            $meta_data['inf-symbol-id'] = $symbol_id; // update for saving later
        }

        // 🔥 2. DEDUPLICATION LOGIC
        $existing_post_id = null;

        if ($post_type === 'inf_symbols' && $symbol_id) {
            // ✅ Match by inf-symbol-id for symbols (prevents conflicts across environments)
            $found = get_posts([
                'post_type'      => 'inf_symbols',
                'post_status'    => 'any',
                'posts_per_page' => 1,
                'fields'         => 'ids',
                'meta_query'     => [[
                    'key'     => 'inf-symbol-id',
                    'value'   => $symbol_id,
                    'compare' => '=',
                ]],
            ]);
            if (!empty($found)) {
                $existing_post_id = $found[0];
            }
        } elseif (!empty($filtered_post['ID'])) {
            // Fallback to ID matching for other post types (pages, templates, etc.)
            $existing_post_id = (int) $filtered_post['ID'];
        }

        // 🔥 3. UPDATE OR INSERT
        if ($existing_post_id) {
            $filtered_post['ID'] = $existing_post_id;
            $post_id = wp_update_post(wp_slash($filtered_post), true);

            if (is_wp_error($post_id) || $post_id === 0) {
                unset($filtered_post['ID']);
                $post_id = wp_insert_post(wp_slash($filtered_post), true);
                $action  = 'created';
            } else {
                $action = 'updated';
            }
        } else {
            unset($filtered_post['ID']); // ensure clean insert
            $post_id = wp_insert_post(wp_slash($filtered_post), true);
            $action  = 'created';
        }

        if (is_wp_error($post_id)) {
            $results[] = [
                'success' => false,
                'index'   => $index,
                'action'  => 'failed',
                'error'   => $post_id->get_error_message(),
            ];
            continue;
        }

        // 🔥 4. SAVE META (Force strict types for specific keys)
        foreach ($meta_data as $key => $value) {
            $sanitized_key = sanitize_key($key);

            // Force inf-symbol-id and inf_template_type to strict strings
            if (in_array($sanitized_key, ['inf-symbol-id', 'inf_template_type'], true)) {
                if (is_array($value)) $value = reset($value) ?: '';
                $value = (string) $value;
            }

            // Force _wp_page_template to string
            if ($sanitized_key === '_wp_page_template') {
                if (is_array($value)) $value = is_string($value[0] ?? null) ? $value[0] : 'default';
                $value = (string) $value;
            }

            // 🔥 FIX: Force inf_meta to be an associative array, never a numeric array
            if ($sanitized_key === 'inf_meta') {
                if (is_string($value)) {
                    $value = json_decode($value, true) ?: maybe_unserialize($value);
                }
                if (is_array($value) && isset($value[0]) && is_array($value[0]) && !isset($value['saved'])) {
                    $value = $value[0]; // Unwrap!
                }
                if (!is_array($value)) $value = [];
                $value['saved'] = $value['saved'] ?? [];
                $value['before_save'] = $value['before_save'] ?? [];
            }

            update_post_meta($post_id, $sanitized_key, $value);
        }

        $new_or_updated_post = get_post($post_id);

        $results[] = [
            'success'   => true,
            'index'     => $index,
            'action'    => $action,
            'ID'        => (string) $post_id, // ✅ Return as string
            'post_id'   => (string) $post_id, // ✅ Return as string
            'post_name' => $new_or_updated_post->post_name,
            'name'      => $new_or_updated_post->post_name,
            'slug'      => $new_or_updated_post->post_name,
            'title'     => $new_or_updated_post->post_title,
            'type'      => $new_or_updated_post->post_type,
        ];
    }

    return rest_ensure_response([
        'success' => true,
        'total'   => count($results),
        'results' => $results,
    ]);
}
