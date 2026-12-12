<?php

add_filter('inf_render_component', function ($any, $component, $save_state, $inf_config, $components) {

    $attributes = $component['attributes'] ?? [];
    $inf_query_id = $attributes['inf-query-id'] ?? null;

    // If no query ID, let other filters handle it.
    if (!$inf_query_id) {
        return $any;
    }

    // 1. Fetch Query Args from inf_config options.
    $config = get_option('inf_config', []);
    $all_queries = $config['queries'] ?? [];
    $query_args = $all_queries[$inf_query_id] ?? null;

    if (!$query_args || !is_array($query_args)) {
        return '';
    }

    // 2. Handle AJAX bypass.
    $use_ajax = filter_var(
        $attributes['use-ajax'] ?? false,
        FILTER_VALIDATE_BOOLEAN
    );

    if ($use_ajax) {
        return $any;
    }

    // 3. Resolve tokens inside query arguments.
    global $inf_context;

    $resolve_query_tokens = function ($value) use (&$resolve_query_tokens, &$inf_context) {

        if (is_array($value)) {
            foreach ($value as $key => $item) {
                $value[$key] = $resolve_query_tokens($item);
            }

            return $value;
        }

        if (is_object($value)) {
            foreach ($value as $key => $item) {
                $value->$key = $resolve_query_tokens($item);
            }

            return $value;
        }

        if (!is_string($value) || strpos($value, '{{') === false) {
            return $value;
        }

        // Preserve the original value type for standalone tokens.
        if (preg_match('/^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/', $value, $matches)) {

            $resolved = inf_get_by_path(
                $inf_context,
                trim($matches[1])
            );

            if ($resolved !== null) {
                return $resolved;
            }
        }

        // Resolve tokens inside mixed strings.
        return inf_render_tokens($value, $inf_context);
    };

    $query_args = $resolve_query_tokens($query_args);

    // 4. Auto-inject pagination when nopaging is disabled.
    if (
        empty($query_args['nopaging']) &&
        empty($query_args['paged'])
    ) {
        $paged = get_query_var('paged')
            ? get_query_var('paged')
            : (
                get_query_var('page')
                    ? get_query_var('page')
                    : 1
            );

        $query_args['paged'] = $paged;
    }

    // 5. Execute Query.
    $wp_q = new WP_Query($query_args);

    // Save it so inf-pagination can find it later.
    inf_runtime_queries($inf_query_id, $wp_q);

    if (!$wp_q->have_posts()) {
        wp_reset_postdata();
        return '';
    }

    // 6. Determine Loop Variable Name.
    $loop_item = $attributes['inf-query-item'] ?? null;

    if (!$loop_item) {

        $post_type = $query_args['post_type'] ?? 'post';

        if (is_array($post_type)) {
            $post_type = reset($post_type);
        }

        $loop_item = ($post_type === 'product')
            ? 'product'
            : 'post';
    }

    // 7. Preserve original context and global post.
    $original_context = $inf_context;
    $original_global_post = $GLOBALS['post'] ?? null;

    $html_generated = '';

    try {

        /*
         * IMPORTANT:
         * Use the normal WP_Query loop.
         *
         * the_post() updates the global post context
         * for every result, which is important for ACF
         * and integrations relying on the current post.
         */
        while ($wp_q->have_posts()) {

            $wp_q->the_post();

            $post_obj = get_post();

            if (!$post_obj instanceof WP_Post) {
                continue;
            }

            // Normalize based on type.
            if (
                $loop_item === 'product' &&
                inf_is_woocommerce_active() &&
                function_exists('wc_get_product')
            ) {

                $product = wc_get_product($post_obj->ID);

                $normalized = function_exists('normalize_product')
                    ? normalize_product($product)
                    : normalize_post($post_obj->ID);

            } else {

                $normalized = normalize_post($post_obj->ID);
            }

            // Push current item into context.
            $inf_context[$loop_item] = $normalized;
            $inf_context[$loop_item . '_index'] = $wp_q->current_post;

            // Clone and clean attributes to prevent infinite recursion.
            $clone = $component;

            unset($clone['attributes']['inf-query-id']);
            unset($clone['attributes']['inf-query-item']);
            unset($clone['attributes']['inf-query']);

            // Render children with enriched context.
            $rendered_html = inf_render_component(
                $clone,
                $save_state,
                $inf_config,
                $components
            );

            $html_generated .= inf_render_tokens(
                $rendered_html,
                $inf_context
            );
        }

    } finally {

        // Restore the original Infinitely context.
        $inf_context = $original_context;

        // Reset WordPress post data.
        wp_reset_postdata();

        // Restore the original global post if one existed.
        if ($original_global_post instanceof WP_Post) {

            $GLOBALS['post'] = $original_global_post;

            setup_postdata($original_global_post);

        } else {

            unset($GLOBALS['post']);
        }
    }

    return $html_generated;

}, 10, 5);
