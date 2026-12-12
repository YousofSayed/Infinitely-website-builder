<?php
// In loops.php or render.php
add_filter('inf_render_component', function ($any, $component, $save_state, $inf_config, $components) {
    $attributes = $component['attributes'] ?? [];
    
    // Only trigger if this element has inf-for
    if (empty($attributes['inf-for'])) {
        return $any;
    }

    global $inf_context;
    
    $loop_source   = $attributes['inf-for'];
    $item_name     = $attributes['inf-for-item'] ?? 'item';
    $index_name    = $attributes['inf-for-index'] ?? 'i';

    // Extract path from {{product.images}} -> product.images
    $loop_path = trim(str_replace(['{{', '}}'], '', $loop_source));
    $loop_data = inf_get_by_path($inf_context, $loop_path);

    // If not an array, render nothing
    if (!is_array($loop_data)) {
        return '';
    }

    $original_context = $inf_context;
    $html = '';

    foreach ($loop_data as $index => $item) {
        // Inject loop variables
        $inf_context[$item_name]  = $item;
        $inf_context[$index_name] = $index;

        // Clone and strip loop attributes
        $clone = $component;
        unset(
            $clone['attributes']['inf-for'],
            $clone['attributes']['inf-for-item'],
            $clone['attributes']['inf-for-index']
        );

        // Render through standard pipeline
        $rendered = inf_render_component($clone, $save_state, $inf_config, $components);
        
        // 🔥 CRITICAL: Resolve tokens with enriched context
        $html .= inf_render_tokens($rendered, $inf_context);
    }

    $inf_context = $original_context;
    return $html;

}, 15, 5); // Priority 15 (after SSR which is priority 5)
// add_filter('inf_render_component', function ($out, $component, $save_state, $inf_config, $components) {

//     $attributes = $component['attributes'] ?? null;
//     $for_loop_value = trim($attributes['inf-for'] ?? '') ?? null;
//     $for_loop_item =  trim($attributes['inf-for-item'] ?? '') ?? null;
//     $for_loop_index = trim($attributes['inf-for-index'] ?? '') ?? null;

//     if (!is_array($attributes) || !$for_loop_value || !$for_loop_item || !$for_loop_index) {
//         return $out;
//     }

//     global $inf_context;
//     $is_local_scope = isset($component['local_for_scope']) && is_array($component['local_for_scope']);
//     $data = $is_local_scope ? $component['local_for_scope'] : inf_get_by_path($inf_context, get_token($for_loop_value));
    
//     if (is_array($data)) {
//         $html_generated = '';
        
//         // 🔥 1. Save a copy of the original global context
//         $original_context = $inf_context;

//         foreach ($data as $index => $value) {
//             // 🔥 2. Inject loop variables directly into the GLOBAL context
//             // This allows nested inf-for filters to see 'htmlo' and 'i'
//             $inf_context[$for_loop_item]  = $value;
//             $inf_context[$for_loop_index] = $index;

//             $clone = $component;
//             unset(
//                 $clone['attributes']['inf-for'],
//                 $clone['attributes']['inf-for-item'],
//                 $clone['attributes']['inf-for-index'],
//             );

//             if ($is_local_scope && !empty($component['local_for_scope'])) {
//                 foreach ($component['local_for_scope'] as $key) {
//                     unset($clone['attributes'][$key]);
//                 }
//             }

//             // Render children. Nested inf-for filters will successfully read from global $inf_context
//             $rendered_html = inf_render_component($clone, $save_state, $inf_config, $components);
            
//             // Replace tokens for this specific iteration
//             $html_generated .= inf_render_tokens($rendered_html, $inf_context);
//         }

//         // 🔥 3. Restore the original global context after the loop finishes
//         $inf_context = $original_context;

//         return $html_generated;
//     }
    
//     return $out;
// }, 10, 5);