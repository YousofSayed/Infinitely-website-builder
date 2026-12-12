<?php

/**
 * Add theme data attributes to <html> tag
 */
add_filter('language_attributes', function ($output) {
    $inf_config = get_option('inf_config');

    // Bail early if config doesn't exist or isn't an array
    if (empty($inf_config) || !is_array($inf_config)) {
        return $output;
    }

    $themes = $inf_config['themes'] ?? [];




    $config_themes = $themes['config'] ?? [];

    $default_theme_name = $themes['default_theme'] ?? '';
    $default_mode_name = $themes['default_mode'] ?? '';

    // Helper function to slugify strings (matches the JS slugify logic exactly)
   
    // Append data-theme attribute
    if (!empty($default_theme_name)) {
        $output .= ' data-theme="' . esc_attr($default_theme_name) . '"';
    }

    // Append data-mode attribute
    if (!empty($default_mode_name)) {
        $output .= ' data-mode="' . esc_attr($default_mode_name) . '"';
    }

    return $output;
});

/**
 * Enqueue theme stylesheets in <head>
 */
// add_action('wp_enqueue_scripts', function () {
//     $inf_config = get_option('inf_config');
//     $themes = $inf_config['themes'] ?? [];
    
//     if (empty($themes['config'])) return;
    
//     // Loop through theme configs
//     foreach ($themes['config'] as $index => $theme) {
//         $css_files = $theme['cssFiles'] ?? [];
        
//         foreach ($css_files as $file_index => $css_file) {
//             $file_url = $css_file['source_url'] ?? $css_file['url'] ?? '';
//             $file_name = $css_file['name'] ?? "theme-style-{$index}-{$file_index}";
            
//             if (!$file_url) continue;
            
//             // Sanitize handle
//             $handle = 'inf-theme-' . sanitize_title($file_name);
            
//             // Enqueue the stylesheet
//             wp_enqueue_style(
//                 $handle,
//                 esc_url($file_url),
//                 [], // No dependencies
//                 null, // No version
//                 'all' // Media type
//             );
//         }
//     }
// }, 100); // Priority 100 to load after other styles

/**
 * Alternative: Add inline styles directly to <head>
 */
add_action('wp_head', function () {
    $inf_config = get_option('inf_config');
    $themes = $inf_config['themes'] ?? [];

    if (empty($themes['wp_media_config'])) return;
    $file_url = $themes['wp_media_config']['source_url'] ?? '';

    echo '<link rel="stylesheet" id="inf-theme-' . esc_attr(sanitize_title($css_file['name'] ?? 'style')) . '-css" href="' . esc_url($file_url) . '" media="all" />' . "\n";
}, 100);
