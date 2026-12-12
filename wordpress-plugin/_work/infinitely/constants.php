<?php

define('HIDDEN_POSTS', ["inf_template" => "inf_template", "inf_snippets" => "inf_snippets",]);

define('MAIN_ENDPOINT_NAME', 'infinitely-api/v1');

define('ALLOWED_ORIGINS', [
    'https://infinitely.pages.dev',
    'https://localhost:5173',
    'http://localhost:5173',
    'https://127.0.0.1:5173',
    'http://127.0.0.1:5173'
]);

define('ADD_ONES', [
    'woocommerce' => '/add-ones/woocommerce/woocommerce.php',
    'acf' => '/add-ones/ACF/acf.php'
]);

define('ADD_ONES_CHECKERS', [
    'woocommerce' => 'inf_is_woocommerce_active',
    'acf' => 'inf_is_acf_active'
]);
