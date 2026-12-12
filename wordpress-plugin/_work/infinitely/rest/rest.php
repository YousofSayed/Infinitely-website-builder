<?php

// if (!defined('ABSPATH')) exit;


require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/relay.php';
require_once __DIR__ . '/rest_rewrite.php';
require_once __DIR__ . '/permissions.php';
require_once __DIR__ . '/error_handler.php';
require_once __DIR__ . '/htaccess_manager.php';
require_once __DIR__ . '/bridge.php';
require_once __DIR__ . '/query.php';
require_once __DIR__ . '/save_code.php';
require_once __DIR__ . '/get_posts.php';
require_once __DIR__ . '/insert_post.php';
require_once __DIR__ . '/insert_posts.php';
require_once __DIR__ . '/delete_posts.php';
require_once __DIR__ . '/unlink_symbols.php';
require_once __DIR__ . '/get_symbols.php';
require_once __DIR__ . '/get_blocks.php';
require_once __DIR__ . '/get_tokens.php';
require_once __DIR__ . '/update_symbol.php';
require_once __DIR__ . '/update_symbols.php';
require_once __DIR__ . '/upload_multiple_files.php';
require_once __DIR__ . '/get_media_by_slugs.php';
require_once __DIR__ . '/delete_media_by_slugs.php';
require_once __DIR__ . '/update_media_files_by_slugs.php';
require_once __DIR__ . '/posts_with_inf_meta.php';
require_once __DIR__ . '/meta_get.php';
require_once __DIR__ . '/meta_update.php';
require_once __DIR__ . '/render_template.php';
require_once __DIR__ . '/get_shortcode.php';
require_once __DIR__ . '/get_header_footer.php';
require_once __DIR__ . '/connect.php';
require_once __DIR__ . '/get_assets.php';
require_once __DIR__ . '/editor_write.php';
require_once __DIR__ . '/editor_read.php';
require_once __DIR__ . '/option.php';
require_once __DIR__ . '/update_media_content.php';
require_once __DIR__ . '/helmet.php';
require_once __DIR__ . '/get_all_files.php';
require_once __DIR__ . '/upload_limits.php';
require_once __DIR__ . '/settings.php';
require_once __DIR__ . '/get_post_types.php';
require_once __DIR__ . '/get_authors.php';
require_once __DIR__ . '/get_all_posts.php';
require_once __DIR__ . '/get_all_categories.php';
require_once __DIR__ . '/get_all_tags.php';
require_once __DIR__ . '/get_all_taxonomies.php';
require_once __DIR__ . '/get_all_terms.php';
require_once __DIR__ . '/snippets.php';

/**
 * Recursively decode percent-encoded UTF-8 values.
 */
function inf_rest_decode_uri_values($value)
{
    if (is_array($value)) {
        foreach ($value as $key => $item) {
            $value[$key] = inf_rest_decode_uri_values($item);
        }

        return $value;
    }

    if (is_object($value)) {
        foreach ($value as $key => $item) {
            $value->$key = inf_rest_decode_uri_values($item);
        }

        return $value;
    }

    if (!is_string($value) || strpos($value, '%') === false) {
        return $value;
    }

    $decoded = rawurldecode($value);

    if (
        $decoded !== $value &&
        preg_match('/[^\x00-\x7F]/u', $decoded) === 1
    ) {
        return $decoded;
    }

    return $value;
}


/**
 * Normalize incoming REST API parameters globally.
 */
function inf_rest_normalize_request($result, $server, WP_REST_Request $request)
{
    // URL, query, form-body and default parameters.
    $sources = [
        ['get_url_params', 'set_url_params'],
        ['get_query_params', 'set_query_params'],
        ['get_body_params', 'set_body_params'],
        ['get_default_params', 'set_default_params'],
    ];

    foreach ($sources as [$getter, $setter]) {
        $params = $request->$getter();

        if (is_array($params)) {
            $request->$setter(
                inf_rest_decode_uri_values($params)
            );
        }
    }

    // JSON request parameters.
    $json_params = $request->get_json_params();

    if (is_array($json_params)) {
        $request->set_body(
            wp_json_encode(
                inf_rest_decode_uri_values($json_params)
            )
        );
    }

    return $result;
}

add_filter(
    'rest_pre_dispatch',
    'inf_rest_normalize_request',
    0,
    3
);


/**
 * Normalize all REST API response values.
 */
function inf_rest_normalize_response($response, $server, WP_REST_Request $request)
{
    return inf_rest_decode_uri_values($response);
}

add_filter(
    'rest_pre_echo_response',
    'inf_rest_normalize_response',
    10,
    3
);


/**
 * Return unescaped Unicode and forward slashes in REST JSON.
 */
function inf_rest_json_encode_options($options, WP_REST_Request $request)
{
    return $options
        | JSON_UNESCAPED_UNICODE
        | JSON_UNESCAPED_SLASHES;
}

add_filter(
    'rest_json_encode_options',
    'inf_rest_json_encode_options',
    10,
    2
);


add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/media/by-slugs', [
        'methods'  => 'POST',
        'callback' => 'inf_get_media_by_slugs',
        'permission_callback' => 'inf_query_permission',
    ]);
});


function inf_get_media_by_slugs(WP_REST_Request $request)
{
    $slugs = $request->get_param('slugs');

    if (!is_array($slugs) || empty($slugs)) {
        return new WP_Error(
            'invalid_slugs',
            'slugs must be a non-empty array',
            ['status' => 400]
        );
    }

    // Sanitize slugs.
    $slugs = array_map('sanitize_title', $slugs);

    // Get all attachments matching slugs.
    $query = new WP_Query([
        'post_type'      => 'attachment',
        'post_status'    => 'inherit',
        'posts_per_page' => -1,
        'post_name__in'  => $slugs,
    ]);

    $found = [];

    foreach ($query->posts as $post) {
        $id   = $post->ID;
        $file = get_attached_file($id);
        $meta = wp_get_attachment_metadata($id);

        $found[$post->post_name] = [
            'is_exist'   => true,
            'id'         => $id,
            'slug'       => $post->post_name,
            'title'      => get_the_title($id),
            'mime'       => get_post_mime_type($id),
            'url'        => wp_get_attachment_url($id),
            'source_url' => wp_get_attachment_url($id),
            'file'       => $file,
            'width'      => $meta['width'] ?? null,
            'height'     => $meta['height'] ?? null,
            'meta'       => $meta,
        ];
    }

    // Ensure all requested slugs exist in the response.
    $response = [];

    foreach ($slugs as $slug) {
        if (isset($found[$slug])) {
            $response[$slug] = $found[$slug];
        } else {
            $response[$slug] = [
                'is_exist' => false,
                'slug'     => $slug,
            ];
        }
    }

    return $response;
}
