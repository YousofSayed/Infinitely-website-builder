<?php
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/get-posts', [
        'methods'  => 'GET',
        'callback' => 'inf_rest_get_posts',
        'permission_callback' => function (){
            return is_user_logged_in() && current_user_can('edit_posts');
        },
    ]);

});

function inf_rest_get_posts(WP_REST_Request $request)
{
    $post_type = $request->get_param('post_type');
    $post_id = $request->get_param('post_id');

    if ($post_id) {
        $post = get_post($post_id);
        return rest_ensure_response([
            'success' => true,
            'data'    => normalize_post_for_rest_response($post),
            'post_type' => $post->post_type
        ]);
    }
    
    $query = new WP_Query([
        'post_type'      => $post_type,
        'post_status'    => 'publish',
        'posts_per_page' => -1, // get all
    ]);

    $data = [];

    foreach ($query->posts as $post) {

        $data[] = normalize_post_for_rest_response($post);
    }

    return rest_ensure_response([
        'success' => true,
        'total'   => $query->found_posts,
        'data'    => $data,
        'post_type' => $post_type
    ]);
}