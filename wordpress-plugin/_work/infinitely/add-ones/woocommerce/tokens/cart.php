<?php
/* =========================================================
 * EXPOSE CART AS TOKENS
 * Makes cart available as {{cart.item_count}}, {{cart.total}}, etc.
 * ========================================================= */
add_filter('inf/context', function ($context) {
    if (function_exists('inf_get_cart_data')) {
        $context['cart'] = inf_get_cart_data();
    }
    return $context;
});