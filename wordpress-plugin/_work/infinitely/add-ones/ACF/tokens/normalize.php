<?php
/**
 * ACF Add-on for Infinitely Studio (Simple Version)
 * Exposes all ACF fields as {{post.acf.field_name}} tokens
 * Works with ACF Free and Pro
 */

if (!function_exists('inf_is_acf_active') || !inf_is_acf_active()) {
    return;
}

/* =========================================================
 * MAIN FILTER — Inject ACF fields into normalized post
 * ========================================================= */
add_filter('inf/normalize_post', function ($result, $post_id, $post) {

    if (!function_exists('get_fields') || !$post_id) {
        return $result;
    }

    // Get all field values (ACF already resolves them for us)
    $fields = get_fields($post_id);

    if (!$fields || !is_array($fields)) {
        return $result;
    }

    // Recursively normalize the values
    $result['acf'] = inf_normalize_acf_values($fields);

    return $result;

}, 10, 3);

/* =========================================================
 * SIMPLE NORMALIZER — Recursively walk and clean up values
 * ========================================================= */
if (!function_exists('inf_normalize_acf_values')) {

    function inf_normalize_acf_values($value)
    {
        // Handle images → convert to URL string
        if (is_array($value) && isset($value['url']) && isset($value['ID'])) {
            return $value['url'];
        }

        // Handle arrays (galleries, repeaters, groups, etc.)
        if (is_array($value)) {
            $result = [];
            foreach ($value as $key => $item) {
                $result[$key] = inf_normalize_acf_values($item);
            }
            return $result;
        }

        // Handle post objects (WP_Post) → normalize to our post format
        if ($value instanceof WP_Post) {
            return function_exists('normalize_post') ? normalize_post($value->ID) : ['id' => $value->ID];
        }

        // Handle term objects (WP_Term) → simple array
        if ($value instanceof WP_Term) {
            return [
                'term_id'     => $value->term_id,
                'name'        => $value->name,
                'slug'        => $value->slug,
                'taxonomy'    => $value->taxonomy,
                'description' => $value->description,
                'count'       => $value->count,
            ];
        }

        // Everything else (strings, numbers, booleans) → pass through
        return $value;
    }
}