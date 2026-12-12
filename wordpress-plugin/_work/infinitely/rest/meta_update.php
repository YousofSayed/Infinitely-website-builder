<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/meta/update', [
        'methods'  => 'POST',
        'callback' => 'inf_update_post_meta_merge',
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
            'meta_value' => [
                'required' => true,
                'type' => 'object',
            ],
            'merge' => [
                'required' => false,
                'type' => 'boolean',
            ],
        ],
    ]);
});

function inf_update_post_meta_merge(WP_REST_Request $request)
{
    $post_id   = (int) $request->get_param('post_id');
    $post_type = $request->get_param('post_type');
    $meta_key  = $request->get_param('meta_key');
    $new_meta  = $request->get_param('meta_value');
    $merge     = $request->get_param('merge') ?? false;

    if (get_post_type($post_id) !== $post_type) {
        return new WP_Error(
            'invalid_post' . ' ' . get_post_type($post_id) . ' ' .$post_type ,
            'Post type mismatch',
            
            ['status' => 400]
        );
    }

    if (!is_array($new_meta)) {
        return new WP_Error(
            'invalid_meta',
            'Meta value must be an object',
            ['status' => 400]
        );
    }

    $old_meta = get_post_meta($post_id, $meta_key, true);

    if (!is_array($old_meta)) {
        $old_meta = [];
    }

    $new_meta_update = $merge
        ? array_replace($old_meta, $new_meta)
        : $new_meta;

    // Preserve CSS escape characters and backslashes.
    update_post_meta(
        $post_id,
        $meta_key,
        wp_slash($new_meta_update)
    );

    return [
        'success'  => true,
        'post_id'  => $post_id,
        'meta_key' => $meta_key,
        'meta'     => $new_meta_update,
    ];
}
