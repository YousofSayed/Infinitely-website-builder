<?php

/**
 * Temporary plugin fatal error debugger.
 */
if ( defined('WP_DEBUG') && WP_DEBUG ) {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
}

register_shutdown_function(function () {
    $error = error_get_last();

    if (!$error) {
        return;
    }

    $fatal_errors = [
        E_ERROR,
        E_PARSE,
        E_CORE_ERROR,
        E_COMPILE_ERROR,
        E_USER_ERROR,
        E_RECOVERABLE_ERROR,
    ];

    if (!in_array($error['type'], $fatal_errors, true)) {
        return;
    }

    echo '<div style="
        position:relative;
        z-index:999999;
        padding:20px;
        margin:20px;
        background:#1e1e1e;
        color:#ff7777;
        font:14px/1.6 monospace;
        white-space:pre-wrap;
        overflow-wrap:anywhere;
        border:2px solid #dc2626;
    ">';

    echo '<h2 style="color:#fff">PHP FATAL ERROR</h2>';

    echo '<strong>Message:</strong> '
        . htmlspecialchars($error['message'], ENT_QUOTES, 'UTF-8') . "\n";

    echo '<strong>File:</strong> '
        . htmlspecialchars($error['file'], ENT_QUOTES, 'UTF-8') . "\n";

    echo '<strong>Line:</strong> '
        . (int) $error['line'];

    echo '</div>';
});

/**
 * Plugin Name:  Infinitley Studio
 * Description: Infinitely Studio Builder.
 * Version: 1.3.7
 * Author: Yousof Sayed
 */

if (!defined('ABSPATH')) exit;

define('INF_PLUGIN_FILE', __FILE__);
define('INF_PLUGIN_VERSION', '1.3.7');


/**
 * Prevent WordPress canonical redirects from breaking
 * paginated Infinitely template previews.
 */
add_filter('redirect_canonical', function ($redirect_url, $requested_url) {

    if (
        isset($_GET['inf_template'], $_GET['mode']) &&
        $_GET['mode'] === 'preview' &&
        preg_match(
            '#/page/[0-9]+/?$#',
            wp_parse_url($requested_url, PHP_URL_PATH) ?? ''
        )
    ) {
        return false;
    }

    return $redirect_url;

}, 10, 2);

// 🔥 ONE-TIME DB FIX: Remove corrupted array meta that crashes PHP 8
add_action('init', function () {
    if (get_option('inf_db_fix_2026_done')) return;

    global $wpdb;
    
    // 1. Fix _wp_page_template (WP core strictly expects a string)
    $wpdb->query("
        DELETE FROM {$wpdb->postmeta} 
        WHERE meta_key = '_wp_page_template' 
        AND meta_value LIKE 'a:%'
    ");
    
    // 2. Fix other core meta keys that crash if they are arrays
    $wpdb->query("
        DELETE FROM {$wpdb->postmeta} 
        WHERE meta_key IN ('_edit_lock', '_edit_last', '_wp_old_slug') 
        AND meta_value LIKE 'a:%'
    ");

    // 3. Fix _thumbnail_id (must be integer)
    $wpdb->query("
        DELETE FROM {$wpdb->postmeta} 
        WHERE meta_key = '_thumbnail_id' 
        AND meta_value LIKE 'a:%'
    ");

    update_option('inf_db_fix_2026_done', true);
}, 1);

// 🔥 ONE-TIME DB FIX V2: Remove corrupted array meta + Flush Cache
add_action('init', function () {
    if (get_option('inf_db_fix_2026_done_v2')) return;

    global $wpdb;
    
    // 1. Fix _wp_page_template (catch both serialized 'a:%' and JSON '[%' arrays)
    $wpdb->query("
        DELETE FROM {$wpdb->postmeta} 
        WHERE meta_key = '_wp_page_template' 
        AND (meta_value LIKE 'a:%' OR meta_value LIKE '[%')
    ");
    
    // 2. Fix other core meta keys that crash if they are arrays
    $wpdb->query("
        DELETE FROM {$wpdb->postmeta} 
        WHERE meta_key IN ('_edit_lock', '_edit_last', '_wp_old_slug') 
        AND (meta_value LIKE 'a:%' OR meta_value LIKE '[%')
    ");

    // 3. Fix _thumbnail_id (must be integer)
    $wpdb->query("
        DELETE FROM {$wpdb->postmeta} 
        WHERE meta_key = '_thumbnail_id' 
        AND (meta_value LIKE 'a:%' OR meta_value LIKE '[%')
    ");

    // 🔥 CRITICAL: Flush the object cache so WP drops the corrupted array from memory
    wp_cache_flush();

    update_option('inf_db_fix_2026_done_v2', true);
}, 1);

// 🔥 ONE-TIME DB NUKE: Flatten inf_template_type to strict strings
add_action('init', function () {
    if (get_option('inf_fix_template_type_array_done')) return;

    global $wpdb;
    
    $metas = $wpdb->get_results("SELECT meta_id, meta_value FROM {$wpdb->postmeta} WHERE meta_key = 'inf_template_type'");
    
    foreach ($metas as $meta) {
        $val = maybe_unserialize($meta->meta_value);
        
        // If it's an array, extract the first actual string we can find
        if (is_array($val)) {
            $clean_val = '';
            array_walk_recursive($val, function($item) use (&$clean_val) {
                if (is_string($item) && $clean_val === '') {
                    $clean_val = $item;
                }
            });
            
            // Overwrite the DB row with the clean string
            $wpdb->update(
                $wpdb->postmeta,
                ['meta_value' => $clean_val],
                ['meta_id' => $meta->meta_id]
            );
        }
    }
    
    // 🔥 CRITICAL: Flush cache so WP forget the old arrays
    wp_cache_flush();
    update_option('inf_fix_template_type_array_done', true);
}, 1);

// 🔥 ONE-TIME DB FIX: Flatten inf-symbol-id to strict strings
add_action('init', function () {
    if (get_option('inf_fix_symbol_id_array_done_v4')) return;

    global $wpdb;
    
    $metas = $wpdb->get_results("
        SELECT meta_id, meta_value 
        FROM {$wpdb->postmeta} 
        WHERE meta_key = 'inf-symbol-id'
    ");
    
    foreach ($metas as $meta) {
        $val = maybe_unserialize($meta->meta_value);
        
        if (is_array($val)) {
            $flat = '';
            array_walk_recursive($val, function($item) use (&$flat) {
                if (is_string($item) && $flat === '') $flat = $item;
            });
            
            if ($flat !== '') {
                $wpdb->update(
                    $wpdb->postmeta,
                    ['meta_value' => $flat],
                    ['meta_id' => $meta->meta_id]
                );
            }
        }
    }
    
    wp_cache_flush();
    update_option('inf_fix_symbol_id_array_done_v4', true);
}, 1);

// 🔥 ONE-TIME DB FIX: Unwrap inf_meta from numeric arrays
add_action('init', function () {
    if (get_option('inf_fix_inf_meta_array_wrap_done_v2')) return;

    global $wpdb;
    
    $metas = $wpdb->get_results("
        SELECT post_id, meta_value 
        FROM {$wpdb->postmeta} 
        WHERE meta_key = 'inf_meta'
    ");
    
    foreach ($metas as $meta) {
        $val = maybe_unserialize($meta->meta_value);
        
        // Decode if it's a JSON string
        if (is_string($val)) {
            $decoded = json_decode($val, true);
            if (is_array($decoded)) $val = $decoded;
        }
        
        // 🔥 If it's wrapped like [ 0 => { saved: ..., before_save: ... } ], unwrap it
        if (is_array($val) && isset($val[0]) && is_array($val[0]) && !isset($val['saved']) && !isset($val['before_save'])) {
            $clean_val = $val[0];
            
            if (!is_array($clean_val)) $clean_val = [];
            $clean_val['saved'] = $clean_val['saved'] ?? [];
            $clean_val['before_save'] = $clean_val['before_save'] ?? [];
            
            // Overwrite DB with the clean unwrapped object
            update_post_meta($meta->post_id, 'inf_meta', $clean_val);
        }
    }
    
    wp_cache_flush();
    update_option('inf_fix_inf_meta_array_wrap_done_v2', true);
}, 1);

require_once __DIR__ . '/constants.php';
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/font-compat.php';
require_once __DIR__ . '/tokens.php';
require_once __DIR__ . '/enqueue_project_scripts.php';
require_once __DIR__ . '/reload.php';
require_once __DIR__ . '/CPTs.php';
require_once __DIR__ . '/rest/rest.php';
require_once __DIR__ . '/inf_template.php';
require_once __DIR__ . '/custom_meta.php';
require_once __DIR__ . '/title.php';
require_once __DIR__ . '/init_themes.php';
require_once __DIR__ . '/send_headers.php';

// var_dump('helloooo');
define( 'MY_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'MY_PLUGIN_URL', plugin_dir_url( __FILE__ ) );


// add_action('init', function () {
//     // var_dump('plugin loaded');
//     if (inf_is_woocommerce_active()) {
//         require_once __DIR__ . '/add-ones/woocommerce/woocommerce.php';
//     }
// });

require_once __DIR__ . '/init_add_ones.php';
require_once __DIR__ . '/render.php';

// 1. Ensure permalinks are set to post_name on activation
function wp_infinitley_set_permalinks()
{
    $current_structure = get_option('permalink_structure');
    if ($current_structure !== '/%postname%/') {
        update_option('permalink_structure', '/%postname%/');
        flush_rewrite_rules();
    }
}
register_activation_hook(__FILE__, 'wp_infinitley_set_permalinks');


/**
 * Permissions
 */
function inf_option_permission()
{
    return current_user_can('manage_options') && inf_query_permission(null);
}








