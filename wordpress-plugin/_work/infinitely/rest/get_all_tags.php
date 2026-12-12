<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/tags-all', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_tags_endpoint',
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
            'include' => [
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
                'sanitize_callback' => function ($param) {
                    $allowed = ['name', 'slug', 'count', 'id', 'term_group', 'description'];
                    return in_array($param, $allowed, true) ? $param : 'name';
                },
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

/**
 * Get ALL tags (post_tag taxonomy) without pagination
 */
function inf_get_all_tags_endpoint(WP_REST_Request $request)
{
    $exclude    = $request->get_param('exclude') ?: [];
    $include    = $request->get_param('include') ?: [];
    $search     = $request->get_param('search');
    $hide_empty = (bool) $request->get_param('hide_empty');
    $orderby    = $request->get_param('orderby');
    $order      = $request->get_param('order');

    $args = [
        'taxonomy'   => 'post_tag',
        'hide_empty' => $hide_empty,
        'orderby'    => $orderby,
        'order'      => $order,
    ];

    if (!empty($exclude)) {
        $args['exclude'] = $exclude;
    }

    if (!empty($include)) {
        $args['include'] = $include;
    }

    if (!empty($search)) {
        $args['search'] = $search;
    }

    $terms  = get_terms($args);
    $result = [];

    if (!is_wp_error($terms) && is_array($terms)) {
        foreach ($terms as $term) {
            $result[] = [
                'id'          => (int) $term->term_id,
                'name'        => $term->name,
                'slug'        => $term->slug,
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