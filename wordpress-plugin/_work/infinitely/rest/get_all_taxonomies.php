<?php
// ═══════════════════════════════════════════
// 1️⃣ GET ALL TAXONOMIES (no pagination)
// ═══════════════════════════════════════════
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/taxonomies-all', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_taxonomies_endpoint',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'post_type' => [
                'required'          => false,
                'type'              => ['string', 'array'],
                'default'           => '',
                'sanitize_callback' => function ($param) {
                    if (is_string($param)) {
                        return array_map('sanitize_text_field', array_filter(explode(',', $param)));
                    }
                    return is_array($param) ? array_map('sanitize_text_field', $param) : [];
                },
            ],
            'public' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => true,
            ],
        ],
    ]);
});

function inf_get_all_taxonomies_endpoint(WP_REST_Request $request)
{
    $post_type = $request->get_param('post_type');
    $public    = (bool) $request->get_param('public');

    $args = [
        'public' => $public,
    ];

    // If post_type is specified, only return taxonomies attached to those types
    if (!empty($post_type)) {
        $args['object_type'] = $post_type;
    }

    $taxonomies = get_taxonomies($args, 'objects');
    $result = [];

    foreach ($taxonomies as $tax) {
        // Skip internal WP taxonomies
        if (in_array($tax->name, ['nav_menu', 'link_category', 'post_format', 'wp_theme', 'wp_template_part_area'], true)) {
            continue;
        }

        $result[] = [
            'name'          => $tax->name,
            'label'         => $tax->label,
            'singular'      => $tax->labels->singular_name,
            'hierarchical'  => $tax->hierarchical,
            'public'        => $tax->public,
            'rest_base'     => $tax->rest_base ?: $tax->name,
            'object_types'  => $tax->object_type,
        ];
    }

    return rest_ensure_response([
        'success' => true,
        'count'   => count($result),
        'data'    => $result,
    ]);
}

