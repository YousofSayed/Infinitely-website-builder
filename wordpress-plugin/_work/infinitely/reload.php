<?php
add_action('rest_api_init', function () {

    register_rest_route('infinitely-api/v1', '/reload-site', [
        'methods'  => 'GET',
        'callback' => 'inf_reload_site_by_post',
        'args'     => [
            'post_id' => [
                'required'          => true,
                'validate_callback' => fn($v) => is_numeric($v),
            ],
            'post_type' => [
                'required'          => true,
                'sanitize_callback' => 'sanitize_key',
            ],
        ],
        'permission_callback' => '__return_true',
    ]);

});


function inf_reload_site_by_post(WP_REST_Request $request) {

    $post_id   = (int) $request->get_param('post_id');
    $post_type = $request->get_param('post_type');

    $post = get_post($post_id);

    if (!$post || $post->post_type !== $post_type) {
        return new WP_Error(
            'invalid_post',
            'Post not found or post_type mismatch',
            ['status' => 404]
        );
    }

    // Setup global post context
    global $wp_query, $post;

    $wp_query = new WP_Query([
        'p'         => $post_id,
        'post_type' => $post_type,
    ]);

    setup_postdata($post);

    // Capture rendered output
    ob_start();

    // Load correct template
    include get_single_template();

    $html = ob_get_clean();

    wp_reset_postdata();

    return [
        'success'   => true,
        'post_id'   => $post_id,
        'post_type' => $post_type,
        'html'      => $html,
    ];
}
