<?php
add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/render-template', [
        'methods' => 'GET',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'template_id' => [
                'required' => true,
                'type'     => 'integer',
            ],
            'template_slug' => [
                'required' => true,
                'type'     => 'string',
            ],
            'save_state' => [
                'required' => true,
                'type'     => 'string',
            ],
        ],
        'callback' => function (WP_REST_Request $request) {

            $template_id   = $request->get_param('template_id');
            $template_slug = $request->get_param('template_slug');
            $save_state = $request->get_param('save_state') ?: null;

            /** -----------------------------------------
             * 1. Resolve template post
             * ----------------------------------------- */
            $template_post = null;

            if ($template_id) {
                $template_post = get_post((int) $template_id);
            } elseif ($template_slug) {
                $template_post = get_page_by_path(
                    $template_slug,
                    OBJECT,
                    'wp_template'
                );
            }

            if (
                !$template_post ||
                $template_post->post_type !== 'wp_template'
            ) {
                return new WP_Error(
                    'invalid_template',
                    'Template not found',
                    ['status' => 404]
                );
            }

            /** -----------------------------------------
             * 2. Load template meta
             * ----------------------------------------- */
            $template_meta = get_post_meta(
                $template_post->ID,
                'inf_meta',
                true
            );

            if (empty($template_meta[$save_state]['html'])) {
                return rest_ensure_response([
                    'success' => true,
                    'html'    => '',
                ]);
            }

            /** -----------------------------------------
             * 3. Render template ONLY (no context)
             * ----------------------------------------- */
            $template_html = inf_render_components(
                $template_meta[$save_state]['html'],
                $save_state
            );

            return rest_ensure_response([
                'success'       => true,
                'template_id'   => $template_post->ID,
                'template_slug' => $template_post->post_name,
                'html'          => $template_html,
                $save_state
            ]);
        },
    ]);


    register_rest_route(MAIN_ENDPOINT_NAME, '/render-inf-components-template-tokens', [
        'methods'             => 'GET',
        'permission_callback' => 'inf_query_permission', // adjust for auth
        'args' => [
            'post_id' => [
                'required' => true,
                'type'     => 'integer',
            ],
            'post_type' => [
                'required' => true,
                'type'     => 'string',
            ],
            'save_state' => [
                'required' => true,
                'type'     => 'string',
            ],
        ],
        'callback' => function ($request) {

            $post_id   = $request->get_param('post_id') ?: null;
            $post_type = $request->get_param('post_type') ?: null;
            $save_state = $request->get_param('save_state') ?: null;

            // Get the post
            $post = $post_id ? get_post($post_id, OBJECT, $post_type ?: 'any') : get_post();
            if (!$post) {
                return new WP_Error('invalid_post', 'Post not found', ['status' => 404]);
            }

            // Load post and template meta
            $meta = get_post_meta($post->ID, 'inf_meta', true);
            $template_post = get_page_by_path(get_page_template_slug($post), OBJECT, 'wp_template');
            $template_meta = $template_post ? get_post_meta($template_post->ID, 'inf_meta', true) : null;

            // Build context
            $context = inf_build_context($post->ID, $post_type);

            // Render post HTML
            $post_html = '';
            if (!empty($meta[$save_state]['html'])) {
                $post_html = inf_render_tokens(
                    inf_render_components($meta[$save_state]['html'], $save_state),
                    $context
                );
            }

            $context['post']->post_content = $post_html;

            // Render template HTML
            $template_html = '';
            if (!empty($template_meta[$save_state]['html'])) {
                $template_html = inf_render_tokens(
                    inf_render_components($template_meta[$save_state]['html'], $save_state),
                    $context
                );
            }

            return rest_ensure_response([
                'success'       => true,
                'post_html'     => $post_html,
                'template_html' => $template_html,
                $save_state,
            ]);
        }
    ]);

    register_rest_route(MAIN_ENDPOINT_NAME, '/render-inf-components', [
        'methods'             => 'GET',
        'permission_callback' => 'inf_query_permission', // adjust for auth
        'args' => [
            'post_id' => [
                'required' => true,
                'type'     => 'integer',
            ],
            'post_type' => [
                'required' => true,
                'type'     => 'string',
            ],
            'save_state' => [
                'required' => true,
                'type'     => 'string',
            ],
        ],
        'callback' => function ($request) {

            $post_id   = $request->get_param('post_id') ?: null;
            $post_type = $request->get_param('post_type') ?: null;
            $save_state = $request->get_param('save_state') ?: null;

            // Get the post
            $post = $post_id ? get_post($post_id, OBJECT, $post_type ?: 'any') : get_post();
            if (!$post) {
                return new WP_Error('invalid_post', 'Post not found', ['status' => 404]);
            }

            // Load post and template meta
            $meta = get_post_meta($post->ID, 'inf_meta', true);
            // $template_meta = $template_post ? get_post_meta($template_post->ID, 'inf_meta', true) : null;

            // Render post HTML
            $post_html = '';
            if (!empty($meta[$save_state]['html'])) {
                $post_html = inf_render_components($meta[$save_state]['html'], $save_state);
            }


            return rest_ensure_response([
                'success'       => true,
                'post_html'     => $post_html,
                $save_state
            ]);
        }
    ]);

    register_rest_route(MAIN_ENDPOINT_NAME, '/render-inf-components-tokens', [
        'methods'             => 'GET',
        'permission_callback' => 'inf_query_permission', // adjust for auth
        'args' => [
            'post_id' => [
                'required' => true,
                'type'     => 'integer',
            ],
            'post_type' => [
                'required' => true,
                'type'     => 'string',
            ],
            'save_state' => [
                'required' => true,
                'type'     => 'string',
            ],
        ],
        'callback' => function ($request) {

            $post_id   = $request->get_param('post_id') ?: null;
            $post_type = $request->get_param('post_type') ?: null;
            $save_state = $request->get_param('save_state') ?: null;

            // Get the post
            $post = $post_id ? get_post($post_id, OBJECT, $post_type ?: 'any') : get_post();
            if (!$post) {
                return new WP_Error('invalid_post', 'Post not found', ['status' => 404]);
            }

            // Load post and template meta
            $meta = get_post_meta($post->ID, 'inf_meta', true);
            // $template_meta = $template_post ? get_post_meta($template_post->ID, 'inf_meta', true) : null;

            // Build context
            $context = inf_build_context($post->ID, $post_type);

            // Render post HTML
            $post_html = '';
            if (!empty($meta[$save_state]['html'])) {
                $post_html = inf_render_tokens(
                    inf_render_components($meta[$save_state]['html'], $save_state),
                    $context
                );
            }


            return rest_ensure_response([
                'success'       => true,
                'post_html'     => $post_html,
                $save_state
            ]);
        }
    ]);
});
