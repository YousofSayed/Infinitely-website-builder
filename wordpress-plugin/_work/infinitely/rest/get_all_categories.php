<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/categories-all', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_categories_endpoint',
        'permission_callback' => function () {
            return current_user_can('edit_posts');
        },
        'args' => [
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
            'parent' => [
                'required' => false,
                'type'     => 'integer',
                'default'  => null, // null means fetch all levels
            ],
            'hide_empty' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => false, // Default to false so the builder sees all categories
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
                    return in_array(strtoupper($param), ['ASC', 'DESC']) ? strtoupper($param) : 'ASC';
                },
            ],
        ],
    ]);
});

/**
 * Get ALL categories without pagination
 */
function inf_get_all_categories_endpoint(WP_REST_Request $request)
{
    $exclude    = $request->get_param('exclude') ?: [];
    $search     = $request->get_param('search');
    $parent     = $request->get_param('parent');
    $hide_empty = (bool) $request->get_param('hide_empty');
    $orderby    = $request->get_param('orderby');
    $order      = $request->get_param('order');

    $args = [
        'taxonomy'   => 'category',
        'hide_empty' => $hide_empty,
        'exclude'    => $exclude,
        'search'     => $search,
        'orderby'    => $orderby,
        'order'      => $order,
    ];

    // Filter by parent if explicitly provided (e.g., 0 for top-level only)
    if ($parent !== null && $parent !== '') {
        $args['parent'] = (int) $parent;
    }

    $terms = get_terms($args);
    $result = [];

    if (!is_wp_error($terms)) {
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