<?php
/**
 * WP_Query REST Endpoint for Infinitely Studio
 * 
 * POST /wp-json/infinitely-api/v1/query
 * Body: WP_Query args as JSON
 * Headers: X-WP-Nonce (required)
 */

/* =========================================================
 * NONCE PERMISSION CALLBACK
 * ========================================================= */
function inf_query_nonce_permission(WP_REST_Request $request)
{
    $nonce = $request->get_header('X-WP-Nonce');

    if (!$nonce || !wp_verify_nonce($nonce, 'wp_rest')) {
        return new WP_Error(
            'rest_forbidden',
            'Invalid or missing nonce. Send X-WP-Nonce header with wpApiSettings.nonce.',
            ['status' => 403]
        );
    }

    // Also check origin
    $allowed_origins = defined('ALLOWED_ORIGINS') ? ALLOWED_ORIGINS : [];
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    
    if (!empty($allowed_origins) && !in_array($origin, $allowed_origins, true)) {
        return new WP_Error(
            'rest_forbidden',
            'Origin not allowed',
            ['status' => 403]
        );
    }

    return true;
}

/* =========================================================
 * REGISTER QUERY ENDPOINT
 * ========================================================= */
add_action('rest_api_init', function () {
    
    register_rest_route(MAIN_ENDPOINT_NAME, '/query', [
        'methods'             => 'POST',
        'permission_callback' => 'inf_query_nonce_permission',
        'args'                => [
            'query_args' => [
                'required' => true,
                'type'     => 'object',
                'description' => 'WP_Query arguments as JSON object',
            ],
        ],
        'callback'            => function (WP_REST_Request $request) {
            
            $query_args = $request->get_param('query_args');

            if (!is_array($query_args)) {
                return new WP_Error(
                    'invalid_args',
                    'query_args must be a valid WP_Query args object',
                    ['status' => 400]
                );
            }

            // Security: Strip dangerous args
            $dangerous_keys = ['cache_results', 'update_post_meta_cache', 'update_post_term_cache'];
            foreach ($dangerous_keys as $key) {
                unset($query_args[$key]);
            }

            // Ensure published posts only (unless explicitly set)
            if (!isset($query_args['post_status'])) {
                $query_args['post_status'] = 'publish';
            }

            // Execute query
            $wp_query = new WP_Query($query_args);

            if (!$wp_query->have_posts()) {
                return rest_ensure_response([
                    'success'       => true,
                    'posts'         => [],
                    'found_posts'   => 0,
                    'max_num_pages' => 0,
                    'current_page'  => $query_args['paged'] ?? 1,
                ]);
            }

            // Normalize posts
            $posts = [];
            foreach ($wp_query->posts as $post) {
                $posts[] = function_exists('normalize_post') 
                    ? normalize_post($post->ID) 
                    : $post;
            }

            // Get current page
            $current_page = max(1, (int) ($query_args['paged'] ?? get_query_var('paged') ?? 1));

            wp_reset_postdata();

            return rest_ensure_response([
                'success'       => true,
                'posts'         => $posts,
                'found_posts'   => $wp_query->found_posts,
                'max_num_pages' => $wp_query->max_num_pages,
                'current_page'  => $current_page,
                'query_args'    => $query_args, // Echo back for debugging
            ]);
        },
    ]);
});