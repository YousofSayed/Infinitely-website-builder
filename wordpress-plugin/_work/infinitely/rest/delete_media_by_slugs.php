<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/delete-media-by-slugs', [
        'methods'             => 'POST',
        'callback'            => 'inf_delete_media_by_slugs',
        'permission_callback' => function () {
            return current_user_can('delete_posts');
        },
        'args' => [
            'slugs' => [
                'required' => true,
                'type'     => 'array',
                'items'    => [
                    'type' => 'string',
                ],
            ],
        ],
    ]);
});


function inf_delete_media_by_slugs(WP_REST_Request $request)
{
    $slugs = $request->get_param('slugs');

    if (!is_array($slugs) || empty($slugs)) {
        return new WP_Error(
            'invalid_slugs',
            'Slugs must be a non-empty array',
            ['status' => 400]
        );
    }

    $query = new WP_Query([
        'post_type'      => 'attachment',
        'post_status'    => 'inherit',
        'posts_per_page' => -1,
        'post_name__in'  => $slugs,
        'fields'         => 'ids',
    ]);

    $deleted = [];
    $not_found = [];

    if (!empty($query->posts)) {
        foreach ($query->posts as $attachment_id) {
            if (wp_delete_attachment($attachment_id, true)) {
                $deleted[] = $attachment_id;
            }
        }
    }

    // find slugs that were not matched
    $found_slugs = get_posts([
        'post_type'      => 'attachment',
        'post_name__in'  => $slugs,
        'posts_per_page' => -1,
        'fields'         => 'names',
    ]);

    $found_slugs = wp_list_pluck($found_slugs, 'post_name');
    $not_found   = array_values(array_diff($slugs, $found_slugs));

    return [
        'success'    => true,
        'deleted'    => $deleted,
        'not_found'  => $not_found,
        'requested'  => $slugs,
    ];
}
