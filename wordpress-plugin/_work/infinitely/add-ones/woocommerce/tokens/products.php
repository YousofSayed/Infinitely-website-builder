<?php
add_filter('inf/context', function ($context, $meta) {

    if (!post_type_exists('product')) {
        return $context;
    }
    if (is_archive()) {
        $args = [
            'post_type'      => 'product',
            'posts_per_page' => -1,
            'post_status'    => 'publish',
        ];

        $query = new WP_Query($args);
        // $products = get_posts([
        //     'post_type'      => 'product',
        //     'posts_per_page' => -1,
        //     'post_status'    => 'publish',
        // ]);

        $products = $query->get_posts();

        $context['products'] = array_map(function ($p) {
            return normalize_product(wc_get_product($p->ID));

            // [
            //     'id'    => $p->ID,
            //     'title' => get_the_title($p),
            //     'url'   => get_permalink($p),
            //     'price' => function_exists('wc_get_product')
            //         ? wc_get_product($p->ID)?->get_price()
            //         : null,
            //     'image' => get_the_post_thumbnail_url($p, 'medium'),
            // ];
        }, $products);
    }

    wp_reset_postdata();  
    return $context;
}, 10, 2);