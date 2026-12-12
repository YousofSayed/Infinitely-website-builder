<?php

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/posts-all', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_posts_endpoint',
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
                        $param = explode(',', $param);
                    }

                    return is_array($param)
                        ? array_map('sanitize_text_field', $param)
                        : [];
                },
            ],

            'post_type' => [
                'required'          => false,
                'type'              => ['string', 'array'],
                'default'           => 'any',
                'sanitize_callback' => function ($param) {
                    if (is_string($param) && strpos($param, ',') !== false) {
                        $param = explode(',', $param);
                    }

                    if (is_array($param)) {
                        return array_map('sanitize_key', $param);
                    }

                    return sanitize_key($param);
                },
            ],

            'post_status' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => 'publish',
                'sanitize_callback' => 'sanitize_text_field',
            ],

            'search' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => '',
                'sanitize_callback' => 'sanitize_text_field',
            ],

            'orderby' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => 'date',
                'sanitize_callback' => 'sanitize_text_field',
            ],

            'order' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => 'DESC',
                'sanitize_callback' => function ($param) {
                    return in_array(strtoupper($param), ['ASC', 'DESC'], true)
                        ? strtoupper($param)
                        : 'DESC';
                },
            ],

            'author' => [
                'required' => false,
                'type'     => 'integer',
                'default'  => 0,
            ],
        ],
    ]);
});


/**
 * Get all posts without pagination.
 *
 * Supports:
 * - exclude: post IDs and/or post type slugs.
 * - post_type: one or multiple post types.
 * - post_status: filter by post status.
 * - search: search posts.
 * - orderby/order: sort results.
 * - author: filter by author ID.
 */
function inf_get_all_posts_endpoint(WP_REST_Request $request)
{
    $exclude     = $request->get_param('exclude') ?: [];
    $post_type   = $request->get_param('post_type');
    $post_status = $request->get_param('post_status');
    $search      = $request->get_param('search');
    $orderby     = $request->get_param('orderby');
    $order       = $request->get_param('order');
    $author      = (int) $request->get_param('author');

    // Normalize exclude into an array.
    if (is_string($exclude)) {
        $exclude = explode(',', $exclude);
    }

    // Separate excluded post IDs and post types.
    $exclude_ids   = [];
    $exclude_types = [];

    foreach ($exclude as $item) {
        if (is_numeric($item)) {
            $id = absint($item);

            if ($id > 0) {
                $exclude_ids[] = $id;
            }
        } else {
            $type = sanitize_key($item);

            if (!empty($type)) {
                $exclude_types[] = $type;
            }
        }
    }

    // Exclude internal plugin post types.
    if (defined('HIDDEN_POSTS') && is_array(HIDDEN_POSTS)) {
        $exclude_types = array_merge(
            $exclude_types,
            array_keys(HIDDEN_POSTS)
        );
    }

    $exclude_types = array_unique($exclude_types);

    // Normalize post_type.
    if (empty($post_type)) {
        $post_type = 'any';
    }

    // Resolve "any" into searchable post types.
    if ($post_type === 'any') {
        $post_type = get_post_types([
            'exclude_from_search' => false,
        ], 'names');
    }

    // Remove excluded post types.
    if (is_array($post_type)) {
        $post_type = array_values(array_diff(
            $post_type,
            $exclude_types
        ));
    } else {
        $post_type = in_array($post_type, $exclude_types, true)
            ? []
            : $post_type;
    }

    // Build WP_Query arguments.
    $query_args = [
        'posts_per_page'         => -1,
        'no_found_rows'          => true,
        'post_type'              => $post_type,
        'post_status'            => $post_status,
        'orderby'                => $orderby,
        'order'                  => $order,
        'ignore_sticky_posts'    => true,
        'update_post_meta_cache' => false,
        'update_post_term_cache' => false,
    ];

    // Exclude specific post IDs.
    if (!empty($exclude_ids)) {
        $query_args['post__not_in'] = array_unique($exclude_ids);
    }

    // Search filter.
    if (!empty($search)) {
        $query_args['s'] = $search;
    }

    // Author filter.
    if ($author > 0) {
        $query_args['author'] = $author;
    }

    // Execute query.
    $query = new WP_Query($query_args);

    $result = [];

    foreach ($query->posts as $post) {
        $result[] = normalize_post($post);
    }

    wp_reset_postdata();

    return rest_ensure_response([
        'success' => true,
        'count'   => count($result),
        'data'    => $result,
    ]);
}
