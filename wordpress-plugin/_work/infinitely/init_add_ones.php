<?php
add_action('init', function () {
    foreach (ADD_ONES as $addon_name => $addon_path) {
        $checker = ADD_ONES_CHECKERS[$addon_name] ?? null;
        if ($checker && function_exists($checker) && call_user_func($checker)) {
            require_once __DIR__ . $addon_path;
        }
    }
});