<?php
add_filter('inf/context', function ($context, $meta) {

    // 🔥 DEBUG: Log everything
    error_log('=== INF/CONTEXT FILTER STARTED ===');
    error_log('Meta received: ' . print_r($meta, true));
    
    // Only if WooCommerce is active
    if (!inf_is_woocommerce_active()) {
        error_log('WooCommerce NOT active - exiting');
        return $context;
    }
    error_log('WooCommerce IS active');

    // Extract post_id from the $meta array
    $post_id = $meta['post_id'] ?? null;
    $post_type = $meta['post_type'] ?? null;
    
    error_log("Post ID: " . var_export($post_id, true));
    error_log("Post Type: " . var_export($post_type, true));

    if (!$post_id) {
        error_log('No post_id - exiting');
        return $context;
    }

    // Get the post
    $post = get_post($post_id);
    if (!$post) {
        error_log("Post {$post_id} not found - exiting");
        return $context;
    }
    
    error_log("Post found - type: {$post->post_type}");

    // Check if it's a product
    if ($post->post_type !== 'product') {
        error_log("Post {$post_id} is NOT a product (it's a {$post->post_type}) - exiting");
        return $context;
    }
    
    error_log("Post {$post_id} IS a product!");

    // Get WC product
    $product = wc_get_product($post_id);
    if (!$product) {
        error_log("wc_get_product({$post_id}) returned null - exiting");
        return $context;
    }
    
    error_log("WC Product object created successfully");

    // Normalize it
    $normalized = normalize_product($product);
    error_log("Normalized product: " . print_r($normalized, true));
    
    if (empty($normalized)) {
        error_log("normalize_product() returned empty - exiting");
        return $context;
    }

    // Add to context
    $context['product'] = $normalized;
    error_log('✅ Product added to context successfully!');
    error_log('=== INF/CONTEXT FILTER COMPLETED ===');

    return $context;
}, 10, 2);