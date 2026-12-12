<?php

//================Custom_post_types===================
add_action('init', function () {

    // Shared args for headless REST-only CPTs
    $cpt_args = [
        'public'             => true,       // Required for REST API
        'show_ui'            => false,      // ❌ No admin UI
        'show_in_menu'       => false,
        'show_in_nav_menus'  => false,
        'show_in_admin_bar'  => false,
        'capability_type'    => 'post',
        'supports'           => ['title', 'editor', 'custom-fields'],
        'has_archive'        => false,
        'rewrite'            => false,      // Optional: no permalink needed
        'rest_base'          => '',         // We'll set per CPT
        'show_in_rest'       => true,       // ✅ REST API enabled
        'rest_controller_class' => 'WP_REST_Posts_Controller',
    ];

    // 1️⃣ inf_symbols CPT
    register_post_type('inf_symbols', array_merge($cpt_args, [
        'rest_base' => 'inf_symbols',
        'labels'    => [
            'name' => 'Inf Symbols',
            'singular_name' => 'Inf Symbol',
        ],
        'supports' => [
            'title',
            'editor',
            'thumbnail',
        ],
    ]));

    // 2️⃣ inf_blocks CPT
    register_post_type('inf_blocks', array_merge($cpt_args, [
        'rest_base' => 'inf_blocks',
        'labels'    => [
            'name' => 'Inf Blocks',
            'singular_name' => 'Inf Block',
        ],
        'supports' => [
            'title',
            'editor',
            'thumbnail',
        ],
    ]));

    // 2️⃣ inf_motions CPT
    register_post_type('inf_motions', array_merge($cpt_args, [
        'rest_base' => 'inf_motions',
        'labels'    => [
            'name' => 'Inf Motions',
            'singular_name' => 'Inf Motion',
        ],
    ]));

    // 3️⃣ inf_snippets CPT — code snippets (PHP eval)
    register_post_type('inf_snippets', array_merge($cpt_args, [
        'rest_base' => 'inf_snippets',
        'labels'    => [
            'name'          => 'Inf Snippets',
            'singular_name' => 'Inf Snippet',
        ],
        'supports'  => ['title', 'custom-fields'],
    ]));
});
