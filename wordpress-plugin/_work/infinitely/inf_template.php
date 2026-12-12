<?php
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

    // 1️⃣ inf_template CPT
    register_post_type('inf_template', array_merge($cpt_args, [
        'rest_base' => 'inf_template',
        'labels'    => [
            'name' => 'Inf Template',
            'singular_name' => 'Inf Template',
        ],
    ]));

   

});