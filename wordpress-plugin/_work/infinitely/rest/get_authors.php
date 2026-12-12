<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/authors', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_all_authors_endpoint',
        'permission_callback' => 'inf_query_permission',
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
            'role' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => '',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'search' => [
                'required'          => false,
                'type'              => 'string',
                'default'           => '',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'include_subscribers' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => false,
            ],
        ],
    ]);
});

/**
 * Get all authors (users who have published at least one post)
 * 
 * Supports:
 *   - exclude: array|string of user IDs to exclude
 *   - role: filter by specific role (author, editor, administrator)
 *   - search: search by name or email
 *   - include_subscribers: if true, includes users who have never published
 */
function inf_get_all_authors_endpoint(WP_REST_Request $request)
{
    $exclude             = $request->get_param('exclude') ?: [];
    $role                = $request->get_param('role');
    $search              = $request->get_param('search');
    $include_subscribers = (bool) $request->get_param('include_subscribers');

    // Build user query args
    $user_args = [
        'number'  => -1, // No pagination — get all
        'orderby' => 'display_name',
        'order'   => 'ASC',
    ];

    // By default, only return users who have published at least one post
    if (!$include_subscribers) {
        $user_args['has_published_posts'] = true;
    }

    // Filter by specific role if provided
    if (!empty($role)) {
        $user_args['role'] = $role;
    } else {
        // Default: only roles that can author content
        $user_args['role__in'] = ['administrator', 'editor', 'author', 'contributor'];
    }

    // Exclude specific user IDs
    if (!empty($exclude)) {
        $user_args['exclude'] = $exclude;
    }

    // Search by name/email
    if (!empty($search)) {
        $user_args['search']         = '*' . $search . '*';
        $user_args['search_columns'] = ['user_login', 'user_email', 'user_nicename', 'display_name'];
    }

    $users  = get_users($user_args);
    $result = [];

    foreach ($users as $user) {
        // Count published posts across all public post types
        $post_count = count_user_posts($user->ID, ['post', 'page', 'product'], true);

        // Skip users with zero published posts (unless include_subscribers is true)
        if (!$include_subscribers && $post_count === 0) {
            continue;
        }

        $result[] = [
            'id'            => (int) $user->ID,
            'display_name'  => $user->display_name,
            'user_nicename' => $user->user_nicename,
            'user_email'    => $user->user_email,
            'user_login'    => $user->user_login,
            'avatar_url'    => get_avatar_url($user->ID, ['size' => 96]),
            'roles'         => $user->roles,
            'post_count'    => (int) $post_count,
            'registered'    => $user->user_registered,
            'description'   => $user->description,
            'url'           => $user->user_url,
        ];
    }

    return rest_ensure_response([
        'success' => true,
        'count'   => count($result),
        'data'    => $result,
    ]);
}