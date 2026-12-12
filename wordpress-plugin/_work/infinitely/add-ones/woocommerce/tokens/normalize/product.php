<?php
/**
 * Inject WooCommerce specific data into the normalized post context
 */
add_filter('inf/normalize_post', function ($result, $post_id, $post) {
    
    // Only run for WooCommerce products
    if ($post->post_type !== 'product' || !function_exists('wc_get_product')) {
        return $result;
    }

    $product = wc_get_product($post_id);
    if (!$product) return $result;

    // 1. Build Gallery URLs Array
    $gallery_urls = [];
    
    // Add main featured image first
    $main_image_id = $product->get_image_id();
    if ($main_image_id) {
        $main_url = wp_get_attachment_url($main_image_id);
        if ($main_url) $gallery_urls[] = $main_url;
    }
    
    // Add gallery images
    $gallery_ids = $product->get_gallery_image_ids();
    foreach ($gallery_ids as $id) {
        $url = wp_get_attachment_url($id);
        if ($url) $gallery_urls[] = $url;
    }

    // 2. Inject data into the result
    $result['gallery_urls']  = $gallery_urls;
    $result['price']         = $product->get_price();
    $result['regular_price'] = $product->get_regular_price();
    $result['sale_price']    = $product->get_sale_price();
    $result['sku']           = $product->get_sku();
    $result['stock_status']  = $product->get_stock_status();
    $result['permalink']     = $product->get_permalink();

    return $result;

}, 10, 3);