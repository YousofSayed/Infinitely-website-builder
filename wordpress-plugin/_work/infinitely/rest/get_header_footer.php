<?php
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/header-footer', [
        'methods' => 'GET',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'post_id' => [
                'required' => true,
                'type' => 'integer',
            ],
            'post_type' => [
                'required' => true,
                'type' => 'string',
            ],
            'save_state' => [
                'required' => true,
                'type' => 'string',
            ],
        ],
        'callback' => function (WP_REST_Request $request) {

            $post_id   = $request->get_param('post_id');
            $post_type = $request->get_param('post_type');
            $save_state = $request->get_param('save_state');
            inf_set_render_state($save_state);
            inf_enable_dev_mode_state();

            /** -----------------------------------------
             * 1. Create a FAKE main query (CRITICAL)
             * ----------------------------------------- */
            global $wp_query, $post;

            $args = [
                'post_type'      => $post_type ?: 'any',
                'posts_per_page' => 1,
            ];

            if ($post_id) {
                $args['p'] = (int) $post_id;
            }

            $wp_query = new WP_Query($args);

            if ($wp_query->have_posts()) {
                $wp_query->the_post();
            }

            /** -----------------------------------------
             * 3. Capture wp_head()
             * ----------------------------------------- */
            ob_start();
            do_action('wp_head'); // better than wp_head() in REST
            $head = ob_get_clean();



            /** -----------------------------------------
             * 5. Capture wp_footer()
             * ----------------------------------------- */
            ob_start();
            do_action('wp_footer');
            $footer = ob_get_clean();

            /** -----------------------------------------
             * 6. Reset EVERYTHING
             * ----------------------------------------- */
            wp_reset_postdata();
            wp_reset_query();
            inf_disable_dev_mode_state();

            return rest_ensure_response([
                'head'   => $head,
                'footer' => $footer,
            ]);
        },
    ]);
});
