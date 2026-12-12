<?php

// =========================
// 🔁 Recursive Merge Function
// =========================
  function inf_recursive_merge($old, $new)
    {
        // ✅ If it's a list → replace completely
        if (array_is_list($old) && array_is_list($new)) {
            return $new;
        }

        foreach ($new as $key => $value) {

            if ($value === '__DELETE__') {
                unset($old[$key]);
                continue;
            }

            if (
                isset($old[$key]) &&
                is_array($old[$key]) &&
                is_array($value)
            ) {
                $old[$key] = inf_recursive_merge($old[$key], $value);
            } else {
                $old[$key] = $value;
            }
        }

        return $old;
    }


// =========================
// 🚀 Main Update Function
// =========================
function inf_update_symbol_flexible($request)
{
    global $wpdb;

    $params = $request->get_json_params();

    // ❗ Validate symbol_id
    if (empty($params['symbol_id'])) {
        return new WP_Error('missing_id', 'symbol_id is required', ['status' => 400]);
    }

    $symbol_id = sanitize_text_field($params['symbol_id']);

    // 🔎 Fast lookup (by meta)
    $query = new WP_Query([
        'post_type'      => 'inf_symbols', // change if needed
        'posts_per_page' => 1,
        'fields'         => 'ids', // 🔥 performance: return only IDs
        'meta_query'     => [
            [
                'key'   => 'inf-symbol-id',
                'value' => $symbol_id,
                'compare' => '='
            ]
        ]
    ]);

    $post_id = !empty($query->posts) ? $query->posts[0] : null;

    if (!$post_id) {
        return new WP_Error('not_found', 'Symbol not found', ['status' => 404]);
    }

    // =========================
    // ✏️ Update Post Data
    // =========================
    if (!empty($params['post_data']) && is_array($params['post_data'])) {

        $post_data = $params['post_data'];
        $post_data['ID'] = $post_id;

        // sanitize important fields
        if (isset($post_data['post_title'])) {
            $post_data['post_title'] = sanitize_text_field($post_data['post_title']);
        }

        if (isset($post_data['post_status'])) {
            $post_data['post_status'] = sanitize_text_field($post_data['post_status']);
        }

        $updated = wp_update_post($post_data, true);

        if (is_wp_error($updated)) {
            return $updated;
        }
    }

    // =========================
    // 💾 Update Post Meta (Deep Merge)
    // =========================
    if (!empty($params['post_meta']) && is_array($params['post_meta'])) {

        foreach ($params['post_meta'] as $key => $value) {

            $key = sanitize_key($key);

            // get existing meta
            $existing = get_post_meta($post_id, $key, true);

            // merge if both arrays
            if (is_array($existing) && is_array($value)) {
                $merged = inf_recursive_merge($existing, $value);
                update_post_meta($post_id, $key, $merged);
            } else {
                // replace if not array
                update_post_meta($post_id, $key, $value);
            }
        }
    }

    return [
        'success' => true,
        'post_id' => $post_id,
        'message' => 'Symbol updated successfully',
        'merged'=>$merged,
    ];
}


// =========================
// 🌐 Register REST Endpoint
// =========================
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/update-symbol', [
        'methods'  => 'POST',
        'callback' => 'inf_update_symbol_flexible',
        'permission_callback' => function () {
            // App Password authentication happens before this
            return is_user_logged_in() && current_user_can('edit_posts');
        },
    ]);
});
