<?php

/**
 * GET /infinitely-api/v1/get-tokens
 *
 * When editing an inf_template:
 * - post     = selected preview post
 * - template = edited inf_template
 *
 * Both use normalize_post() and all registered
 * inf/normalize_post integration filters.
 */

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/get-tokens', [
        'methods'             => 'GET',
        'callback'            => 'inf_rest_get_tokens',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'post_id' => [
                'required' => false,
                'type'     => 'integer',
            ],
            'post_type' => [
                'required' => false,
                'type'     => 'string',
            ],
            'vars' => [
                'required' => false,
                'type'     => 'string',
            ],
            'include_arrays' => [
                'required' => false,
                'type'     => 'boolean',
                'default'  => true,
            ],
            'max_leaves' => [
                'required' => false,
                'type'     => 'integer',
                'default'  => 5000,
            ],
        ],
    ]);
});


/* =========================================================
 * MAIN CALLBACK
 * ======================================================= */

function inf_rest_get_tokens(WP_REST_Request $request)
{
    $post_id        = absint($request->get_param('post_id'));
    $post_type      = $request->get_param('post_type') ?: null;
    $vars_param     = $request->get_param('vars');
    $include_arrays = (bool) $request->get_param('include_arrays');

    $max_leaves_param = $request->get_param('max_leaves');

    $max_leaves = ($max_leaves_param !== null && $max_leaves_param !== '')
        ? max(1, (int) $max_leaves_param)
        : 5000;


    /* =====================================================
     * 1. BUILD CONTEXT
     * =================================================== */

    // Detect the actual post type from WordPress.
    $requested_post = $post_id
        ? get_post($post_id)
        : null;

    if (
        $requested_post instanceof WP_Post &&
        $requested_post->post_type === 'inf_template'
    ) {

        $template = $requested_post;

        /*
         * Find the selected preview post.
         */
        $preview_post_id = absint(
            get_post_meta(
                $template->ID,
                'inf-template-post-preview-id',
                true
            )
        );

        $preview_post = $preview_post_id
            ? get_post($preview_post_id)
            : null;


        /*
         * If no valid preview is selected, use the
         * existing template-type fallback.
         */
        if (!$preview_post instanceof WP_Post) {

            $template_type = get_post_meta(
                $template->ID,
                'inf_template_type',
                true
            );

            if (function_exists('inf_find_preview_fallback')) {
                $preview_post = inf_find_preview_fallback(
                    $template_type
                );
            }
        }


        /*
         * Build the regular context using the preview post.
         */
        if ($preview_post instanceof WP_Post) {

            if (function_exists('inf_build_context_for_preview')) {

                $context = inf_build_context_for_preview(
                    $preview_post->ID,
                    'saved'
                );

            } else {

                $context = inf_build_context(
                    $preview_post->ID,
                    $preview_post->post_type
                );
            }

            /*
             * Explicitly normalize the preview post.
             * This guarantees that post contains the actual
             * preview post and all integration-filter data.
             */
            $context['post'] = normalize_post($preview_post->ID);

        } else {

            /*
             * No preview post exists.
             * Do not use the template as the post context.
             */
            $context = inf_build_context(null);
            $context['post'] = [];
        }


        /*
         * Add the edited template as a separate context group.
         */
        $context['template'] = normalize_post($template->ID);


        /*
         * Keep the global context synchronized with the
         * final context passed to the token schema generator.
         */
        global $inf_context;
        $inf_context = $context;

    } else {

        /*
         * Normal post, page, CPT, WooCommerce product, etc.
         */
        $context = inf_build_context(
            $post_id ?: null,
            $post_type
        );
    }


    /* =====================================================
     * 2. RESOLVE SCOPE VARIABLES
     * =================================================== */

    if ($vars_param) {

        $vars = is_string($vars_param)
            ? json_decode($vars_param, true)
            : $vars_param;

        if (is_array($vars)) {

            $config = get_option('inf_config', []);

            $all_queries = is_array($config)
                ? ($config['queries'] ?? [])
                : [];


            /*
             * PASS 1:
             * Resolve independent variables.
             */
            foreach ($vars as $var) {

                if (!is_array($var)) {
                    continue;
                }

                $name = $var['name'] ?? null;

                if (!$name || isset($var['source'])) {
                    continue;
                }

                $data = null;

                if (isset($var['query'])) {

                    $data = inf_resolve_query_var(
                        $var['query'],
                        $context
                    );

                } elseif (isset($var['query_id'])) {

                    $query_args = $all_queries[$var['query_id']] ?? null;

                    if ($query_args) {
                        $data = inf_resolve_query_var(
                            $query_args,
                            $context
                        );
                    }

                } elseif (isset($var['pagination_query_id'])) {

                    $query_args = $all_queries[$var['pagination_query_id']] ?? null;

                    if ($query_args) {
                        $data = inf_resolve_pagination_var($query_args);
                    }

                } elseif (isset($var['ssr_url'])) {

                    $data = inf_resolve_ssr_var($var);

                } elseif (array_key_exists('data', $var)) {

                    $data = $var['data'];
                }

                if ($data !== null) {
                    $context[$name] = $data;
                }
            }


            /*
             * PASS 2:
             * Resolve source variables and their indexes.
             */
            foreach ($vars as $var) {

                if (!is_array($var)) {
                    continue;
                }

                $name = $var['name'] ?? null;

                if (!$name || !isset($var['source'])) {
                    continue;
                }

                $data = inf_resolve_for_var(
                    $var['source'],
                    $context
                );

                if ($data !== null) {
                    $context[$name] = $data;
                }

                // Add the loop index to the token context.
                $index_name = $var['index'] ?? null;

                if (
                    is_string($index_name) &&
                    preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $index_name)
                ) {
                    $context[$index_name] = 0;
                }
            }
        }
    }


    /* =====================================================
     * 3. GENERATE TOKEN SCHEMA
     * =================================================== */

    $groups = inf_get_tokens_schema($context, [
        'include_arrays' => $include_arrays,
        'max_leaves'     => $max_leaves,
    ]);

    return rest_ensure_response([
        'success' => true,
        'post_id' => $post_id,
        'groups'  => $groups,
    ]);
}


/* =========================================================
 * SCOPE RESOLVERS
 * ======================================================= */


/**
 * Type 1: Execute WP_Query and return normalized first result.
 */
function inf_resolve_query_var($query_args, $context)
{
    $clean_args = $query_args;

    unset(
        $clean_args['inf_query_name'],
        $clean_args['inf_query_id']
    );

    $args = wp_parse_args($clean_args, [
        'posts_per_page' => 1,
        'post_status'    => 'publish',
    ]);

    $query = new WP_Query($args);

    if ($query->have_posts()) {

        $post = $query->posts[0];

        if (function_exists('normalize_post')) {

            $result = normalize_post($post->ID);

        } else {

            $result = [
                'id'            => $post->ID,
                'post_title'    => $post->post_title,
                'post_content'  => $post->post_content,
                'post_excerpt'  => $post->post_excerpt,
                'type'          => $post->post_type,
                'status'        => $post->post_status,
                'author'        => $post->post_author,
                'date'          => $post->post_date,
                'modified'      => $post->post_modified,
                'slug'          => $post->post_name,
                'link'          => get_permalink($post->ID),
                'meta'          => get_post_meta($post->ID),
            ];
        }

        wp_reset_postdata();

        return $result;
    }

    wp_reset_postdata();

    return [
        'id'            => 0,
        'post_title'    => '',
        'post_content'  => '',
        'post_excerpt'  => '',
        'type'          => $args['post_type'] ?? 'post',
        'meta'          => [],
    ];
}


/**
 * Type 2: Mock pagination object for the token picker.
 */
function inf_resolve_pagination_var($query_args)
{
    $query_id = $query_args['inf_query_id'] ?? '';

    $clean_args = $query_args;

    unset(
        $clean_args['inf_query_name'],
        $clean_args['inf_query_id']
    );

    $args = wp_parse_args($clean_args, [
        'posts_per_page' => 10,
        'post_status'    => 'publish',
        'paged'          => 1,
    ]);

    $query = new WP_Query($args);

    $max_number = max(1, (int) $query->max_num_pages);

    wp_reset_postdata();

    $mock_links = [];

    if ($max_number >= 1) {
        $mock_links[] = [
            'type' => 'current',
            'url'  => home_url('/?paged=1'),
            'text' => 1,
        ];
    }

    if ($max_number >= 2) {
        $mock_links[] = [
            'type' => 'dots',
            'text' => '…',
        ];

        $mock_links[] = [
            'type' => 'link',
            'url'  => home_url('/?paged=2'),
            'text' => 2,
        ];
    }

    if ($max_number >= 3) {
        $mock_links[] = [
            'type' => 'link',
            'url'  => home_url('/?paged=' . $max_number),
            'text' => $max_number,
        ];
    }

    return [
        'pagination_links' => $mock_links,
        'allow_numbers'    => true,
        'allow_prev_next'  => true,
        'query_id'         => $query_id,
        'current'          => 1,
        'max_number'       => $max_number,
        'prev_link'        => home_url('/?paged=1'),
        'next_link'        => home_url('/?paged=' . min(2, $max_number)),
    ];
}


/**
 * Type 3: Fetch external API for token schema.
 */
function inf_resolve_ssr_var($var)
{
    $url           = $var['ssr_url'] ?? '';
    $method        = strtoupper($var['ssr_method'] ?? 'GET');
    $headers       = $var['ssr_headers'] ?? [];
    $response_path = $var['ssr_response_path'] ?? null;
    $body          = $var['ssr_body'] ?? null;

    if (empty($url)) {
        return null;
    }

    if (is_string($headers)) {
        $headers = json_decode($headers, true) ?: [];
    }

    $args = [
        'method'  => $method,
        'headers' => $headers,
        'timeout' => 15,
    ];

    if (
        $body &&
        in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)
    ) {

        $args['body'] = is_string($body)
            ? $body
            : wp_json_encode($body);

        $has_content_type = false;

        foreach (array_keys($headers) as $key) {
            if (strtolower($key) === 'content-type') {
                $has_content_type = true;
                break;
            }
        }

        if (!$has_content_type) {
            $args['headers']['Content-Type'] = 'application/json';
        }
    }

    $response_wp = wp_remote_request($url, $args);

    if (is_wp_error($response_wp)) {
        return null;
    }

    $response_body = wp_remote_retrieve_body($response_wp);
    $decoded = json_decode($response_body, true);

    if (!is_array($decoded)) {
        return $response_body;
    }

    if ($response_path) {
        $decoded = inf_get_by_path($decoded, $response_path);
    }

    return $decoded;
}


/* =========================================================
 * DYNAMIC SOURCE MERGING
 * ======================================================= */

function inf_merge_for_var_schema($target, $source)
{
    if (is_object($target)) {
        $target = get_object_vars($target);
    }

    if (is_object($source)) {
        $source = get_object_vars($source);
    }

    if ($target === [] || $target === null || $target === '') {
        return $source;
    }

    if (!is_array($target) || !is_array($source)) {
        return $target;
    }

    $target_is_list = array_is_list($target);
    $source_is_list = array_is_list($source);

    if ($target_is_list && $source_is_list) {
        return array_merge($target, $source);
    }

    if ($target_is_list !== $source_is_list) {
        return $target;
    }

    foreach ($source as $key => $value) {

        if (array_key_exists($key, $target)) {

            $target[$key] = inf_merge_for_var_schema(
                $target[$key],
                $value
            );

        } else {

            $target[$key] = $value;
        }
    }

    return $target;
}


/**
 * Type 4: Resolve source variables for inf-for loops.
 *
 * Supports:
 * - {{ posts }}
 * - {{ posts[0] }}
 * - {{ posts[index] }}
 * - {{ post.acf.flexible_content }}
 *
 * Flexible Content layouts are merged to expose their
 * combined fields in the token picker.
 */
function inf_resolve_for_var($source, $context)
{
    if (!is_string($source) || $source === '') {
        return null;
    }

    if (!preg_match('/^\s*\{\{\s*(.*?)\s*\}\}\s*$/s', $source, $matches)) {
        return null;
    }

    $path = trim($matches[1]);

    if ($path === '') {
        return null;
    }

    $path = preg_replace_callback(
        '/\[([^\]]*)\]/',
        static function ($matches) {

            $index = trim(
                $matches[1],
                " \t\n\r\0\x0B'\""
            );

            return '.' . (
                ctype_digit($index)
                    ? $index
                    : '0'
            );
        },
        $path
    );

    $path = trim(
        preg_replace('/\.{2,}/', '.', $path),
        '.'
    );

    if ($path === '') {
        return null;
    }

    // Resolve the full array.
    $value = inf_get_by_path($context, $path);

    if ($value === null || $value === '') {
        return null;
    }

    // Preserve normal non-list values.
    if (!is_array($value) || !array_is_list($value)) {
        return $value;
    }

    // Merge fields from every Flexible Content layout.
    $merged = [];

    foreach ($value as $item) {

        if (is_object($item)) {
            $item = get_object_vars($item);
        }

        if (!is_array($item) || array_is_list($item)) {
            continue;
        }

        $merged = inf_merge_for_var_schema(
            $merged,
            $item
        );
    }

    return $merged ?: ($value[0] ?? null);
}
