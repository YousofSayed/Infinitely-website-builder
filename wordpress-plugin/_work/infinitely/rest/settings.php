<?php
/* ======================================================
 * SETTINGS ENDPOINT
 * Mirrors WP native /wp/v2/settings + custom Infinitely options
 * ====================================================== */

/* --------------------------------------------------
 * Map: WP option_name => REST field name
 * (matches core WP_REST_Settings_Controller schema)
 * -------------------------------------------------- */
function inf_settings_map()
{
    return [
        // General
        'title'                 => 'blogname',
        'description'           => 'blogdescription',
        'url'                   => 'siteurl',
        'email'                 => 'admin_email',
        'timezone'              => 'timezone_string',
        'date_format'           => 'date_format',
        'time_format'           => 'time_format',
        'start_of_week'         => 'start_of_week',
        'language'              => 'WPLANG',

        // Writing
        'use_smilies'           => 'use_smilies',
        'default_category'      => 'default_category',
        'default_post_format'   => 'default_post_format',

        // Reading
        'show_on_front'         => 'show_on_front',
        'page_on_front'         => 'page_on_front',
        'page_for_posts'        => 'page_for_posts',
        'posts_per_page'        => 'posts_per_page',
        'posts_per_rss'         => 'posts_per_rss',
        'rss_use_excerpt'       => 'rss_use_excerpt',

        // Discussion
        'default_ping_status'   => 'default_ping_status',
        'default_comment_status'=> 'default_comment_status',

        // Media
        'thumbnail_size_w'      => 'thumbnail_size_w',
        'thumbnail_size_h'      => 'thumbnail_size_h',
        'thumbnail_crop'        => 'thumbnail_crop',
        'medium_size_w'         => 'medium_size_w',
        'medium_size_h'         => 'medium_size_h',
        'large_size_w'          => 'large_size_w',
        'large_size_h'          => 'large_size_h',

        // Permalinks
        'permalink_structure'   => 'permalink_structure',
        'category_base'         => 'category_base',
        'tag_base'              => 'tag_base',
    ];
}

/* ======================================================
 * REGISTER CUSTOM OPTION: post_for_template_preview
 * ====================================================== */
add_action('init', function () {
    register_setting('infinitely_settings', 'post_for_template_preview', [
        'type'              => 'integer',
        'description'       => 'Post ID used to preview templates in the builder.',
        'single'            => true,
        'default'           => 0,
        'sanitize_callback' => 'absint',
        'show_in_rest'      => true,
    ]);
});

/* ======================================================
 * REGISTER ROUTES
 * ====================================================== */
add_action('rest_api_init', function () {

    // GET /infinitely-api/v1/settings
    register_rest_route(MAIN_ENDPOINT_NAME, '/settings', [
        'methods'             => 'GET',
        'callback'            => 'inf_get_settings',
        'permission_callback' => 'inf_option_permission',
    ]);

    // POST /infinitely-api/v1/settings/update
    register_rest_route(MAIN_ENDPOINT_NAME, '/settings/update', [
        'methods'             => 'POST',
        'callback'            => 'inf_update_settings',
        'permission_callback' => 'inf_option_permission',
        'args'                => [
            'settings' => [
                'required' => true,
            ],
        ],
    ]);
});

/* ======================================================
 * GET SETTINGS
 * ====================================================== */
function inf_get_settings()
{
    $map      = inf_settings_map();
    $settings = [];

    foreach ($map as $rest_key => $option_name) {
        $value = get_option($option_name);

        // Normalize booleans for core flags
        if (in_array($rest_key, ['use_smilies', 'rss_use_excerpt', 'thumbnail_crop'], true)) {
            $value = (bool) $value;
        }

        // Normalize integers
        if (in_array($rest_key, [
            'default_category', 'posts_per_page', 'posts_per_rss',
            'page_on_front', 'page_for_posts',
            'thumbnail_size_w', 'thumbnail_size_h',
            'medium_size_w', 'medium_size_h',
            'large_size_w', 'large_size_h', 'start_of_week',
        ], true)) {
            $value = (int) $value;
        }

        $settings[$rest_key] = $value;
    }

    // 🔥 Custom Infinitely option
    $settings['post_for_template_preview'] = (int) get_option('post_for_template_preview', 0);

    return rest_ensure_response([
        'success'  => true,
        'settings' => $settings,
    ]);
}

/* ======================================================
 * UPDATE SETTINGS
 * POST /settings/update
 * Body: { settings: { title: "...", post_for_template_preview: 12, ... } }
 * ====================================================== */
function inf_update_settings(WP_REST_Request $request)
{
    $settings = $request->get_param('settings');

    if (is_string($settings)) {
        $settings = json_decode($settings, true);
    }

    if (!is_array($settings) || empty($settings)) {
        return new WP_Error('invalid_settings', 'settings must be an object.', ['status' => 400]);
    }

    $map     = inf_settings_map();
    $updated = [];
    $errors  = [];

    foreach ($settings as $rest_key => $value) {

        // 🔥 Custom option: post_for_template_preview
        if ($rest_key === 'post_for_template_preview') {
            $clean = absint($value);
            update_option('post_for_template_preview', $clean);
            $updated[$rest_key] = $clean;
            continue;
        }

        // Skip unknown keys
        if (!isset($map[$rest_key])) {
            continue;
        }

        $option_name = $map[$rest_key];

        // Sanitize per type
        switch ($rest_key) {
            // Emails
            case 'email':
                $value = sanitize_email($value);
                break;

            // URLs
            case 'url':
                $value = esc_url_raw($value);
                break;

            // Booleans
            case 'use_smilies':
            case 'rss_use_excerpt':
            case 'thumbnail_crop':
            case 'default_ping_status':
            case 'default_comment_status':
                $value = rest_sanitize_boolean($value) ? 1 : 0;
                if (in_array($rest_key, ['default_ping_status', 'default_comment_status'], true)) {
                    $value = rest_sanitize_boolean($value) ? 'open' : 'closed';
                }
                break;

            // Integers
            case 'default_category':
            case 'posts_per_page':
            case 'posts_per_rss':
            case 'page_on_front':
            case 'page_for_posts':
            case 'thumbnail_size_w':
            case 'thumbnail_size_h':
            case 'medium_size_w':
            case 'medium_size_h':
            case 'large_size_w':
            case 'large_size_h':
            case 'start_of_week':
                $value = absint($value);
                break;

            // Everything else → plain text
            default:
                $value = sanitize_text_field($value);
                break;
        }

        // Special: siteurl update also requires home alignment check
        $result = update_option($option_name, $value);

        if ($result) {
            $updated[$rest_key] = $value;
        } else {
            $errors[] = $rest_key;
        }
    }

    // Flush rewrite rules if permalink-related fields changed
    if (isset($settings['permalink_structure']) || isset($settings['category_base']) || isset($settings['tag_base'])) {
        flush_rewrite_rules();
    }

    return rest_ensure_response([
        'success' => empty($errors),
        'updated' => $updated,
        'failed'  => $errors,
    ]);
}