<?php
if (!defined('INF_SPLINE_VIEWER_URL')) {
    define('INF_SPLINE_VIEWER_URL', 'https://cdn.spline.design/@splinetool/viewer@2.0.218/build/spline-viewer.js');
}

/**
 * Older projects stored a locally uploaded `spline-js.js` bundle. That bundle
 * pins @splinetool/runtime 1.10.27 (scene schema 116) and dynamically imports
 * sibling files such as process.js, which are not always published with it.
 * Canonicalize those saved entries to the versioned CDN module at render time
 * so existing sites are repaired without rewriting stored project data.
 */
if (!function_exists('inf_is_spline_viewer_script')) {
    function inf_is_spline_viewer_script($script)
    {
        if (!is_array($script)) return false;

        $slug = strtolower((string) ($script['slug'] ?? ''));
        $name = strtolower((string) ($script['name'] ?? ''));
        $url  = strtolower((string) ($script['source_url'] ?? ($script['fileUrl'] ?? '')));

        return $slug === 'spline.js'
            || $name === 'spline.js'
            || strpos($url, 'spline-js.js') !== false
            || strpos($url, '@splinetool/viewer') !== false;
    }
}

if (!function_exists('inf_normalize_spline_viewer_script')) {
    function inf_normalize_spline_viewer_script($script)
    {
        if (!inf_is_spline_viewer_script($script)) return $script;

        $url = strtolower((string) ($script['source_url'] ?? ($script['fileUrl'] ?? '')));
        $is_stale = strpos($url, 'spline-js.js') !== false
            || (strpos($url, '@splinetool/viewer') !== false
                && strpos($url, strtolower(INF_SPLINE_VIEWER_URL)) === false);

        if ($is_stale) {
            $script['source_url'] = INF_SPLINE_VIEWER_URL;
            $script['fileUrl'] = INF_SPLINE_VIEWER_URL;
            $script['isCDN'] = true;
        }

        if (!isset($script['attributes']) || !is_array($script['attributes'])) {
            $script['attributes'] = [];
        }
        $script['attributes']['type'] = 'module';

        return $script;
    }
}

/**
 * Infinitely assets are project-wide, but they must only be printed on pages
 * that Infinitely actually renders/manages. Loading them on ordinary theme or
 * Elementor pages leaks global CSS, fonts and scripts into unrelated output.
 */
if (!function_exists('inf_builder_payload_has_content')) {
    function inf_builder_payload_has_content($payload)
    {
        if (!is_array($payload)) {
            return false;
        }

        foreach (['html', 'css', 'js', 'tailwind_css'] as $key) {
            $value = $payload[$key] ?? '';

            if (is_array($value)) {
                if (!empty($value)) {
                    return true;
                }
            } elseif (is_string($value) && trim($value) !== '') {
                return true;
            }
        }

        if (!empty($payload['bodyAttributes']) && is_array($payload['bodyAttributes'])) {
            return true;
        }

        return !empty($payload['helmet']) && is_array($payload['helmet']);
    }
}

if (!function_exists('inf_builder_meta_has_content')) {
    function inf_builder_meta_has_content($meta, $state = 'saved')
    {
        $meta = maybe_unserialize($meta);
        if (!is_array($meta)) {
            return false;
        }

        $payloads = [];
        if ($state && isset($meta[$state])) {
            $payloads[] = $meta[$state];
        } else {
            foreach (['saved', 'before_save'] as $fallback_state) {
                if (isset($meta[$fallback_state])) {
                    $payloads[] = $meta[$fallback_state];
                }
            }
        }

        // Legacy projects stored the state payload directly in `inf_meta`.
        $payloads[] = $meta;

        foreach ($payloads as $payload) {
            if (inf_builder_payload_has_content($payload)) {
                return true;
            }
        }

        return false;
    }
}

if (!function_exists('inf_should_load_project_assets')) {
    function inf_should_load_project_assets()
    {
        static $should_load = null;
        if ($should_load !== null) {
            return $should_load;
        }

        // Admin/REST requests keep their historical behaviour; this gate is for
        // front-end document output only.
        if (is_admin() || (defined('REST_REQUEST') && REST_REQUEST)) {
            return $should_load = true;
        }

        if (
            (function_exists('is_preview_mode') && is_preview_mode())
            || isset($_GET['inf_template'])
            || (function_exists('inf_get_dev_mode_state') && inf_get_dev_mode_state())
        ) {
            return $should_load = true;
        }

        $state = function_exists('inf_get_render_state')
            ? inf_get_render_state()
            : 'saved';

        $object = function_exists('get_queried_object') ? get_queried_object() : null;

        if ($object instanceof WP_Post) {
            if ($object->post_type === 'inf_template') {
                return $should_load = true;
            }

            if (inf_builder_meta_has_content(get_post_meta($object->ID, 'inf_meta', true), $state)) {
                return $should_load = true;
            }
        }

        if (function_exists('inf_get_current_template')) {
            $template = inf_get_current_template();

            if (
                $template instanceof WP_Post
                && inf_builder_meta_has_content(get_post_meta($template->ID, 'inf_meta', true), $state)
            ) {
                return $should_load = true;
            }
        }

        return $should_load = false;
    }
}

if (!function_exists('inf_normalize_asset_source')) {
    function inf_normalize_asset_source($url)
    {
        $url = trim((string) $url);
        if ($url === '') {
            return '';
        }

        $parts = wp_parse_url($url);
        if (!is_array($parts)) {
            return '';
        }

        $source = ''
            . (!empty($parts['scheme']) ? strtolower($parts['scheme']) . '://' : '')
            . strtolower($parts['host'] ?? '')
            . ($parts['path'] ?? '');

        return rtrim($source, '/');
    }
}

if (!function_exists('inf_managed_asset_handles')) {
    function inf_managed_asset_handles()
    {
        static $handles = null;
        if (is_array($handles)) {
            return $handles;
        }

        $handles = [
            'inf-builder',
            'inf-hmr',
            'inf-fonts',
            'inf-fonts-inline-css',
            'inf-global-css',
            'inf-global-css-inline',
            'inf-global-css-inline-inline-css',
            'inf-global-js',
            'inf-all-styles-css',
            'inf-all-header-scripts-js',
            'inf-all-footer-scripts-js',
            'spline-viewer',
        ];

        $project = get_option('inf_config');
        if (!is_array($project)) {
            return $handles = array_values(array_unique(array_filter($handles)));
        }

        $tailwind = !empty($project['projectSetting']['enable_tailwind']);

        foreach (($project['mainEditorStyles'] ?? []) as $style) {
            if (!empty($style['slug'])) {
                $handles[] = 'inf-style-' . $style['slug'] . ($tailwind ? '1' : '');
            }
        }

        foreach (['cssLibs', 'jsFooterLibs', 'jsHeaderLibs'] as $library_key) {
            foreach (($project[$library_key] ?? []) as $library) {
                if (!empty($library['name'])) {
                    $handles[] = $library['name'];
                }
            }
        }

        foreach (['header', 'footer'] as $position) {
            foreach (($project['mainEditorScripts'][$position] ?? []) as $script) {
                if (isset($script['id'], $script['slug'])) {
                    $handles[] = 'inf-' . $position . '-' . $script['id'] . '-' . $script['slug'];
                }
            }
        }

        return $handles = array_values(array_unique(array_filter($handles)));
    }
}

if (!function_exists('inf_managed_asset_sources')) {
    function inf_managed_asset_sources()
    {
        static $sources = null;
        if (is_array($sources)) {
            return $sources;
        }

        $sources = [];
        $add_source = static function ($url) use (&$sources) {
            $normalized = inf_normalize_asset_source($url);
            if ($normalized !== '') {
                $sources[] = $normalized;
            }
        };

        $add_source(get_infinitely_url('js/builder.js'));
        $add_source(get_infinitely_url('js/hmr.js'));
        $add_source(INF_SPLINE_VIEWER_URL);

        $project = get_option('inf_config');
        if (is_array($project)) {
            $collect = static function ($item) use ($add_source) {
                if (!is_array($item)) {
                    return;
                }
                foreach (['source_url', 'fileUrl', 'url'] as $key) {
                    if (!empty($item[$key])) {
                        $add_source($item[$key]);
                    }
                }
            };

            foreach (['mainEditorStyles', 'globalCss', 'cssLibs', 'all'] as $key) {
                $collect($project[$key] ?? null);
            }
            foreach (['footer', 'header'] as $position) {
                $collect($project['all']['js'][$position] ?? null);
            }
            foreach (['jsFooterLibs', 'jsHeaderLibs', 'mainEditorScripts'] as $key) {
                $value = $project[$key] ?? null;
                if (!is_array($value)) {
                    continue;
                }
                foreach ($value as $item) {
                    if (is_array($item)) {
                        $collect($item);
                    }
                }
            }
            $collect($project['globalJs'] ?? null);
            $collect($project['fonts'] ?? null);
        }

        return $sources = array_values(array_unique(array_filter($sources)));
    }
}

if (!function_exists('inf_filter_unmanaged_asset_handles')) {
    function inf_filter_unmanaged_asset_handles($handles, $type = 'styles')
    {
        if (!is_array($handles) || inf_should_load_project_assets()) {
            return $handles;
        }

        $known_handles = inf_managed_asset_handles();
        $known_sources = inf_managed_asset_sources();
        $registry = $type === 'scripts' ? wp_scripts() : wp_styles();

        $filtered = [];
        foreach ($handles as $handle) {
            $lower_handle = strtolower((string) $handle);
            $remove = strpos($lower_handle, 'inf-') === 0
                || strpos($lower_handle, 'inf_') === 0
                || in_array($handle, $known_handles, true);

            if (!$remove && $registry && !empty($registry->registered[$handle]->src)) {
                $source = inf_normalize_asset_source($registry->registered[$handle]->src);
                if ($source !== '' && in_array($source, $known_sources, true)) {
                    $remove = true;
                }
            }

            if (!$remove) {
                $filtered[] = $handle;
            }
        }

        return $filtered;
    }
}

function enqueue_project_scripts($save_state = 'saved')
{
    // Last line of defence: never print an Infinitely-managed handle on a page
    // that is not managed by Infinitely, even if it was queued elsewhere.
    add_filter('print_styles_array', function ($handles) {
        return inf_filter_unmanaged_asset_handles($handles, 'styles');
    }, PHP_INT_MAX);
    add_filter('print_scripts_array', function ($handles) {
        return inf_filter_unmanaged_asset_handles($handles, 'scripts');
    }, PHP_INT_MAX);

    // Inject GrapesJS CSS/JS safely
    add_action('wp_head', function () {
        if (!inf_should_load_project_assets()) {
            return;
        }
        global $post;


        if_template_with_post(function ($template, $post) {
            $template_meta = get_post_meta($template->ID, 'inf_meta', true);
            $post_meta = get_post_meta($post->ID, 'inf_meta', true);
            inf_render_page_data($template_meta, $post_meta);
        });

        if_post_only(function ($post) {
            $save_state = inf_get_render_state();
            $post_meta = get_post_meta($post->ID, 'inf_meta', true);

            if ($save_state == 'before_save' && inf_get_dev_mode_state() && $post->post_type !== 'inf_template') {
                inf_render_page_data([], $post_meta);
            } else if ($post->post_type === 'inf_template') {
                $preview_post = inf_get_preview_post($post) ?? null;
                $prview_post_meta = isset($preview_post) ? get_post_meta($preview_post->ID, 'inf_meta', true) : null;
                inf_render_page_data($post_meta, $prview_post_meta ?? []);
            }
        });

        // if_template_only(function ($post) {
        //     // $save_state = inf_get_render_state();
        //     $post_meta = get_post_meta($post->ID, 'inf_meta', true);

        //     inf_render_page_data([], $post_meta);
        // });
    }, 999);

    add_filter('script_loader_tag', function ($tag, $handle, $src) {
        global $inf_script_attributes;

        if (empty($inf_script_attributes[$handle])) {
            return $tag;
        }

        $attributes = '';
        foreach ($inf_script_attributes[$handle] as $key => $value) {
            if ($value === true) {
                $attributes .= ' ' . esc_attr($key);
            } else {
                $attributes .= ' ' . esc_attr($key) . '="' . esc_attr($value) . '"';
            }
        }

        return '<script src="' . esc_url($src) . '"' . $attributes . '></script>';
    }, 10, 3);

    add_action('wp_enqueue_scripts', function () {
        if (!inf_should_load_project_assets()) {
            return;
        }

        $project = get_option('inf_config');
        if (!$project) return;

        $projectSetting = !($project['projectSetting']['disable_gsap_core'] ?? null);
        $enable_tailwind = ($project['projectSetting']['enable_tailwind'] ?? null);

        // 🔥 CACHE BUSTING LOGIC
        $current_save_state = inf_get_render_state();
        $is_preview = function_exists('is_preview_mode') && is_preview_mode();
        $is_dev_state = $is_preview || ($current_save_state === 'before_save');

        // In dev/preview mode: use current timestamp to bust cache.
        // In production: use a fixed version so the browser caches assets properly.
        $ver = $is_dev_state
            ? time()
            : (defined('INF_PLUGIN_VERSION') ? INF_PLUGIN_VERSION : '1.3.1');

        // === Footer JS Libs ===
        if (!empty($project['jsFooterLibs']) && is_array($project['jsFooterLibs']) && !$project['projectSetting']['grap_all_footer_scripts_in_single_file']) {
            foreach ($project['jsFooterLibs'] as $js_footer_lib) {
                if (empty($js_footer_lib)) continue;
                $js_footer_lib = inf_normalize_spline_viewer_script($js_footer_lib);
                $strategy = '';
                if (!empty($js_footer_lib['defer'])) $strategy = 'defer';
                elseif (!empty($js_footer_lib['async'])) $strategy = 'async';

                $url = $js_footer_lib['isCDN'] ? esc_url($js_footer_lib['fileUrl']) : esc_url($js_footer_lib['source_url']);

                wp_enqueue_script(
                    $js_footer_lib['name'],
                    $url,
                    [],
                    $ver, // 🔥 Dynamic Version
                    [
                        'strategy'  => $strategy,
                        'in_footer' => true,
                    ]
                );
            }
        }


        if ($project['projectSetting']['grap_all_footer_scripts_in_single_file'] && !empty($project['all']['js']['footer'])) {
            $url = esc_url($project['all']['js']['footer']['source_url']);
            wp_enqueue_script(
                'inf-all-footer-scripts-js',
                $url,
                [],
                $ver, // 🔥 Dynamic Version
                [
                    'in_footer' => true,
                ]
            );
        }

        // === Main Header Scripts ===
        if (!empty($project['mainEditorScripts']['header'])) {
            foreach ($project['mainEditorScripts']['header'] as $script) {
                if (empty($script)) continue;
                $script = inf_normalize_spline_viewer_script($script);
                $handle = 'inf-header-' . $script['id'] . '-' . $script['slug'];

                wp_enqueue_script(
                    $handle,
                    esc_url($script['source_url']),
                    [],
                    $ver, // 🔥 Dynamic Version
                    false
                );

                global $inf_script_attributes;
                if (isset($script['attributes']) && is_array($script['attributes'])) {
                    $inf_script_attributes[$handle] = $script['attributes'];
                }
            }
        }

        // === Builder Scripts ===
        wp_enqueue_script('inf-builder', get_infinitely_url('js/builder.js'), [], $ver, true);
        if (is_preview_mode()) {
            wp_enqueue_script('inf-hmr', get_infinitely_url('js/hmr.js'), [], $ver, true);

            // The builder preview iframe must match a real mobile viewport.
            // Chromium reserves a classic iframe scrollbar gutter, which makes
            // the page (and sticky header) render narrower than the selected
            // device width. Hide the scrollbar visually without disabling
            // scrolling, so the gutter disappears and scrolling still works.
            $preview_scrollbar_css = <<<'CSS'
html {
    scrollbar-width: none;
    -ms-overflow-style: none;
}
html::-webkit-scrollbar,
body::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
}
CSS;
            wp_register_style('inf-preview-scrollbar', false, [], $ver);
            wp_enqueue_style('inf-preview-scrollbar');
            wp_add_inline_style('inf-preview-scrollbar', $preview_scrollbar_css);
        }

        $api_settings = [
            // ── CORE (always present) ──
            'nonce'           => wp_create_nonce('wp_rest'),
            'restUrl'         => rest_url(),
            'queryUrl'        => rest_url() . MAIN_ENDPOINT_NAME . '/query',
            'queryMethod'     => 'POST',
            'apiBase'         => rest_url() . MAIN_ENDPOINT_NAME,

            // ── Other plugin endpoints ──
            // 'tokensUrl'       => rest_url() . MAIN_ENDPOINT_NAME . '/get-tokens',
            // 'renderTokensUrl' => rest_url() . MAIN_ENDPOINT_NAME . '/render-tokens',
            // 'assetUrl'        => rest_url() . MAIN_ENDPOINT_NAME . '/asset',

            // ── Site misc ──
            'ajaxUrl'         => admin_url('admin-ajax.php'),
            'homeUrl'         => home_url(),
            'isLoggedIn'      => is_user_logged_in(),
        ];

        // 🔥 Only add WooCommerce keys when WooCommerce is active
        if (function_exists('inf_is_woocommerce_active') && inf_is_woocommerce_active()) {
            $api_settings['cartUrl']     = rest_url() . MAIN_ENDPOINT_NAME . '/cart';
            $api_settings['cartAddUrl']  = rest_url() . MAIN_ENDPOINT_NAME . '/cart/add';
            $api_settings['cartEnabled'] = true;
            $api_settings['currency']    = function_exists('get_woocommerce_currency_symbol')
                ? get_woocommerce_currency_symbol()
                : '$';
        }

        wp_localize_script('inf-builder', 'wpApiSettings', $api_settings);

        // === Footer Scripts ===
        if (!empty($project['mainEditorScripts']['footer'])) {
            $prev_handle = null;
            foreach ($project['mainEditorScripts']['footer'] as $index => $script) {
                if (empty($script)) continue;
                $script = inf_normalize_spline_viewer_script($script);
                // if (str_starts_with($script['slug'], 'initpvue-js')) continue; // Skip p-vue-js if tailwind is disabled
                $handle = 'inf-footer-' . $script['id'] . '-' . $script['slug'];

                if (strtolower($script['slug']) === "p-vue-js" && !empty($project['globalJs'])) {
                    $js = $project['globalJs'];
                    if (is_array($js) && isset($js['source_url'])) {
                        wp_enqueue_script('inf-global-js', esc_url($js['source_url']), $prev_handle ? [$prev_handle] : [], $ver, true);
                        $prev_handle = 'inf-global-js';
                    } elseif (is_string($js)) {
                        wp_add_inline_script($handle, $js, 'before');
                    }
                }

                wp_enqueue_script(
                    $handle,
                    esc_url($script['source_url']),
                    $prev_handle ? [$prev_handle] : [],
                    $ver, // 🔥 Dynamic Version
                    true
                );

                if (strtolower($script['slug']) === "p-vue-js") {
                    $handler = function ($template) use ($script, $handle, $projectSetting) {
                        $template_meta = get_post_meta($template->ID, 'inf_meta', true);
                        $state = inf_get_render_state();
                        if (empty($template_meta[$state])) return;

                        $motions = implode("\n", inf_motions_registry());
                        $js = "\n" . ($template_meta[$state]['js'] ?? '');

                        if ($projectSetting && $motions) {
                            wp_add_inline_script($handle, $motions, 'before');
                        }

                        if ($js) {
                            wp_add_inline_script($handle, $js, 'before');
                        }
                    };

                    if_template_only($handler);
                    if_post_only($handler);

                    if_template_with_post(function ($template, $post) use ($script, $handle, $projectSetting) {
                        $template_meta = get_post_meta($template->ID, 'inf_meta', true);
                        $post_meta = get_post_meta($post->ID, 'inf_meta', true);

                        $state = inf_get_render_state();
                        $template_js = $template_meta[$state]['js'] ?? '';
                        $post_js = $post_meta[$state]['js'] ?? '';
                        $motions = implode("\n", inf_motions_registry());
                        $js = "\n" . $template_js . "\n" . $post_js . "\n";

                        if ($projectSetting && $motions) {
                            wp_add_inline_script($handle, $motions, 'before');
                        }
                        if ($js) {
                            wp_add_inline_script($handle, $js, 'before');
                        }
                    });
                }

                global $inf_script_attributes;
                if (isset($script['attributes']) && is_array($script['attributes'])) {
                    $inf_script_attributes[$handle] = $script['attributes'];
                }

                $prev_handle = $handle;
            }
        }
    });

    add_action('wp_enqueue_scripts', function () {
        if (!inf_should_load_project_assets()) {
            return;
        }

        $project = get_option('inf_config');
        // var_dump($project);
        if (!$project) return;

        // 🔥 CACHE BUSTING LOGIC (Same as above)
        $current_save_state = inf_get_render_state();
        $is_preview = function_exists('is_preview_mode') && is_preview_mode();
        $is_dev_state = $is_preview || ($current_save_state === 'before_save');
        $ver = $is_dev_state
            ? time()
            : (defined('INF_PLUGIN_VERSION') ? INF_PLUGIN_VERSION : '1.3.1');
        $is_tailwind_enabled = $project['projectSetting']['enable_tailwind'] ?? false;


        // === Main Styles ===
        if (!empty($project['mainEditorStyles'])) {
            foreach ($project['mainEditorStyles'] as $style) {
                if (empty($style)) continue;
                $slug = $style['slug'];
                $is_global_rules = ($slug) === 'global-rules-css';

                if ($is_tailwind_enabled && $is_global_rules) {
                    continue;
                }

                wp_enqueue_style(
                    'inf-style-' . $style['slug'] . $is_tailwind_enabled,
                    esc_url($style['source_url']),
                    [],
                    $ver // 🔥 Dynamic Version
                );
            }
        }

        // === Fonts ===
        if (!empty($project['fonts'])) {
            $fonts_file = '';
            foreach ($project['fonts'] as $font) {
                if (empty($font)) continue;
                $fonts_file .= define_font_face($font['slug'], esc_url($font['isCDN'] ? $font['url'] : $font['source_url']));
            }

            if ($fonts_file) {
                wp_register_style('inf-fonts', false);
                wp_enqueue_style('inf-fonts');
                wp_add_inline_style('inf-fonts', $fonts_file);
            }
        }

        // === Global CSS ===
        if (!empty($project['globalCss'])) {
            $css = $project['globalCss'];
            if (is_array($css) && isset($css['source_url'])) {
                wp_enqueue_style('inf-global-css', esc_url($css['source_url']), [], $ver);
            } elseif (is_string($css)) {
                wp_add_inline_style('inf-global-css-inline', $css);
            }
        }

        // === CSS Libs ===
        if (!empty($project['cssLibs']) && is_array($project['cssLibs']) && !$project['projectSetting']['grap_all_css_libs_in_single_file']) {
            foreach ($project['cssLibs'] as $css_lib) {
                $url = $css_lib['isCDN'] ? esc_url($css_lib['fileUrl']) : esc_url($css_lib['source_url']);
                wp_enqueue_style($css_lib['name'], $url, [], $ver);
            }
        }

        if ($project['projectSetting']['grap_all_css_libs_in_single_file'] && !empty($project['all']['css'])) {
            $url = esc_url($project['all']['css']['source_url']);
            wp_enqueue_style('inf-all-styles-css', $url, [], $ver);
        }

        // === Header JS Libs ===
        if (!empty($project['jsHeaderLibs']) && is_array($project['jsHeaderLibs']) && !$project['projectSetting']['grap_all_header_scripts_in_single_file']) {
            foreach ($project['jsHeaderLibs'] as $js_header_lib) {
                $strategy = '';
                if (!empty($js_header_lib['defer'])) $strategy = 'defer';
                elseif (!empty($js_header_lib['async'])) $strategy = 'async';

                $url = $js_header_lib['isCDN'] ? esc_url($js_header_lib['fileUrl']) : esc_url($js_header_lib['source_url']);

                wp_enqueue_script(
                    $js_header_lib['name'],
                    $url,
                    [],
                    $ver, // 🔥 Dynamic Version
                    [
                        'strategy'  => $strategy,
                        'in_footer' => false,
                    ]
                );
            }
        }

        if ($project['projectSetting']['grap_all_header_scripts_in_single_file'] && !empty($project['all']['js']['header'])) {
            $url = esc_url($project['all']['js']['header']['source_url']);
            wp_enqueue_script(
                'inf-all-header-scripts-js',
                $url,
                [],
                $ver, // 🔥 Dynamic Version
                false
            );
        }
    });




    add_action('wp_head', function () {
        if (!is_preview_mode() && !inf_get_dev_mode_state()) return;
?>
        <!-- 1. Synchronous Buffer (Runs immediately, catches early logs) -->
        <script>
            (() => {
                if (window.__infinitelyEarlyConsoleHook) return;

                window.__infinitelyEarlyConsoleHook = true;
                window.__earlyLogs = [];
                window.__consoleFeedActive = false;

                const methods = [
                    "log",
                    "info",
                    "warn",
                    "error",
                    "debug",
                    "table",
                    "dir",
                    "trace",
                    "group",
                    "groupCollapsed",
                    "groupEnd",
                    "clear",
                    "count",
                    "countReset",
                    "assert",
                    "time",
                    "timeEnd",
                    "timeLog",
                ];

                for (const method of methods) {
                    const original = console[method];
                    console[method] = function(...args) {
                        // Only buffer if console-feed hasn't taken over yet
                        if (!window.__consoleFeedActive) {
                            window.__earlyLogs.push({
                                method,
                                args
                            });
                        }
                        return original.apply(console, args);
                    };
                }
            })();
        </script>

        <!-- 2. The Module (Processes buffer, then hooks future logs) -->
        <script type="module">
            import {
                Hook,
                Decode
            } from 'https://esm.sh/console-feed@latest';

            const sendToParent = (log) => {
                // const decoded = Decode(log);
                if (window.parent && window.parent !== window) {
                    // console.log('all send to parent' , log , window.parent);
                    window.parent.postMessage({
                        type: 'CONSOLE_LOG',
                        from: 'preview',
                        payload: {
                            ...log,

                        }
                    }, '*');
                }
            };

            // Hook all future logs
            Hook(window.console, (log) => sendToParent(log));

            // Replay any logs that happened before this module loaded
            if (window.__earlyLogs && window.__earlyLogs.length > 0) {
                window.__earlyLogs.forEach(entry => {
                    // Re-triggering them passes them through the new Hook
                    console[entry.method].apply(console, entry.args);
                });
                window.__earlyLogs = []; // Clear buffer
            }
        </script>
<?php
    }, 1);
}

add_action('init', function () {
    enqueue_project_scripts();
});




/**
 * Disable active WordPress theme styles on selected posts.
 *
 * Priority:
 * 1. Current post's inf_meta_disable_theme_style (if explicitly set).
 * 2. Assigned Infinitely template's inf_meta_disable_theme_style.
 *
 * Current post setting always overrides the template setting.
 *
 * Does not remove Infinitely plugin styles.
 */

add_filter(
    'print_styles_array',
    'infinitely_disable_active_theme_styles',
    PHP_INT_MAX
);

function infinitely_disable_active_theme_styles($styles)
{
    if (!is_singular()) {
        return $styles;
    }

    $post_id = get_queried_object_id();

    if (!$post_id) {
        return $styles;
    }

    $meta_key = 'inf_meta_disable_theme_style';

    /*
     * 1. Check the current post first.
     *
     * metadata_exists() is important because an explicitly
     * saved false must override a template's true value.
     */
    if (metadata_exists('post', $post_id, $meta_key)) {

        $disabled = get_post_meta(
            $post_id,
            $meta_key,
            true
        );

    } else {

        /*
         * 2. Current post has no setting.
         * Get its assigned Infinitely template.
         */
        $disabled = false;

        $template_slug = get_post_meta(
            $post_id,
            'inf_template_type',
            true
        );

        if (!empty($template_slug)) {

            $template = get_page_by_path(
                $template_slug,
                OBJECT,
                'inf_template'
            );

            if ($template instanceof WP_Post) {

                $disabled = get_post_meta(
                    $template->ID,
                    $meta_key,
                    true
                );
            }
        }

        /*
         * Fallback to the existing Infinitely template resolver
         * if no template was found through inf_template_type.
         */
        if (
            empty($template) &&
            function_exists('inf_get_current_template')
        ) {
            $template = inf_get_current_template();

            if ($template instanceof WP_Post) {

                $disabled = get_post_meta(
                    $template->ID,
                    $meta_key,
                    true
                );
            }
        }
    }

    if (!rest_sanitize_boolean($disabled)) {
        return $styles;
    }

    $wp_styles = wp_styles();

    if (empty($wp_styles->registered)) {
        return $styles;
    }

    /*
     * Explicit Hello Biz stylesheet handle.
     */
    $theme_handles = [
        'theme',
    ];

    /*
     * Active child and parent theme directories.
     */
    $theme_directories = [
        get_stylesheet_directory(),
        get_template_directory(),
    ];

    $theme_urls = [
        get_stylesheet_directory_uri(),
        get_template_directory_uri(),
    ];

    $theme_paths = [];

    foreach ($theme_directories as $directory) {

        $real_path = realpath($directory);

        if ($real_path) {
            $theme_paths[] = wp_normalize_path($real_path);
        }
    }

    $theme_url_paths = [];

    foreach ($theme_urls as $url) {

        $path = wp_parse_url($url, PHP_URL_PATH);

        if ($path) {
            $theme_url_paths[] = untrailingslashit(
                rawurldecode($path)
            ) . '/';
        }
    }

    $filtered_styles = [];

    foreach ($styles as $handle) {

        if (empty($wp_styles->registered[$handle])) {
            $filtered_styles[] = $handle;
            continue;
        }

        $registered = $wp_styles->registered[$handle];

        $remove = false;

        /*
         * 1. Explicit theme handles.
         */
        if (in_array($handle, $theme_handles, true)) {
            $remove = true;
        }

        /*
         * 2. Match stylesheet URLs inside theme directories.
         */
        if (!$remove && !empty($registered->src)) {

            $src_path = wp_parse_url(
                $registered->src,
                PHP_URL_PATH
            );

            if ($src_path) {

                $src_path = rawurldecode($src_path);

                foreach ($theme_url_paths as $theme_url_path) {

                    if (strpos($src_path, $theme_url_path) === 0) {
                        $remove = true;
                        break;
                    }
                }
            }

            /*
             * Match registered local filesystem paths.
             */
            if (
                !$remove &&
                !empty($registered->extra['path'])
            ) {

                $file_path = realpath(
                    $registered->extra['path']
                );

                if ($file_path) {

                    $file_path = wp_normalize_path($file_path);

                    foreach ($theme_paths as $theme_path) {

                        if (
                            strpos(
                                $file_path,
                                trailingslashit($theme_path)
                            ) === 0
                        ) {
                            $remove = true;
                            break;
                        }
                    }
                }
            }
        }

        /*
         * Keep everything that is not a theme stylesheet.
         */
        if (!$remove) {
            $filtered_styles[] = $handle;
        }
    }

    return $filtered_styles;
}
