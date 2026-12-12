<?php


/**
 * Prevent WordPress from returning 404 for paginated
 * custom post type archives handled by Infinitely templates.
 */
add_filter('pre_handle_404', function ($preempt, $query) {

    if (
        !($query instanceof WP_Query) ||
        !$query->is_main_query() ||
        !$query->is_post_type_archive() ||
        !$query->is_paged()
    ) {
        return $preempt;
    }

    $post_type = $query->get_queried_object();

    if (
        $post_type instanceof WP_Post_Type &&
        $post_type->has_archive
    ) {
        return true;
    }

    return $preempt;
}, 10, 2);


function inf_get_symbol_styles_string(array $template_meta = [], array $post_meta = []): string
{
    $save_state = inf_get_render_state();
    $symbol_ids = [];



    $extract_symbol_ids = function ($components) use (&$extract_symbol_ids, &$symbol_ids) {
        foreach ($components as $component) {
            $attrs = $component['attributes'] ?? [];

            if (!empty($attrs['inf-symbol-id'])) {
                // echo $attrs['inf-symbol-id'];
                $symbol_ids[] = $attrs['inf-symbol-id'];
            }

            if (!empty($component['components'])) {
                $extract_symbol_ids($component['components']);
            }
        }
    };
    $template_html = $template_meta[$save_state]['html'] ?? [];
    $post_html = $post_meta[$save_state]['html'] ?? [];

    $extract_symbol_ids($template_html);
    $extract_symbol_ids($post_html);

    $symbol_ids = array_unique($symbol_ids);

    if (empty($symbol_ids)) {
        return '';
    }

    $css = '';
    foreach ($symbol_ids as $symbol_id) {
        $posts = get_posts([
            'post_type'      => 'inf_symbols',
            'posts_per_page' => 1,
            'post_status'    => 'publish',
            'meta_query'     => [
                [
                    'key'     => 'inf-symbol-id',
                    'value'   => $symbol_id,
                    'compare' => '=',
                ],
            ],
            // 'no_found_rows' => true,
        ]);

        $post = $posts[0] ?? null;
        if (!$post) continue;

        $inf_meta = get_post_meta($post->ID, 'inf_meta', true);
        if (empty($inf_meta)) continue;

        $symbol_css =
            // $inf_meta['before_save']['css']
            //     ??
            $inf_meta[$save_state]['css']
            ?? $inf_meta['css']
            ?? null;

        // echo $symbol_css;
        // echo $symbol_id;

        if (empty($symbol_css)) {
            continue;
        }

        $css .= trim($symbol_css) . "\n";
    }

    if (empty($css)) {
        return '';
    }

    return "<style id='inf-symbol-styles'>\n$css</style>\n";
}

function inf_get_block_styles_string(array $template_meta = [], array $post_meta = []): string
{
    $save_state = inf_get_render_state();
    $symbol_ids = [];



    $extract_symbol_ids = function ($components) use (&$extract_symbol_ids, &$symbol_ids) {
        foreach ($components as $component) {
            $attrs = $component['attributes'] ?? [];

            if (!empty($attrs['inf-template-id'])) {
                // echo $attrs['inf-symbol-id'];
                $symbol_ids[] = $attrs['inf-template-id'];
            }

            if (!empty($component['components'])) {
                $extract_symbol_ids($component['components']);
            }
        }
    };

    $template_html = $template_meta[$save_state]['html'] ?? [];
    $post_html = $post_meta[$save_state]['html'] ?? [];

    $extract_symbol_ids($template_html);
    $extract_symbol_ids($post_html);

    $symbol_ids = array_unique($symbol_ids);

    if (empty($symbol_ids)) {
        return '';
    }

    $css = '';
    foreach ($symbol_ids as $symbol_id) {
        $posts = get_posts([
            'post_type'      => 'inf_blocks',
            'posts_per_page' => 1,
            'post_status'    => 'publish',
            'meta_query'     => [
                [
                    'key'     => 'inf-template-id',
                    'value'   => $symbol_id,
                    'compare' => '=',
                ],
            ],
            // 'no_found_rows' => true,
        ]);

        $post = $posts[0] ?? null;
        if (!$post) continue;

        $inf_meta = get_post_meta($post->ID, 'inf_meta', true);
        if (empty($inf_meta)) continue;

        $symbol_css =
            // $inf_meta['before_save']['css']
            //     ??
            $inf_meta[$save_state]['css']
            ?? $inf_meta['css']
            ?? null;

        // echo $symbol_css;
        // echo $symbol_id;

        if (empty($symbol_css)) {
            continue;
        }

        $css .= trim($symbol_css) . "\n";
    }

    if (empty($css)) {
        return '';
    }

    return "<style id='inf-symbol-styles'>\n$css</style>\n";
}

function inf_symbol_css_registry($css = null)
{
    static $styles = [];

    if ($css !== null) {
        $hash = md5($css); // prevent duplicates
        $styles[$hash] = $css;
    }

    return $styles;
}

function inf_blocks_css_registry($css = null)
{
    static $styles = [];

    if ($css !== null) {
        $hash = md5($css); // prevent duplicates
        $styles[$hash] = $css;
    }

    return $styles;
}

function inf_motions_registry($motion = null)
{
    static $styles = [];

    if ($motion !== null) {
        $hash = md5($motion); // prevent duplicates
        $styles[$hash] = $motion;
    }

    return $styles;
}


function inf_get_current_template_slug()
{
    global $_wp_current_template_id;
    // var_dump($_wp_current_template_id);
    if (! $_wp_current_template_id) return;

    $slug = str_contains($_wp_current_template_id, '//')
        ? explode('//', $_wp_current_template_id, 2)[1]
        : $_wp_current_template_id;

    return $slug;
    // var_dump($slug); // "404", "single", "page-home"
}

function inf_capture_current_template($template)
{
    // Save the resolved template file basename, e.g., "single.php", "archive.php", etc.
    $GLOBALS['inf_current_template_file'] = pathinfo($template, PATHINFO_FILENAME);
    // var_dump('path info : ', $GLOBALS['inf_current_template_file']);
    return $template;
}

// function inf_get_current_template()
// {

//     // 1. If post has custom template override (your meta)
//     global $post;
//     if (isset($post->ID)) {
//         $inf_template_slug = get_post_meta($post->ID, 'inf_template_type', true);
//         // var_dump('inf_template_type : ', $inf_template_slug);
//         if ($inf_template_slug) {
//             return get_page_by_path(is_array($inf_template_slug) ? $inf_template_slug[0] : $inf_template_slug, OBJECT, 'inf_template');
//         }
//     }

//     // 2. Otherwise get the WordPress resolved template
//     if (isset($GLOBALS['inf_current_template_file'])) {
//         // remove extension
//         $slug = pathinfo($GLOBALS['inf_current_template_file'], PATHINFO_FILENAME);
//         $template = get_page_by_path($slug, OBJECT, 'inf_template');
//         if ($template) {
//             return $template;
//         }
//     }

//     return null;
// }


// function inf_get_current_template()
// {
//     // 1. Custom post-specific override
//     if (is_singular()) {
//         $post = get_queried_object();

//         if ($post instanceof WP_Post) {
//             $slug = get_post_meta(
//                 $post->ID,
//                 'inf_template_type',
//                 true
//             );

//             if (is_array($slug)) {
//                 $slug = reset($slug);
//             }

//             if ($slug) {
//                 $template = get_page_by_path(
//                     $slug,
//                     OBJECT,
//                     'inf_template'
//                 );

//                 if ($template) {
//                     return $template;
//                 }
//             }
//         }
//     }

//     // 2. WordPress resolved template
//     $file = $GLOBALS['inf_current_template_file'] ?? '';

//     if ($file) {
//         $slug = pathinfo($file, PATHINFO_FILENAME);

//         $template = get_page_by_path(
//             $slug,
//             OBJECT,
//             'inf_template'
//         );

//         if ($template) {
//             return $template;
//         }
//     }

//     return null;
// }


/**
 * Allow Infinitely to identify the post type
 * being displayed on a tag archive.
 */
add_filter('query_vars', function ($vars) {
    $vars[] = 'inf_post_type';
    return $vars;
});

/**
 * Filter tag archive results when a post type is specified.
 */
add_action('pre_get_posts', function ($query) {
    if (
        is_admin() ||
        !$query->is_main_query() ||
        !$query->is_tag()
    ) {
        return;
    }

    $post_type = sanitize_key(
        (string) $query->get('inf_post_type')
    );

    if (!$post_type) {
        return;
    }

    // Only allow public post types registered with post_tag.
    $post_type_object = get_post_type_object($post_type);

    if (
        !$post_type_object ||
        !$post_type_object->public ||
        !is_object_in_taxonomy($post_type, 'post_tag')
    ) {
        $query->set('inf_post_type', '');
        return;
    }

    $query->set('post_type', $post_type);
});



function inf_get_current_template()
{

    $find_template = static function (array $slugs) {
        foreach (array_unique($slugs) as $slug) {
            if (!is_string($slug) || $slug === '') {
                continue;
            }

            $template = get_page_by_path(
                sanitize_title($slug),
                OBJECT,
                'inf_template'
            );

            if ($template instanceof WP_Post) {
                return $template;
            }
        }

        return null;
    };

    /*
     * Check the custom Infinitely template override.
     */
    $get_custom_template = static function ($post) use ($find_template) {
        if (!$post instanceof WP_Post) {
            return null;
        }

        $slug = get_post_meta(
            $post->ID,
            'inf_template_type',
            true
        );

        if (is_array($slug)) {
            $slug = reset($slug);
        }

        if (is_string($slug) && $slug !== '') {
            return $find_template([$slug]);
        }

        return null;
    };

    /*
     * Resolve taxonomy archive templates.
     *
     * Supports:
     * - Categories
     * - Tags
     * - Custom taxonomies
     * - Specific taxonomy terms
     * - Specific post types
     * - Generic taxonomy templates
     */
    $get_taxonomy_template = static function ($term) use ($find_template) {
        if (!$term instanceof WP_Term) {
            return null;
        }

        $taxonomy = $term->taxonomy;

        if (!taxonomy_exists($taxonomy)) {
            return null;
        }

        /*
         * Determine the template namespace.
         */
        if ($taxonomy === 'category') {
            $base = 'category';
        } elseif ($taxonomy === 'post_tag') {
            $base = 'tag';
        } else {
            $base = "taxonomy-{$taxonomy}";
        }

        $candidates = [];

        /*
         * Explicit post type context.
         *
         * Never assume a taxonomy belongs to only one post type.
         */
        $post_type = sanitize_key(
            (string) get_query_var('inf_post_type')
        );

        $valid_post_type = (
            $post_type !== '' &&
            post_type_exists($post_type) &&
            is_object_in_taxonomy($post_type, $taxonomy)
        );

        if ($valid_post_type) {
            /*
             * Specific post type + specific term.
             */
            $candidates[] = "{$base}-{$post_type}-{$term->slug}";
            $candidates[] = "{$base}-{$post_type}-{$term->term_id}";

            /*
             * All terms of this taxonomy for this post type.
             */
            $candidates[] = "{$base}-{$post_type}";
        }

        /*
         * Specific term across all post types.
         */
        $candidates[] = "{$base}-{$term->slug}";
        $candidates[] = "{$base}-{$term->term_id}";

        /*
         * Generic taxonomy template.
         */
        $candidates[] = $base;

        /*
         * General archive fallbacks.
         */
        $candidates[] = 'archive';
        $candidates[] = 'index';

        return $find_template($candidates);
    };

    $object = get_queried_object();

    /*
     * 1. Embed
     */
    if (is_embed()) {
        if ($object instanceof WP_Post) {
            $type = $object->post_type;
            $format = get_post_format($object);

            $candidates = [];

            if ($format) {
                $candidates[] = "embed-{$type}-{$format}";
            }

            $candidates[] = "embed-{$type}";
            $candidates[] = 'embed';

            return $find_template($candidates);
        }

        return $find_template(['embed']);
    }

    /*
     * 2. 404
     */
    if (is_404()) {
        return $find_template([
            '404',
            'index',
        ]);
    }

    /*
     * 3. Search
     */
    if (is_search()) {
        return $find_template([
            'search',
            'index',
        ]);
    }

    /*
     * 4. Front page
     */
    if (is_front_page()) {
        $custom = $get_custom_template($object);

        if ($custom) {
            return $custom;
        }

        $candidates = ['front-page'];

        if (is_home()) {
            $candidates = array_merge($candidates, [
                'home',
                'index',
            ]);
        } elseif (
            $object instanceof WP_Post &&
            $object->post_type === 'page'
        ) {
            $candidates = array_merge($candidates, [
                'page-' . $object->post_name,
                'page-' . $object->ID,
                'page',
                'index',
            ]);
        } else {
            $candidates = array_merge($candidates, [
                'home',
                'index',
            ]);
        }

        return $find_template($candidates);
    }

    /*
     * 5. Blog posts index
     */
    if (is_home()) {
        return $find_template([
            'home',
            'index',
        ]);
    }

    /*
     * 6. Singular requests
     */
    if (is_singular()) {
        if ($object instanceof WP_Post) {
            $custom = $get_custom_template($object);

            if ($custom) {
                return $custom;
            }

            /*
             * Privacy policy.
             */
            if (
                function_exists('is_privacy_policy') &&
                is_privacy_policy()
            ) {
                return $find_template([
                    'privacy-policy',
                    'page-' . $object->post_name,
                    'page-' . $object->ID,
                    'page',
                    'index',
                ]);
            }

            /*
             * Attachments.
             */
            if ($object->post_type === 'attachment') {
                $mime = get_post_mime_type($object);
                $parts = $mime ? explode('/', $mime) : [];

                $candidates = [];

                if (count($parts) === 2) {
                    $candidates[] = $parts[0] . '-' . $parts[1];
                    $candidates[] = $parts[1];
                    $candidates[] = $parts[0];
                }

                $candidates = array_merge($candidates, [
                    'attachment',
                    'single-attachment-' . $object->post_name,
                    'single-attachment',
                    'single',
                    'singular',
                    'index',
                ]);

                return $find_template($candidates);
            }

            /*
             * Pages.
             */
            if ($object->post_type === 'page') {
                return $find_template([
                    'page-' . $object->post_name,
                    'page-' . $object->ID,
                    'page',
                    'index',
                ]);
            }

            /*
             * Posts and custom post types.
             */
            $type = $object->post_type;

            return $find_template([
                "single-{$type}-{$object->post_name}",
                "single-{$type}",
                'single',
                'singular',
                'index',
            ]);
        }

        return $find_template([
            'singular',
            'index',
        ]);
    }

    /*
     * 7. All taxonomy archives:
     * Categories, tags and custom taxonomies.
     *
     * One shared resolver handles all of them.
     */
    if (
        is_category() ||
        is_tag() ||
        is_tax()
    ) {
        return $get_taxonomy_template($object);
    }

    /*
     * 8. Author archive
     */
    if (is_author()) {
        $author = get_queried_object();

        if ($author instanceof WP_User) {
            return $find_template([
                'author-' . $author->user_nicename,
                'author-' . $author->ID,
                'author',
                'archive',
                'index',
            ]);
        }

        return $find_template([
            'author',
            'archive',
            'index',
        ]);
    }

    /*
     * 9. Date archive
     */
    if (is_date()) {
        $candidates = [];

        if (is_day()) {
            $candidates[] = 'date-' . get_query_var('year')
                . '-' . get_query_var('monthnum')
                . '-' . get_query_var('day');
        }

        if (is_month()) {
            $candidates[] = 'date-' . get_query_var('year')
                . '-' . get_query_var('monthnum');
        }

        if (is_year()) {
            $candidates[] = 'date-' . get_query_var('year');
        }

        $candidates[] = 'date';
        $candidates[] = 'archive';
        $candidates[] = 'index';

        return $find_template($candidates);
    }

    /*
     * 10. Custom post type archive
     */
    if (is_post_type_archive()) {
        $type = get_query_var('post_type');

        if (is_array($type)) {
            $type = reset($type);
        }

        if (is_string($type) && $type !== '') {
            return $find_template([
                "archive-{$type}",
                'archive',
                'index',
            ]);
        }

        return $find_template([
            'archive',
            'index',
        ]);
    }

    /*
     * 11. Any remaining archive
     */
    if (is_archive()) {
        return $find_template([
            'archive',
            'index',
        ]);
    }

    /*
     * 12. WordPress fallback
     */
    return $find_template([
        'index',
    ]);
}



// function inf_get_current_template()
// {
//     global $post;
//     if (!$post) return null;

//     $slug = get_page_template_slug($post);

//     // 🔥 PHP 8 STRICT TYPE FIX:
//     // If the _wp_page_template meta is corrupted (saved as an array), 
//     // get_page_template_slug() returns an array, which crashes get_page_by_path().
//     if (!is_string($slug) || empty($slug) || $slug === 'default') {
//         return null;
//     }

//     $template_post = get_page_by_path($slug, OBJECT, 'inf_template');

//     return $template_post ?: null;
// }

function get_infinitely_dir($path_to)
{
    $custom_template = MY_PLUGIN_DIR . ($path_to ?? '');
    return $custom_template;
}

function get_infinitely_url($path = '')
{
    return MY_PLUGIN_URL . ltrim($path, '/');
}


function inf_fetch_current_template_rest_meta()
{
    global $_wp_current_template_id;

    if (!$_wp_current_template_id) return null;

    // Get the template object
    $template = get_block_template($_wp_current_template_id, 'wp_template');
    if (!$template) return null;

    // Use REST controller to format the response
    $controller = new WP_REST_Templates_Controller('wp_template');
    $request    = new WP_REST_Request('GET');
    $response   = $controller->prepare_item_for_response($template, $request);
    $data =  $response->get_data();
    return $data;
}


function inf_set_render_state($state)
{
    $param = isset($_GET['save_state']) ? sanitize_text_field($_GET['save_state']) : null;

    $GLOBALS['inf_render_state'] = $param ?? $state;
}


function inf_get_render_state()
{
    return $GLOBALS['inf_render_state'] ?? 'saved';
}


function inf_enable_dev_mode_state()
{
    $GLOBALS['dev_mode_state'] = true;
}

function inf_disable_dev_mode_state()
{
    $GLOBALS['dev_mode_state'] = false;
}

function inf_get_dev_mode_state()
{
    return $GLOBALS['dev_mode_state'] ?? null;
}

function inf_get_dev_mode()
{
    $param = isset($_GET['mode']) ? sanitize_text_field($_GET['mode']) : null;
    return $param;
}

function inf_deep_merge(array $old, array $new): array
{
    foreach ($new as $key => $value) {
        if (
            isset($old[$key]) &&
            is_array($old[$key]) &&
            is_array($value)
        ) {
            $old[$key] = inf_deep_merge($old[$key], $value);
        } else {
            $old[$key] = $value;
        }
    }
    return $old;
}

/**
 * For preview inf_template post type only
 * @param callable(WP_Post): mixed $callback
 */
function if_template_only(callable  $callback)
{
    global $post;
    // $template = inf_get_current_template();
    if (isset($post) && $post->post_type === 'inf_template') {
        return $callback($post);
    }
    // else {
    //     return new WP_Error('template_not_found', 'Template not found');
    // }
}

/**
 * @param callable(WP_Post): mixed $callback
 */
function if_post_only(callable  $callback)
{
    global $post;
    $g_template = inf_get_current_template();
    if ((!isset($g_template)) && isset($post)) {
        return $callback($post);
    }
    // else {
    //     return new WP_Error('template_not_found', 'Template not founded');
    // }
}

/**
 * @param callable(WP_Post , WP_Post): mixed $callback
 */
function if_template_with_post(callable  $callback)
{
    global $post;
    $template = inf_get_current_template();

    if (isset($post->ID) && $template) {
        return $callback($template, $post);
    }
    //  else {
    //     return new WP_Error('template_or_post_not_found', 'Template or post not found');
    // }
}


function inf_render_page_data($template_meta, $post_meta)
{
    global $post;

    // WordPress returns an empty string when inf_meta doesn't exist.
    // These functions expect metadata arrays.
    $template_meta = maybe_unserialize($template_meta);
    $post_meta     = maybe_unserialize($post_meta);

    $template_meta = is_array($template_meta) ? $template_meta : [];
    $post_meta     = is_array($post_meta) ? $post_meta : [];

    $template_post = inf_get_current_template();
    $save_state    = inf_get_render_state();

    // CSS
    $css = ($template_meta[$save_state]['css'] ?? '')
        . ($post_meta[$save_state]['css'] ?? '');

    $tailwind_css = ($template_meta[$save_state]['tailwind_css'] ?? '')
        . ($post_meta[$save_state]['tailwind_css'] ?? '');

    $symbols_styles = inf_get_symbol_styles_string($template_meta, $post_meta);

    if ($tailwind_css) {
        echo "<style id='inf-tailwind'>$tailwind_css</style>\n";
    }

    if ($css) {
        echo "<style id='inf-css'>$css</style>\n";
    }

    echo $symbols_styles;

    // SEO
    $template_helmet = $template_post
        ? (get_post_meta($template_post->ID, 'inf_helmet', true) ?: [])
        : [];

    $post_helmet = ($post instanceof WP_Post)
        ? (get_post_meta($post->ID, 'inf_helmet', true) ?: [])
        : [];

    if (!is_array($template_helmet)) $template_helmet = [];
    if (!is_array($post_helmet)) $post_helmet = [];

    $helmet = array_merge($template_helmet, $post_helmet);

    if (empty($helmet)) return;

    echo "\n<!-- Infinitely SEO -->\n";

    if (!empty($helmet['description'])) {
        echo '<meta name="description" content="' . esc_attr($helmet['description']) . '">' . "\n";
    }

    if (!empty($helmet['keywords'])) {
        echo '<meta name="keywords" content="' . esc_attr($helmet['keywords']) . '">' . "\n";
    }

    if (!empty($helmet['robots'])) {
        echo '<meta name="robots" content="' . esc_attr($helmet['robots']) . '">' . "\n";
    }

    if (!empty($helmet['author'])) {
        echo '<meta name="author" content="' . esc_attr($helmet['author']) . '">' . "\n";
    }

    if (empty($template_meta) && empty($post_meta)) {
        echo '<meta name="viewport" content="width=device-width, initial-scale=1">' . "\n";
    }

    if (!empty($helmet['customMetaTags'])) {
        echo $helmet['customMetaTags'] . "\n";
    }

    echo '<meta name="viewport" content="width=device-width, initial-scale=1">';
    echo "\n<!-- End Infinitely SEO -->\n";
}


function inf_is_woocommerce_active()
{
    if (class_exists('WooCommerce')) {
        return true;
    }

    if (!function_exists('is_plugin_active')) {
        require_once ABSPATH . 'wp-admin/includes/plugin.php';
    }

    if (is_multisite()) {
        return is_plugin_active_for_network('woocommerce/woocommerce.php');
    }

    return is_plugin_active('woocommerce/woocommerce.php');
}

/**
 * Check if Advanced Custom Fields (Free or Pro) is active.
 * Mirrors inf_is_woocommerce_active() pattern.
 */
function inf_is_acf_active()
{
    // ACF loaded? Both Free & Pro define the `acf` class + ACF_VERSION constant
    if (class_exists('acf') || defined('ACF_VERSION')) {
        return true;
    }

    if (!function_exists('is_plugin_active')) {
        require_once ABSPATH . 'wp-admin/includes/plugin.php';
    }

    // Free + Pro plugin base names
    $plugins = [
        'advanced-custom-fields/acf.php',     // Free
        'advanced-custom-fields-pro/acf.php', // Pro
    ];

    if (is_multisite()) {
        foreach ($plugins as $plugin) {
            if (is_plugin_active_for_network($plugin) || is_plugin_active($plugin)) {
                return true;
            }
        }
        return false;
    }

    foreach ($plugins as $plugin) {
        if (is_plugin_active($plugin)) {
            return true;
        }
    }

    return false;
}




function normalize_post($post_id)
{
    $post = $post_id ? get_post($post_id) : get_post();
    if (!$post) {
        return [];
    }

    $meta = array_map(
        fn($v) => maybe_unserialize($v[0]),
        get_post_meta($post->ID)
    );

    $tax = [];
    foreach (get_object_taxonomies($post->post_type) as $taxonomy) {
        $tax[$taxonomy] = wp_get_post_terms($post->ID, $taxonomy);
    }

    $media = [
        'thumbnail_id'  => get_post_thumbnail_id($post),
        'thumbnail_url' => get_the_post_thumbnail_url($post, 'full') ?: '',
        'attachments'   => get_attached_media('', $post),
    ];

    $result = [
        ...(array) $post,
        'id'           => $post->ID,
        'type'         => $post->post_type,
        'link'         => get_permalink($post),
        'meta'         => $meta,
        'tax'          => $tax,
        'media'        => $media,
        'author'       => get_userdata($post->post_author),
        'content'      => $post->post_content,
        'post_content' => $post->post_content,
        'helmet'       => get_post_meta($post->ID, 'inf_helmet', true) ?: [],
    ];

    // 🔥 EXTENSION POINT: Allow add-ons to inject custom data based on post type/meta
    $result = apply_filters('inf/normalize_post', $result, $post->ID, $post);

    return $result;
}

function normalize_post_for_rest_response($post)
{
    $raw_meta = get_post_meta($post->ID);
    $meta = [];

    foreach ($raw_meta as $key => $values) {
        $val = $values[0] ?? null;
        if (is_string($val)) {
            $val = maybe_unserialize($val);
        }
        if ($key === '_wp_page_template' && is_array($val)) {
            $val = is_string($val[0] ?? null) ? $val[0] : 'default';
        }
        $meta[$key] = $val;
    }
    unset($values, $value);

    $post_type_obj = get_post_type_object($post->post_type);
    $rest_base = ($post_type_obj && $post_type_obj->rest_base)
        ? $post_type_obj->rest_base
        : $post->post_type;

    $inf_meta = get_post_meta($post->ID, 'inf_meta', true);

    // 🔥 Isolated Helmet
    $helmet = get_post_meta($post->ID, 'inf_helmet', true);
    if (!is_array($helmet)) $helmet = null;

    return [
        'ID'               => $post->ID,
        'id'               => $post->ID,
        'slug'             => $post->post_name,
        'title'            => $post->post_title ?: $post->post_name,
        'post_type'        => $post->post_type,
        'status'           => $post->post_status,
        'name'             => $post->post_name,
        'type'             => $post->post_type == 'inf_template' ? 'template' : $post->post_type,
        'content'          => $post->post_content,
        'excerpt'          => $post->post_excerpt,
        'date'             => $post->post_date,
        'modified'         => $post->post_modified,
        'author'           => $post->post_author,
        'link'             => get_permalink($post->ID),
        'parent'           => $post->post_parent,
        'menu_order'       => $post->menu_order,
        'featured_image'   => get_the_post_thumbnail_url($post->ID, 'full'),
        'thumbnail_id'     => get_post_thumbnail_id($post->ID),
        'theme'            => get_post_meta($post->ID, 'theme', true),
        'inf_meta'         => $inf_meta,
        'helmet'           => $helmet, // 🔥 Isolated Helmet
        'meta'             => $meta,
        'rest_base'        => $rest_base,
    ];
}

function inf_runtime($key = null, $value = null)
{
    static $store = [];

    if ($value !== null) {
        $store[$key] = $value;
    }

    return $key ? ($store[$key] ?? null) : $store;
}

function inf_runtime_queries(?string $key = null, ?WP_Query $value = null)
{
    static $store = [];

    if ($key !== null && $value !== null) {
        $store[$key] = $value;
        return $value;
    }

    if ($key !== null) {
        return $store[$key] ?? null;
    }

    return $store;
}

function replace_double_curly_with_dollar($string)
{
    return preg_replace_callback(
        '/\{\{\s*(.*?)\s*\}\}/',
        function ($matches) {
            return '${' . $matches[1] . '}';
        },
        $string
    );
}

function inf_get_attachment_by_slug($slug)
{
    return get_posts([
        'post_type'      => 'attachment',
        'name'           => sanitize_title($slug),
        'posts_per_page' => 1,
        'post_status'    => 'inherit',
    ])[0];
}

function define_font_face($family, $url)
{
    return "
@font-face {
  font-family: '{$family}';
  src: url('{$url}');
   font-display: swap;
}
";
}

function delete_all_posts_by_post_type($post_type, $force_delete = true)
{
    if (empty($post_type)) {
        return new WP_Error('no_post_type', 'Post type is required');
    }

    $args = array(
        'post_type'      => $post_type,
        'post_status'    => 'any',
        'posts_per_page' => -1,
        'fields'         => 'ids',
    );

    $query = new WP_Query($args);

    if (empty($query->posts)) {
        return 0;
    }

    $deleted_count = 0;

    foreach ($query->posts as $post_id) {
        $result = wp_delete_post($post_id, $force_delete);
        if ($result) {
            $deleted_count++;
        }
    }

    return $deleted_count;
}

function get_symbol_by_id($symbol_id)
{
    $posts = get_posts([
        'post_type'      => 'inf_symbols',
        'posts_per_page' => 1,
        'post_status'    => 'publish',
        'meta_query'     => [
            [
                'key'     => 'inf-symbol-id',
                'value'   => $symbol_id,
                'compare' => '=',
            ],
        ],
        'no_found_rows' => true,
    ]);

    $post = $posts[0] ?? null;

    return $post;
}

function replace_normal_with_symbol($save_state_key, $inf_meta)
{
    //This is only work in rest api (for editor) and work in inf_meta before send it - implement in render.php
    $data = $inf_meta[$save_state_key] ?? null;
    if (empty($data)) return [];

    $html = $data['html'] ?? null;
    if (!is_array($html)) return;

    $handler = function ($html) use ($save_state_key, &$handler) {
        foreach ($html as $key => $value) {
            $attributes = $value['attributes'] ?? null;
            if (empty($attributes)) continue;

            $symbol_id = $attributes['inf-symbol-id'] ?? null;
            if (empty($symbol_id)) continue;

            $symbol = get_symbol_by_id($symbol_id);
            if (empty($symbol)) continue;

            $symbol_inf_meta = get_post_meta($symbol->ID, 'inf_meta', true);
            if (empty($symbol_inf_meta)) continue;

            $symbol_html_before_save = $symbol_inf_meta['before_save']['html'] ?? null;
            $symbol_html = $symbol_html_before_save ?? $symbol_inf_meta[$save_state_key]['html'] ?? null;
            if (!is_array($symbol_html)) continue;

            $html[$key] = $symbol_html[0];

            if ($symbol) continue;

            $components = $value['components'] ?? null;
            if (is_array($components)) {
                $html[$key]['components'] = $handler($components);
            }
        }

        return $html;
    };

    $html = $handler($html);

    $data['html'] = $html;

    return $data;
}

function is_preview_mode(): bool
{
    return isset($_GET['mode']) && $_GET['mode'] === 'preview';
}

/**
 * Find a suitable preview post when no preview_post_id is set on a template.
 * Maps inf_template_type to a real post type and grabs the latest published post.
 *
 * @param string $template_type e.g. "single", "page-home", "404", "product"
 * @return WP_Post|null
 */
function inf_find_preview_fallback($template_type)
{
    if (empty($template_type)) return null;

    // Map template types to post types
    $type_map = [
        'single'    => 'post',
        'page-home' => 'page',
        'page'      => 'page',
        '404'       => 'page',
        'archive'   => 'post',
        'product'   => 'product',
    ];

    $post_type = $type_map[$template_type] ?? null;

    // If template_type itself is a valid post type, use it directly
    if (!$post_type && post_type_exists($template_type)) {
        $post_type = $template_type;
    }

    if (!$post_type) return null;

    // Get the latest published post of that type
    $posts = get_posts([
        'post_type'      => $post_type,
        'post_status'    => 'publish',
        'posts_per_page' => 1,
        'orderby'        => 'date',
        'order'          => 'DESC',
    ]);

    return !empty($posts) ? $posts[0] : null;
}

/**
 * Build context for preview post using a SPECIFIC save state
 * This ensures preview posts always use 'saved' state (stable sample data)
 */
function inf_build_context_for_preview($post_id, $state = 'saved')
{
    $post = get_post($post_id);
    if (!$post) {
        return [];
    }

    // Build base context
    $context = inf_build_context($post_id);

    // 🔥 Override post content with the specified state's HTML
    $post_meta = get_post_meta($post_id, 'inf_meta', true);

    if (!empty($post_meta[$state]['html'])) {
        $post_html = inf_render_tokens(
            inf_render_components($post_meta[$state]['html'], $state),
            $context
        );

        $context['post']['post_content'] = $post_html;
        $context['post']['content']      = $post_html;
    } else {
        // No HTML in specified state, use raw post_content
        $context['post']['post_content'] = $post->post_content;
        $context['post']['content']      = $post->post_content;
    }

    return $context;
}



/**
 * Get the preview post assigned to an Infinitely template.
 *
 * Resolution:
 * 1. inf-template-post-preview-id
 * 2. inf_template_type => inf_find_preview_fallback()
 *
 * @param int|WP_Post|null $template Template ID or object.
 * @return WP_Post|null
 */
function inf_get_preview_post($template = null)
{
    if (is_null($template)) {
        $template = get_the_ID();
    }

    if ($template instanceof WP_Post) {
        $template_id = $template->ID;
    } else {
        $template_id = absint($template);
    }

    if (!$template_id) {
        return null;
    }

    $template_post = get_post($template_id);

    if (
        !$template_post ||
        $template_post->post_type !== 'inf_template'
    ) {
        return null;
    }

    // 1. Get explicitly selected preview post.
    $preview_post_id = absint(
        get_post_meta(
            $template_id,
            'inf-template-post-preview-id',
            true
        )
    );

    if ($preview_post_id) {
        $preview_post = get_post($preview_post_id);

        if (
            $preview_post &&
            $preview_post->post_status !== 'trash'
        ) {
            return $preview_post;
        }
    }

    // 2. Fallback using the template type.
    $template_type = get_post_meta(
        $template_id,
        'inf_template_type',
        true
    );

    if (
        empty($template_type) ||
        !function_exists('inf_find_preview_fallback')
    ) {
        return null;
    }

    $fallback = inf_find_preview_fallback($template_type);

    // Support either a post ID or WP_Post return value.
    if ($fallback instanceof WP_Post) {
        return $fallback;
    }

    if (is_numeric($fallback) && absint($fallback)) {
        $fallback_post = get_post(absint($fallback));

        if (
            $fallback_post &&
            $fallback_post->post_status !== 'trash'
        ) {
            return $fallback_post;
        }
    }

    return null;
}


/**
 * Get metadata from the resolved preview post.
 *
 * @param string          $meta_key   Meta key to retrieve.
 * @param int|WP_Post|null $template  Infinitely template ID or object.
 * @param bool            $single     Return one value or all values.
 * @param mixed           $default    Default if preview post/meta is unavailable.
 * @return mixed
 */
function inf_get_preview_post_meta(
    $meta_key,
    $template = null,
    $single = true,
    $default = null
) {
    if (empty($meta_key)) {
        return $default;
    }

    $preview_post = inf_get_preview_post($template);

    if (!$preview_post) {
        return $default;
    }

    if (!metadata_exists('post', $preview_post->ID, $meta_key)) {
        return $default;
    }

    return get_post_meta(
        $preview_post->ID,
        $meta_key,
        $single
    );
}



/**
 * Decode WordPress URL-encoded post slugs globally.
 *
 * Applies to normal rendering, inf-query, inf-for,
 * and any other feature using normalize_post().
 */
add_filter('inf/normalize_post', function ($post) {

    if (!is_array($post)) {
        return $post;
    }

    foreach (['post_name', 'slug'] as $key) {
        if (
            isset($post[$key]) &&
            is_string($post[$key]) &&
            strpos($post[$key], '%') !== false
        ) {
            $post[$key] = rawurldecode($post[$key]);
        }
    }

    return $post;
}, 999);
