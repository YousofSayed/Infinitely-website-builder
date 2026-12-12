<?php

add_filter('inf_render_component', function ($out, $component, $save_state, $inf_config, $components) {

    static $render_stack = [];

    $attrs = $component['attributes'] ?? [];

    if(isset($attrs['inf-symbol-rendered'])){
        unset($attrs['inf-symbol-rendered']);
        return $out;
    }

    if (empty($attrs['inf-symbol-id'])) {
        return $out;
    }

    $symbol_id = $attrs['inf-symbol-id'];
    if (!$symbol_id) {
        return $out;
    }

    // 🚫 Prevent infinite recursion
    if (in_array($symbol_id, $render_stack, true)) {
        return '<!-- inf-symbol recursion detected: ' . esc_html($symbol_id) . ' -->';
    }

    // push
    $render_stack[] = $symbol_id;

    // 🔽 Load symbol
    $posts = get_posts([
        'post_type'      => 'inf_symbols',
        'posts_per_page' => 1,
        'post_status'    => 'publish',
        'meta_query'     => [
            [
                'key'     => 'inf-symbol-id',
                'value'   => $symbol_id,
                'compare' => '=',
            ],
        ],
        'no_found_rows' => true,
    ]);


    $post = $posts[0] ?? null;
    if (!$post) {
        array_pop($render_stack);
        return $out;
    }

    $inf_meta = get_post_meta($post->ID, 'inf_meta', true);


    if (empty($inf_meta[$save_state])) {
        array_pop($render_stack);
        return $out;
    }

    if (empty($inf_meta[$save_state]['html'])) {
        array_pop($render_stack);
        return $out;
    }

    if (!empty($inf_meta[$save_state]['css'])) {
        inf_symbol_css_registry($inf_meta[$save_state]['css']);
    }

    $symbol_component = $inf_meta[$save_state]['html'];
    // unset($symbol_component[0]['attributes']['inf-symbol-id']);
    $symbol_component[0]['attributes']['inf-symbol-rendered'] = 'true';
    // 🔁 recursive render
    $symbol_html = inf_render_component($symbol_component[0], $save_state, $inf_config, $components);
    // pop
    array_pop($render_stack);
    // var_dump($symbol_component[0]);
    // var_dump($symbol_html);

    return $symbol_html;
}, 10, 5);
