<?php

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Render a shortcode for the Infinitely builder canvas.
 *
 * The endpoint does not try to recreate WordPress/Elementor internals inside a
 * REST request. It asks WordPress to render a normal front-end document with
 * the shortcode as that document's body, then returns the resulting HTML as a
 * single string. This means plugins see a real front-end request, so their
 * normal wp_head/wp_footer asset lifecycle runs unchanged.
 */

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/get-shortcode', [
        'methods'             => 'POST',
        'permission_callback' => 'inf_query_permission',
        'args'                => [
            'shortcode'  => [
                'required' => true,
                'type'     => 'string',
            ],
            'post_id'    => [
                'required' => false,
                'type'     => 'integer',
            ],
            'post_type'  => [
                'required' => false,
                'type'     => 'string',
            ],
            'save_state' => [
                'required' => false,
                'type'     => 'string',
                'default'  => 'saved',
            ],
        ],
        'callback'            => 'inf_rest_get_shortcode',
    ]);
});

/**
 * Prevent canonical redirects from dropping the one-time render token.
 */
add_filter('redirect_canonical', function ($redirect_url) {
    return isset($_GET['inf_shortcode_render']) ? false : $redirect_url;
}, 1);

/**
 * Front-end renderer for a one-time shortcode render request.
 *
 * This runs on a normal front-end request, not REST, so every plugin follows
 * its regular WordPress lifecycle. Infinitely's own inline-document template
 * prints the rendered shortcode between wp_head() and wp_footer().
 */
add_filter('template_include', function ($template) {
    $token = sanitize_key((string) ($_GET['inf_shortcode_render'] ?? ''));

    if ($token === '') {
        return $template;
    }

    $transient_key = 'inf_shortcode_render_' . $token;
    $payload       = get_transient($transient_key);

    if (!is_array($payload) || empty($payload['shortcode'])) {
        return $template;
    }

    // One render per token.
    delete_transient($transient_key);

    $save_state = sanitize_key((string) ($_GET['save_state'] ?? 'saved'));

    if (function_exists('inf_set_render_state')) {
        inf_set_render_state($save_state);
    }

    $shortcode = (string) $payload['shortcode'];
    $post_id   = absint($_GET['inf_shortcode_post_id'] ?? 0);

    // Keep the builder's post context without forcing a second main query.
    // Forcing `p=` can 404 for private/headless template post types.
    if ($post_id) {
        $post = get_post($post_id);

        if ($post instanceof WP_Post) {
            $GLOBALS['post'] = $post;
            setup_postdata($post);
        }

        if (function_exists('inf_build_context')) {
            $GLOBALS['inf_context'] = inf_build_context($post_id);
        }
    }

    if (function_exists('inf_render_tokens')) {
        $shortcode = inf_render_tokens(
            $shortcode,
            is_array($GLOBALS['inf_context'] ?? null) ? $GLOBALS['inf_context'] : []
        );
    }

    $shortcode = html_entity_decode($shortcode, ENT_QUOTES | ENT_HTML5, 'UTF-8');

    $GLOBALS['inf_full_html'] = do_shortcode($shortcode);

    $document_template = function_exists('get_infinitely_dir')
        ? get_infinitely_dir('inf-full-document-inline.php')
        : '';

    return $document_template && file_exists($document_template)
        ? $document_template
        : $template;
}, 9000);

/**
 * Clean a shortcode string without destroying quoted attribute values.
 *
 * @param mixed $value
 * @return string Empty string when the value is not safe to execute.
 */
function inf_rest_clean_shortcode_param($value)
{
    if (!is_string($value)) {
        return '';
    }

    $value = trim($value);

    if ($value === '' || strlen($value) > 10000) {
        return '';
    }

    if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value)) {
        return '';
    }

    $value = wp_check_invalid_utf8($value);

    if (!is_string($value) || $value === '' || strpos($value, "\xEF\xBF\xBD") !== false) {
        return '';
    }

    if (stripos($value, '<?php') !== false || stripos($value, '<%') !== false) {
        return '';
    }

    return $value;
}

/**
 * @param string $shortcode
 * @return string[] Registered shortcode tags found in the string.
 */
function inf_rest_shortcode_tags($shortcode)
{
    if (!preg_match_all('/\[\s*([A-Za-z0-9_-]+)/', $shortcode, $matches)) {
        return [];
    }

    return array_values(array_unique($matches[1] ?? []));
}

/**
 * Render the shortcode through a real front-end request.
 *
 * @param string $shortcode
 * @param int    $post_id
 * @param string $post_type
 * @param string $save_state
 * @return string|WP_Error
 */
function inf_rest_render_shortcode_frontend($shortcode, $post_id, $post_type, $save_state)
{
    $token         = wp_generate_password(32, false, false);
    $transient_key = 'inf_shortcode_render_' . $token;

    set_transient($transient_key, [
        'shortcode' => $shortcode,
        'post_id'   => $post_id,
        'post_type' => $post_type,
    ], 5 * MINUTE_IN_SECONDS);

    $query_args = [
        'inf_shortcode_render' => $token,
        'save_state'           => $save_state,
        'inf_render_bust'      => wp_generate_password(12, false, false),
    ];

    if ($post_id) {
        $query_args['inf_shortcode_post_id'] = $post_id;
    }

    // Use Infinitely's real preview route for template posts so the normal
    // project CSS/JS enqueue pipeline runs exactly as it does in the editor
    // preview. Other posts use their normal public front-end URL.
    $render_post = $post_id ? get_post($post_id) : null;

    if ($render_post instanceof WP_Post && $render_post->post_type === 'inf_template') {
        $query_args['inf_template'] = $render_post->post_name;
        $query_args['mode']         = 'preview';
    } elseif ($render_post instanceof WP_Post && $render_post->post_status === 'publish') {
        $query_args['p'] = $post_id;
    }

    $url = add_query_arg($query_args, home_url('/'));

    $response = wp_remote_get($url, [
        'timeout'    => 30,
        'redirection' => 2,
        'user-agent' => 'Infinitely Shortcode Renderer',
        'headers'    => [
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma'        => 'no-cache',
        ],
    ]);

    delete_transient($transient_key);

    if (is_wp_error($response)) {
        return new WP_Error(
            'shortcode_render_failed',
            $response->get_error_message(),
            ['status' => 500]
        );
    }

    $status_code = (int) wp_remote_retrieve_response_code($response);
    $html        = (string) wp_remote_retrieve_body($response);

    if ($status_code < 200 || $status_code >= 300) {
        return new WP_Error(
            'shortcode_render_failed',
            sprintf(__('Front-end render returned HTTP %d.', 'infinitely'), $status_code),
            ['status' => 500]
        );
    }

    if ($html === '') {
        return new WP_Error(
            'shortcode_render_failed',
            __('Front-end render returned an empty response.', 'infinitely'),
            ['status' => 500]
        );
    }

    return $html;
}

/**
 * REST callback for POST /infinitely-api/v1/get-shortcode.
 *
 * @param WP_REST_Request $request
 * @return WP_REST_Response|WP_Error
 */
function inf_rest_get_shortcode(WP_REST_Request $request)
{
    $shortcode = inf_rest_clean_shortcode_param($request->get_param('shortcode'));

    if ($shortcode === '') {
        return new WP_Error(
            'invalid_shortcode',
            __('A valid shortcode string is required.', 'infinitely'),
            ['status' => 400]
        );
    }

    $tags = inf_rest_shortcode_tags($shortcode);

    if (!$tags || count($tags) > 25) {
        return new WP_Error(
            'invalid_shortcode',
            __('No supported shortcode tag was found.', 'infinitely'),
            ['status' => 400]
        );
    }

    foreach ($tags as $tag) {
        if (!shortcode_exists($tag)) {
            return new WP_Error(
                'unknown_shortcode',
                sprintf(__('Shortcode "%s" is not registered.', 'infinitely'), $tag),
                ['status' => 400]
            );
        }
    }

    $post_id    = absint($request->get_param('post_id'));
    $post_type  = sanitize_key((string) ($request->get_param('post_type') ?: 'any'));
    $save_state = sanitize_key((string) ($request->get_param('save_state') ?: 'saved'));

    if (!in_array($save_state, ['saved', 'before_save'], true)) {
        $save_state = 'saved';
    }

    $html = inf_rest_render_shortcode_frontend($shortcode, $post_id, $post_type, $save_state);

    if (is_wp_error($html)) {
        return $html;
    }

    $response = rest_ensure_response([
        'success'   => true,
        'shortcode' => $shortcode,
        'html'      => $html,
    ]);

    $response->header('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

    return $response;
}
