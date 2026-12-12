<?php
add_action('rest_api_init', function () {

    // GET META
    register_rest_route(MAIN_ENDPOINT_NAME, '/meta/get', [
        'methods'  => 'GET',
        'callback' => 'inf_get_post_meta',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'post_id' => [
                'required' => true,
                'type' => 'integer',
            ],
            'post_type' => [
                'required' => true,
                'type' => 'string',
            ],
            'meta_key' => [
                'required' => true,
                'type' => 'string',
            ],
        ],
    ]);

   ;
});

function inf_get_post_meta(WP_REST_Request $request)
{
    $post_id   = (int) $request->get_param('post_id');
    $post_type = $request->get_param('post_type');
    $meta_key  = $request->get_param('meta_key');

    if (get_post_type($post_id) !== $post_type) {
        return new WP_Error('invalid_post', 'Post type mismatch', ['status' => 400]);
    }

    $meta = get_post_meta($post_id, $meta_key, true);

    return [
        'post_id'   => $post_id,
        'post_type' => $post_type,
        'meta_key'  => $meta_key,
        'meta'      => is_array($meta) ? $meta : [],
    ];
}