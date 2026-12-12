<?php
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/delete-posts', [
        'methods'  => 'POST',
        'callback' => 'inf_rest_delete_posts',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'ids' => [
                'required' => true,
                'type'     => 'string',
            ],
            'force' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => true,
            ],
        ],
    ]);
});

function inf_rest_delete_posts(WP_REST_Request $request)
{
    $ids = json_decode($request->get_param('ids'), true);
    $force = filter_var($request->get_param('force'), FILTER_VALIDATE_BOOLEAN);

    if (!is_array($ids) || empty($ids)) {
        return new WP_Error(
            'missing_ids',
            'Ids array is required.',
            ['status' => 400]
        );
    }

    $results = [];

    foreach ($ids as $id) {

        $id = absint($id);

        if (!$id) {
            $results[] = [
                'success' => false,
                'post_id' => $id,
                'error' => 'Invalid post id.',
            ];
            continue;
        }

        if (!current_user_can('delete_post', $id)) {
            $results[] = [
                'success' => false,
                'post_id' => $id,
                'error' => 'Permission denied.',
            ];
            continue;
        }

        $deleted = wp_delete_post($id, $force);

        if (!$deleted) {
            $results[] = [
                'success' => false,
                'post_id' => $id,
                'error' => 'Failed to delete post.',
            ];
            continue;
        }

        $results[] = [
            'success' => true,
            'post_id' => $id,
        ];
    }

    return rest_ensure_response([
        'success' => true,
        'results' => $results,
    ]);
}