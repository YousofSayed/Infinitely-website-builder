<?php
//=============Inf_meta=============
add_action('init', function () {



    register_post_meta('', 'inf_meta', [
        'type' => 'object',          // IMPORTANT
        'single' => true,
        'show_in_rest' => [
            'schema' => [
                'type' => 'object',
                'additionalProperties' => true, // allow any keys
            ],
        ],
        'auth_callback' => function () {
            return current_user_can('edit_posts');
        },
    ]);

    register_post_meta('', 'inf_helmet', [
        'type' => 'object',          // IMPORTANT
        'single' => true,
        'show_in_rest' => [
            'schema' => [
                'type' => 'object',
                'additionalProperties' => true, // allow any keys
            ],
        ],
        'auth_callback' => function () {
            return current_user_can('edit_posts');
        },
    ]);

    $types = array_filter(get_post_types(), function ($type) {
        if (isset(HIDDEN_POSTS[$type])) return false;
        return true;
    });

    foreach ($types as $key => $type) {
        # code...
        register_post_meta($type, 'inf_template_type', [
            'type' => 'string',          // IMPORTANT
            'single' => true,
            'show_in_rest' => true,
            'auth_callback' => function () {
                return current_user_can('edit_posts');
            },
        ]);
    }

    register_post_meta('inf_template', 'inf_disalbe', [
        'type' => 'boolean',          // IMPORTANT
        'single' => true,
        'show_in_rest' => true,
        'auth_callback' => function () {
            return current_user_can('edit_posts');
        },
    ]);
    
    register_post_meta('inf_template', 'inf-template-post-preview-id', [
        'type' => 'number',          // IMPORTANT
        'single' => true,
        'show_in_rest' => true,
        'auth_callback' => function () {
            return current_user_can('edit_posts');
        },
    ]);

    /* ======================================================
 * 🔥 GLOBAL SHIELD: Force inf_template_type to ALWAYS be a string
 * This intercepts ANY update_post_meta or add_post_meta call
 * across the entire plugin and prevents arrays from being saved.
 * ====================================================== */

    // 1. Intercept UPDATES
    add_filter('update_post_metadata', function ($check, $object_id, $meta_key, $meta_value, $prev_value) {
        if ($meta_key === 'inf_template_type' && is_array($meta_value)) {
            // Remove filter temporarily to prevent infinite loop
            remove_filter('update_post_metadata', __FUNCTION__, 10);

            // Force it to a strict string
            $clean_val = (string) reset($meta_value);
            update_post_meta($object_id, $meta_key, $clean_val);

            // Re-add filter
            add_filter('update_post_metadata', __FUNCTION__, 10, 5);

            return true; // Tell WordPress "I handled it, stop"
        }
        return $check;
    }, 10, 5);

    // 2. Intercept CREATIONS (add_post_meta)
    add_filter('add_post_metadata', function ($check, $object_id, $meta_key, $meta_value, $unique) {
        if ($meta_key === 'inf_template_type' && is_array($meta_value)) {
            remove_filter('add_post_metadata', __FUNCTION__, 10);

            $clean_val = (string) reset($meta_value);
            add_post_meta($object_id, $meta_key, $clean_val, $unique);

            add_filter('add_post_metadata', __FUNCTION__, 10, 5);
            return true;
        }
        return $check;
    }, 10, 5);


    /* ======================================================
 * 🔥 NUCLEAR SHIELD v2 (FIXED — no infinite recursion)
 * Uses static flags instead of remove_filter/add_filter
 * ====================================================== */

    // 1. INTERCEPT READS
    add_filter('get_post_metadata', function ($check, $object_id, $meta_key, $single) {
        static $running = false;
        if ($running) return $check;

        if ($meta_key === '_wp_page_template' && $single) {
            $running = true;
            $raw = get_metadata('post', $object_id, $meta_key, true);
            $running = false;

            if (is_array($raw)) {
                $flat = 'default';
                array_walk_recursive($raw, function ($item) use (&$flat) {
                    if (is_string($item) && $flat === 'default') $flat = $item;
                });
                return $flat;
            }
            return $raw;
        }
        return $check;
    }, 99, 4);

    // 2. INTERCEPT WRITES (update)
    add_filter('update_post_metadata', function ($check, $object_id, $meta_key, $meta_value) {
        static $running = false;
        if ($running) return $check;

        if ($meta_key === '_wp_page_template' && is_array($meta_value)) {
            $running = true;
            $flat = 'default';
            array_walk_recursive($meta_value, function ($item) use (&$flat) {
                if (is_string($item) && $flat === 'default') $flat = $item;
            });
            update_post_meta($object_id, $meta_key, $flat);
            $running = false;
            return true;
        }
        return $check;
    }, 99, 5);

    // 3. INTERCEPT WRITES (add)
    add_filter('add_post_metadata', function ($check, $object_id, $meta_key, $meta_value) {
        static $running = false;
        if ($running) return $check;

        if ($meta_key === '_wp_page_template' && is_array($meta_value)) {
            $running = true;
            $flat = 'default';
            array_walk_recursive($meta_value, function ($item) use (&$flat) {
                if (is_string($item) && $flat === 'default') $flat = $item;
            });
            add_post_meta($object_id, $meta_key, $flat, true);
            $running = false;
            return true;
        }
        return $check;
    }, 99, 5);
});
