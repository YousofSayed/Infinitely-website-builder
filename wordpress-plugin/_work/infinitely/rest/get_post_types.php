<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/all-post-types', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_post_types_endpoint',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'exclude' => [
                'required'          => false,
                'type'              => ['string', 'array'],
                'default'           => [],
                'sanitize_callback' => function ($param) {
                    // Handle both comma-separated strings (?exclude=post,page) and arrays
                    if (is_string($param)) {
                        return array_map('trim', explode(',', $param));
                    }
                    return is_array($param) ? array_map('sanitize_text_field', $param) : [];
                },
            ],
            'show_builtin' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => false, // Hides wp_block, wp_template, etc. by default
            ],
        ],
    ]);
});

function inf_get_all_post_types_endpoint(WP_REST_Request $request)
{
    $exclude      = $request->get_param('exclude') ?: [];
    $show_builtin = (bool) $request->get_param('show_builtin');

    // Get all registered post types as objects
    $post_types = get_post_types([], 'objects');
    $result = [];

    // Internal WordPress post types to hide unless show_builtin is true
    $builtin_hidden = ['wp_block', 'wp_template', 'wp_template_part', 'wp_global_styles', 'wp_navigation'];

    foreach ($post_types as $post_type) {
        $name = $post_type->name;

        // 1️⃣ Skip if in the exclude array
        if (in_array($name, $exclude, true)) {
            continue;
        }

        // 2️⃣ Skip if in your plugin's HIDDEN_POSTS constant (from constants.php)
        if (defined('HIDDEN_POSTS') && isset(HIDDEN_POSTS[$name])) {
            continue;
        }

        // 3️⃣ Skip internal WP post types unless explicitly requested
        if (!$show_builtin && in_array($name, $builtin_hidden, true)) {
            continue;
        }

        $result[] = [
            'name'         => $name,
            'label'        => $post_type->label,
            'singular'     => $post_type->labels->singular_name,
            'rest_base'    => $post_type->rest_base ?: $name,
            'public'       => $post_type->public,
            'hierarchical' => $post_type->hierarchical,
            'has_archive'  => $post_type->has_archive,
            'supports'     => array_keys(get_all_post_type_supports($name)),
        ];
    }

    return rest_ensure_response([
        'success' => true,
        'count'   => count($result),
        'data'    => $result,
    ]);
}