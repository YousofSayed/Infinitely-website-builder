<?php

// ═══════════════════════════════════════════
// 2️⃣ GET ALL TERMS FOR A TAXONOMY (no pagination)
// ═══════════════════════════════════════════
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/terms-all', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_terms_endpoint',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'taxonomy' => [
                'required'          => true,
                'type'              => 'string',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'exclude' => [
                'required'          => false,
                'type'              => ['string', 'array'],
                'default'           => [],
                'sanitize_callback' => function ($param) {
                    if (is_string($param)) {
                        return array_map('absint', array_filter(explode(',', $param)));
                    }
                    return is_array($param) ? array_map('absint', $param) : [];
                },
            ],
            'search' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => '',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'hide_empty' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => false,
            ],
            'orderby' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => 'name',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'order' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => 'ASC',
                'sanitize_callback' => function ($param) {
                    return in_array(strtoupper($param), ['ASC', 'DESC'], true) ? strtoupper($param) : 'ASC';
                },
            ],
        ],
    ]);
});

function inf_get_all_terms_endpoint(WP_REST_Request $request)
{
    $taxonomy   = $request->get_param('taxonomy');
    $exclude    = $request->get_param('exclude') ?: [];
    $search     = $request->get_param('search');
    $hide_empty = (bool) $request->get_param('hide_empty');
    $orderby    = $request->get_param('orderby');
    $order      = $request->get_param('order');

    // Validate taxonomy exists
    if (!taxonomy_exists($taxonomy)) {
        return new WP_Error(
            'invalid_taxonomy',
            "Taxonomy '{$taxonomy}' does not exist.",
            ['status' => 400]
        );
    }

    $args = [
        'taxonomy'   => $taxonomy,
        'hide_empty' => $hide_empty,
        'exclude'    => $exclude,
        'search'     => $search,
        'orderby'    => $orderby,
        'order'      => $order,
    ];

    $terms  = get_terms($args);
    $result = [];

    if (!is_wp_error($terms) && is_array($terms)) {
        foreach ($terms as $term) {
            $result[] = [
                'id'          => (int) $term->term_id,
                'name'        => $term->name,
                'slug'        => $term->slug,
                'parent'      => (int) $term->parent,
                'count'       => (int) $term->count,
                'description' => $term->description,
                'taxonomy'    => $term->taxonomy,
            ];
        }
    }

    return rest_ensure_response([
        'success' => true,
        'count'   => count($result),
        'data'    => $result,
    ]);
}