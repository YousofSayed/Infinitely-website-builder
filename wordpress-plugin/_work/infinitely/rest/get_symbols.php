<?php
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/get-symbols', [
        'methods'  => 'GET',
        'callback' => 'inf_rest_get_symbols',
        'permission_callback' => '__return_true',
    ]);

});

function inf_rest_get_symbols(WP_REST_Request $request)
{
    $query = new WP_Query([
        'post_type'      => 'inf_symbols',
        'post_status'    => 'publish',
        'posts_per_page' => -1, // get all
    ]);

    $data = [];

    foreach ($query->posts as $post) {

        // Get all meta
        $raw_meta = get_post_meta($post->ID);

        // Clean meta (remove array wrapping)
        $meta = [];
        foreach ($raw_meta as $key => $value) {
            $meta[$key] = maybe_unserialize($value[0]);
        }

        $data[] = [
            'id'      => $post->ID,
            'title'   => $post->post_title,
            'content' => $post->post_content,
            'excerpt' => $post->post_excerpt,
            'slug'    => $post->post_name,

            'featured_image' => get_the_post_thumbnail_url($post->ID, 'full'),

            'meta' => $meta, // 👈 cleaned meta
        ];
    }

    return rest_ensure_response([
        'success' => true,
        'total'   => $query->found_posts,
        'data'    => $data,
    ]);
}