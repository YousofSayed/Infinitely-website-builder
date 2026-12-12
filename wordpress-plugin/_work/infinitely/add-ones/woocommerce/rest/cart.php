<?php
/**
 * WooCommerce Cart Integration for Infinitely Studio
 */

if (!function_exists('inf_is_woocommerce_active') || !inf_is_woocommerce_active()) {
    return;
}

/* =========================================================
 * SHARED NONCE PERMISSION CALLBACK
 * - Requires valid X-WP-Nonce header (from wpApiSettings.nonce)
 * - Does NOT require login (carts are session-based, work for guests too)
 * ========================================================= */
function inf_cart_nonce_permission(WP_REST_Request $request)
{
    $nonce = $request->get_header('X-WP-Nonce');

    if (!$nonce || !wp_verify_nonce($nonce, 'wp_rest')) {
        return new WP_Error(
            'rest_forbidden',
            'Invalid or missing nonce. Send X-WP-Nonce header with wpApiSettings.nonce.',
            ['status' => 403]
        );
    }

    return true;
}

/* =========================================================
 * REGISTER CART ROUTES
 * ========================================================= */
add_action('rest_api_init', function () {

    /* POST /cart/add — add item to cart */
    register_rest_route(MAIN_ENDPOINT_NAME, '/cart/add', [
        'methods'             => 'POST',
        'permission_callback' => 'inf_cart_nonce_permission',
        'callback'            => function (WP_REST_Request $request) {
            $product_id   = (int) $request->get_param('product_id');
            $quantity     = (int) ($request->get_param('quantity') ?? 1);
            $variation_id = (int) ($request->get_param('variation_id') ?? 0);
            $variation    = $request->get_param('variation') ?? [];

            if (!$product_id) {
                return new WP_Error('missing_product', 'Product ID required', ['status' => 400]);
            }

            if (!class_exists('WC')) {
                return new WP_Error('wc_not_loaded', 'WooCommerce not available', ['status' => 500]);
            }

            $cart_item_key = WC()->cart->add_to_cart(
                $product_id,
                $quantity,
                $variation_id,
                is_array($variation) ? $variation : []
            );

            if (!$cart_item_key) {
                return new WP_Error('add_failed', 'Could not add to cart', ['status' => 400]);
            }

            return rest_ensure_response([
                'success'       => true,
                'cart_item_key' => $cart_item_key,
                'cart'          => inf_get_cart_data(),
            ]);
        },
    ]);

    /* GET /cart — read cart */
    register_rest_route(MAIN_ENDPOINT_NAME, '/cart', [
        'methods'             => 'GET',
        'permission_callback' => 'inf_cart_nonce_permission',
        'callback'            => function () {
            return rest_ensure_response([
                'success' => true,
                'cart'    => inf_get_cart_data(),
            ]);
        },
    ]);

    /* DELETE /cart/{key} — remove item */
    register_rest_route(MAIN_ENDPOINT_NAME, '/cart/(?P<cart_item_key>[a-zA-Z0-9]+)', [
        'methods'             => 'DELETE',
        'permission_callback' => 'inf_cart_nonce_permission',
        'callback'            => function (WP_REST_Request $request) {
            $cart_item_key = $request->get_param('cart_item_key');

            if (!class_exists('WC')) {
                return new WP_Error('wc_not_loaded', 'WooCommerce not available', ['status' => 500]);
            }

            $removed = WC()->cart->remove_cart_item($cart_item_key);

            if (!$removed) {
                return new WP_Error('remove_failed', 'Could not remove item', ['status' => 400]);
            }

            return rest_ensure_response([
                'success' => true,
                'cart'    => inf_get_cart_data(),
            ]);
        },
    ]);

    /* PUT /cart/{key} — update quantity */
    register_rest_route(MAIN_ENDPOINT_NAME, '/cart/(?P<cart_item_key>[a-zA-Z0-9]+)', [
        'methods'             => 'PUT',
        'permission_callback' => 'inf_cart_nonce_permission',
        'callback'            => function (WP_REST_Request $request) {
            $cart_item_key = $request->get_param('cart_item_key');
            $quantity      = (int) ($request->get_param('quantity') ?? 1);

            if (!class_exists('WC')) {
                return new WP_Error('wc_not_loaded', 'WooCommerce not available', ['status' => 500]);
            }

            if ($quantity <= 0) {
                WC()->cart->remove_cart_item($cart_item_key);
            } else {
                WC()->cart->set_quantity($cart_item_key, $quantity);
            }

            return rest_ensure_response([
                'success' => true,
                'cart'    => inf_get_cart_data(),
            ]);
        },
    ]);
});

/* =========================================================
 * HELPER: Get complete cart data
 * ========================================================= */
function inf_get_cart_data()
{
    if (!class_exists('WC') || !WC()->cart) {
        return [
            'items'      => [],
            'item_count' => 0,
            'total'      => '0.00',
            'subtotal'   => '0.00',
        ];
    }

    $items = [];
    foreach (WC()->cart->get_cart() as $cart_item_key => $cart_item) {
        $product = $cart_item['data'];
        $items[] = [
            'key'          => $cart_item_key,
            'product_id'   => $cart_item['product_id'],
            'variation_id' => $cart_item['variation_id'],
            'name'         => $product->get_name(),
            'quantity'     => $cart_item['quantity'],
            'price'        => $product->get_price(),
            'line_total'   => $cart_item['line_total'],
            'thumbnail'    => wp_get_attachment_url($product->get_image_id()),
            'permalink'    => $product->get_permalink(),
            'variation'    => $cart_item['variation'] ?? [],
        ];
    }

    return [
        'items'          => $items,
        'item_count'     => WC()->cart->get_cart_contents_count(),
        'total'          => WC()->cart->get_total('edit'),
        'subtotal'       => WC()->cart->get_subtotal(),
        'discount_total' => WC()->cart->get_discount_total(),
        'tax_total'      => WC()->cart->get_total_tax(),
        'shipping_total' => WC()->cart->get_shipping_total(),
    ];
}