<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/get-media-files-by-slugs', [
        'methods'  => 'POST',
        'callback' => 'inf_get_media_files_by_slugs',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'slugs' => [
                'required' => true,
                'type'     => 'array',
            ],
        ],
    ]);
});


function inf_get_media_files_by_slugs(WP_REST_Request $request)
{
    $slugs = $request->get_param('slugs');

    if (!is_array($slugs) || empty($slugs)) {
        return new WP_Error(
            'invalid_slugs',
            'Slugs must be a non-empty array',
            ['status' => 400]
        );
    }

    $allowed_mimes = [
        'application/javascript',
        'text/javascript',
        'text/css',
        'application/json',
        'text/plain',
        'image/svg+xml',
        "application/octet-stream"
    ];

    $query = new WP_Query([
        'post_type'      => 'attachment',
        'post_status'    => 'inherit',
        'posts_per_page' => -1,
        'post_name__in'  => $slugs,
    ]);

    $result = [];

    foreach ($query->posts as $post) {
        $slug = $post->post_name;
        $mime = get_post_mime_type($post->ID);
        $file = get_attached_file($post->ID);

        // default response per slug
        $result[$slug] = [
            'id'      => $post->ID,
            'mime'    => $mime,
            'slug' => $slug,
            'url'     => wp_get_attachment_url($post->ID),
            'content' => null,
            'error'   => null,
        ];

        // MIME protection
        if (!in_array($mime, $allowed_mimes, true)) {
            $result[$slug]['error'] = 'mime_not_allowed';
            continue;
        }

        // File existence check
        if (!$file || !file_exists($file)) {
            $result[$slug]['error'] = 'file_not_found';
            continue;
        }

        // Read content safely
        $content = file_get_contents($file);

        if ($content === false) {
            $result[$slug]['error'] = 'read_failed';
            continue;
        }

        $result[$slug]['content'] = $content;
    }

    wp_reset_postdata();

    return rest_ensure_response($result);
}
