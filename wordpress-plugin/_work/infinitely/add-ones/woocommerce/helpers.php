<?php
// Ensure this runs inside WordPress/WooCommerce environment
if (! defined('ABSPATH')) {
    exit; // Exit if accessed directly
}

/**
 * Get all variations for a given variable product ID
 *
 * @param int $product_id The variable product ID
 * @return array Variation data
 */
function get_product_variations($product_id)
{
    // Load the product object
    $product = wc_get_product($product_id);

    // Validate product type
    if (! $product || $product->get_type() !== 'variable') {
        return array(); // Return empty if not a variable product
    }

    // Get variation IDs
    $variation_ids = $product->get_children();

    $variations_data = array();

    foreach ($variation_ids as $variation_id) {
        $variation = wc_get_product($variation_id);

        if ($variation && $variation->exists()) {
            $variations_data[] = array(
                'id'         => $variation->get_id(),
                'sku'        => $variation->get_sku(),
                'price'      => $variation->get_price(),
                'regular_price' => $variation->get_regular_price(),
                'sale_price'    => $variation->get_sale_price(),
                'stock_status'  => $variation->get_stock_status(),
                'attributes'    => $variation->get_attributes(),
            );
        }
    }

    return $variations_data;
}

function inf_get_current_product()
{
    if (!inf_is_woocommerce_active()) return null;

    global $post;

    // 1️⃣ If global post is a product
    if ($post && $post->post_type === 'product') {
        return wc_get_product($post->ID);
    }

    // 2️⃣ If queried object is a product
    $queried = get_queried_object();
    if ($queried instanceof WP_Post && $queried->post_type === 'product') {
        return wc_get_product($queried->ID);
    }

    return null;
}

/**
 * @param null|\WC_Product|false $product
 */
function normalize_product($product)
{
    return  [
        'id'            => $product->get_id(),
        'title'         => $product->get_name(),
        'slug'          => $product->get_slug(),
        'sku'           => $product->get_sku(),
        'type'          => $product->get_type(),
        'status'        => $product->get_status(),
        'permalink'     => get_permalink($product->get_id()),
        'price'         => ($product->get_price()),
        'regular_price' => ($product->get_regular_price()),
        'sale_price'    => ($product->get_sale_price()),
        'sale_active'   => $product->is_on_sale(),
        'stock_status'  => $product->get_stock_status(),
        'in_stock'      => $product->is_in_stock(),
        'stock_quantity' => $product->get_stock_quantity(),
        'backorders'    => $product->get_backorders(),
        'weight'        => $product->get_weight(),
        'dimensions'    => [
            'length' => $product->get_length(),
            'width'  => $product->get_width(),
            'height' => $product->get_height(),
        ],
        'categories'    => wp_get_post_terms($product->get_id(), 'product_cat', ['fields' => 'names']),
        'tags'          => wp_get_post_terms($product->get_id(), 'product_tag', ['fields' => 'names']),
        'attributes'    => (array)array_map(function ($attr) {
            // print_r($attr);

            return ['name' => $attr['name'], 'options' => $attr['options']];
        }, ($product->get_attributes())),
        'image'         => wp_get_attachment_url($product->get_image_id()),
        'gallery_urls'       => array_map(function ($id) {
            return esc_url(wp_get_attachment_url($id));
        }, $product->get_gallery_image_ids()),
        'gallery'       => $product->get_gallery_image_ids(),
        'variations'    => $product->is_type('variable') ? get_product_variations($product->get_id()) : [],
        'downloadable'  => $product->is_downloadable(),
        'virtual'       => $product->is_virtual(),
        'reviews_allowed' => $product->get_reviews_allowed(),
        'rating_count'  => $product->get_rating_count(),
        'average_rating' => $product->get_average_rating(),
        'purchase_note' => $product->get_purchase_note(),
    ];
}
