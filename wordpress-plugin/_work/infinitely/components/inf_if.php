<?php
add_filter('inf_render_component', function ($any, $component, $save_state, $inf_config, $components) {
    $attributes = $component['attributes'] ?? null;
    $inf_if = $attributes['inf-if'] ?? null;
    global $inf_context;
    if(isset($inf_if)){
        
    }
    return $any;
}, 10, 5);