<?php
// =========================
// 🚀 Batch Update Symbols (Same Logic)
// =========================

function inf_update_symbols_flexible($request)
{
    global $wpdb;

    $params = $request->get_json_params();

    if (empty($params['symbols']) || !is_array($params['symbols'])) {
        return new WP_Error('invalid_input', 'symbols array is required', ['status' => 400]);
    }

    $symbols = $params['symbols'];
    $results = [];

    // =========================
    // 🧠 Collect all symbol_ids
    // =========================
    $symbol_ids = [];

    foreach ($symbols as $symbol) {
        if (!empty($symbol['symbol_id'])) {
            $symbol_ids[] = sanitize_text_field($symbol['symbol_id']);
        }
    }

    if (empty($symbol_ids)) {
        return new WP_Error('invalid_input', 'No valid symbol_ids provided', ['status' => 400]);
    }

    // =========================
    // ⚡ Single Query (Fetch all)
    // =========================
    $query = new WP_Query([
        'post_type'      => 'inf_symbols',
        'posts_per_page' => -1,
        'fields'         => 'ids',
        'meta_query'     => [
            [
                'key'     => 'inf-symbol-id',
                'value'   => $symbol_ids,
                'compare' => 'IN'
            ]
        ]
    ]);

    $post_ids = $query->posts;

    // =========================
    // 🗺️ Build Map: symbol_id → post_id
    // =========================
    $map = [];

    foreach ($post_ids as $post_id) {
        $sid = get_post_meta($post_id, 'inf-symbol-id', true);
        if ($sid) {
            $map[$sid] = $post_id;
        }
    }

    // =========================
    // 🔁 Process Loop (FAST)
    // =========================
    foreach ($symbols as $index => $symbol) {

        $merged = null;

        if (empty($symbol['symbol_id'])) {
            $results[] = [
                'index' => $index,
                'success' => false,
                'error' => 'symbol_id is required'
            ];
            continue;
        }

        $symbol_id = sanitize_text_field($symbol['symbol_id']);

        // ⚡ O(1) lookup
        $post_id = $map[$symbol_id] ?? null;

        if (!$post_id) {
            $results[] = [
                'index' => $index,
                'success' => false,
                'error' => 'Symbol not found'
            ];
            continue;
        }

        // =========================
        // ✏️ Update Post Data
        // =========================
        if (!empty($symbol['post_data']) && is_array($symbol['post_data'])) {

            $post_data = $symbol['post_data'];
            $post_data['ID'] = $post_id;

            if (isset($post_data['post_title'])) {
                $post_data['post_title'] = sanitize_text_field($post_data['post_title']);
            }

            if (isset($post_data['post_status'])) {
                $post_data['post_status'] = sanitize_text_field($post_data['post_status']);
            }

            $updated = wp_update_post($post_data, true);

            if (is_wp_error($updated)) {
                $results[] = [
                    'index' => $index,
                    'success' => false,
                    'error' => $updated->get_error_message()
                ];
                continue;
            }
        }

        // =========================
        // 💾 Update Post Meta
        // =========================
        if (!empty($symbol['post_meta']) && is_array($symbol['post_meta'])) {

            foreach ($symbol['post_meta'] as $key => $value) {

                $key = sanitize_key($key);
                $existing = get_post_meta($post_id, $key, true);

                if (is_array($existing) && is_array($value)) {
                    $merged = inf_recursive_merge($existing, $value);
                    update_post_meta($post_id, $key, $merged);
                } else {
                    update_post_meta($post_id, $key, $value);
                }
            }
        }

        $results[] = [
            'index'   => $index,
            'success' => true,
            'post_id' => $post_id,
            'merged'  => $merged,
        ];
    }

    return [
        'success' => true,
        'count'   => count($results),
        'results' => $results,
    ];
}


add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/update-symbols', [
        'methods'  => 'POST',
        'callback' => 'inf_update_symbols_flexible',
        'permission_callback' => function () {
            return is_user_logged_in() && current_user_can('edit_posts');
        },
    ]);
});
