<?php

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Render WordPress shortcodes inside Infinitely components.
 *
 * Usage:
 * <div shortcode='[contact-form-7 id="123"]'></div>
 * <div inf-shortcode='[contact-form-7 id="123"]'></div> (legacy)
 */
add_filter('inf_render_component', function (
    $html,
    $component,
    $save_state,
    $inf_config,
    $all_components
) {
    $attributes = $component['attributes'] ?? [];

    if (!is_array($attributes)) {
        return $html;
    }

    // The builder trait is named `shortcode`; `inf-shortcode` is kept for
    // projects saved by older builder versions.
    $shortcode_value = null;

    foreach (['shortcode', 'inf-shortcode'] as $attribute_name) {
        if (isset($attributes[$attribute_name]) && is_scalar($attributes[$attribute_name])) {
            $shortcode_value = $attributes[$attribute_name];
            break;
        }
    }

    if ($shortcode_value === null) {
        return $html;
    }

    $shortcode = trim((string) $shortcode_value);

    if ($shortcode === '') {
        return $html;
    }

    // Resolve Infinitely tokens.
    global $inf_context;

    if (function_exists('inf_render_tokens')) {
        $shortcode = inf_render_tokens(
            $shortcode,
            is_array($inf_context ?? null) ? $inf_context : []
        );
    }

    // Decode only the shortcode attribute, not the generated HTML.
    $shortcode = html_entity_decode(
        $shortcode,
        ENT_QUOTES | ENT_HTML5,
        'UTF-8'
    );

    // Execute the WordPress shortcode.
    $shortcode_output = do_shortcode($shortcode);

    // Preserve the original element and replace its inner content.
    $clone = $component;

    unset($clone['attributes']['shortcode'], $clone['attributes']['inf-shortcode']);

    $clone['content'] = $shortcode_output;
    $clone['components'] = [];

    // Render the original element with the shortcode output inside it.
    return inf_render_component(
        $clone,
        $save_state,
        $inf_config,
        $all_components
    );

}, 10, 5);
