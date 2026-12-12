<?php
add_filter('inf_before_render_components', function ($out, $components) {
    // var_dump('hellooo');
    $queries_components = get_components_by_attribute($components, 'inf-query');
    if (is_array($queries_components)) {
        foreach ($queries_components as $key => $query_component) {
            $query_id = $query_component['attributes']['inf-query-id'] ?? null;
            $query = json_decode($query_component['attributes']['inf-query'], true);
            if (isset($query_id) && isset($query)) {
                $paged_from_query_config = $query['paged'] ?? 1;
                $paged =  get_query_var('paged', $paged_from_query_config);
                $query['paged'] = $paged;
                $wp_q = new WP_Query($query);
                // $posts = $wp_q->get_posts();
                // $paged =  max(1, max(1, get_query_var('paged', 1)));
                // $post_type = $query['post_type'] ?? null;
                wp_reset_postdata();
                // var_dump('$query_id' , $query_id);
               inf_runtime_queries($query_id , $wp_q);
            }
        }
    }

    return $out;
}, 10, 2);
