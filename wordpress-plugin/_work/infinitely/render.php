<?php

require_once __DIR__ . '/conditions.php';
require_once __DIR__ . '/components/index.php';

add_filter('template_include', function ($template) {

    inf_set_render_state('saved');
    inf_capture_current_template($template);
    inf_build_context();

    global $post;
    global $inf_context;

    $save_state      = inf_get_render_state();
    $context         = $inf_context;
    $custom_template = get_infinitely_dir('inf-full-document-inline.php');
    // $template_post   = inf_get_current_template();
    try {
        $template_post = inf_get_current_template();
    } catch (\Throwable $e) {
        wp_die(
            '<pre>' . esc_html(
                get_class($e) . ': ' . $e->getMessage() . "\n\n" .
                    $e->getFile() . ':' . $e->getLine() . "\n\n" .
                    $e->getTraceAsString()
            ) . '</pre>'
        );
    }

    $post_html     = '';
    $template_html = '';

    // var_dump($template_post);
    // var_dump(get_page_by_path(
    //     pathinfo($GLOBALS['inf_current_template_file'], PATHINFO_FILENAME),
    //     OBJECT,
    //     'inf_template'
    // ));


    if (!isset($template_post) && $post->post_type !== 'inf_template') return $template;

    // ═══════════════════════════════════════════════════════
    // 🔥 CASE 1: Directly viewing an inf_template post (preview)
    // ═══════════════════════════════════════════════════════
    if (is_singular('inf_template') && $post && $post->post_type === 'inf_template') {

        // 🔥 Get template's meta using CURRENT save state (respects before_save if editing)
        $template_meta = get_post_meta($post->ID, 'inf_meta', true);
        // var_dump('tailwindcss');
        // var_dump(($template_meta[$save_state]['tailwind_css'] ?? '') . ($post_meta[$save_state]['tailwind_css'] ?? ''));
        // var_dump($save_state);
        // var_dump($template_meta);

        // return;

        if (empty($template_meta[$save_state]['html'])) {
            return $template; // No HTML in current state
        }

        // 🔥 Check for preview post ID
        $preview_post_id = (int) get_post_meta($post->ID, 'inf-template-post-preview-id', true);


        if ($preview_post_id > 0 && get_post($preview_post_id)) {
            // 🔥 ALWAYS use 'saved' state for preview post data
            // (preview post is just sample data, not being edited)
            $context = inf_build_context_for_preview($preview_post_id, 'saved');
        } else {
            // 🔥 NO PREVIEW ID SET: Find fallback
            $template_type = get_post_meta($post->ID, 'inf_template_type', true);
            $fallback_post = inf_find_preview_fallback($template_type);

            if ($fallback_post) {
                $context = inf_build_context_for_preview($fallback_post->ID, 'saved');
            }
        }

        // Update global context
        $inf_context = $context;

        // 🔥 Render template using CURRENT save state
        $template_html = inf_render_tokens(
            inf_render_components($template_meta[$save_state]['html'], $save_state),
            $context
        );

        if (file_exists($custom_template)) {
            $GLOBALS['inf_full_html'] = $template_html;
            return $custom_template;
        }

        return $template;
    }

    // ═══════════════════════════════════════════════════════
    // CASE 2: Non-singular pages (404, archive, etc.)
    // ═══════════════════════════════════════════════════════
    if (!is_singular()) {

        $template_post = inf_get_current_template();

        if ($template_post) {
            $template_meta = get_post_meta($template_post->ID, 'inf_meta', true);

            if (!empty($template_meta[$save_state]['html'])) {
                $template_html = inf_render_tokens(
                    inf_render_components($template_meta[$save_state]['html'], $save_state),
                    $context
                );

                if (file_exists($custom_template)) {
                    $GLOBALS['inf_full_html'] = $template_html;
                    return $custom_template;
                }
            } else {
                return $template;
            }
        }

        return $template;
    }

    // ═══════════════════════════════════════════════════════
    // CASE 3: Normal singular post/page with a template wrapper
    // ═══════════════════════════════════════════════════════
    $meta = get_post_meta($post->ID, 'inf_meta', true);

    if (!empty($meta[$save_state]['html'])) {
        $post_html = inf_render_tokens(
            inf_render_components($meta[$save_state]['html'], $save_state),
            $context
        );
    }

    if ($template_post) {
        $template_meta = get_post_meta($template_post->ID, 'inf_meta', true);

        if (!empty($template_meta[$save_state]['html'])) {
            $context['post']['post_content'] = $post_html;
            $context['post']['content']      = $post_html;

            $template_html = inf_render_tokens(
                inf_render_components($template_meta[$save_state]['html'], $save_state),
                $context
            );
        }
    }

    $final_html = $template_html ?: $post_html ?: '';

    if (file_exists($custom_template)) {
        $GLOBALS['inf_full_html'] = $final_html;
        return $custom_template;
    }

    return $template;
}, 5500);
// add_filter('template_include', function ($template) {

//     inf_set_render_state('saved');
//     inf_capture_current_template($template);
//     inf_build_context();

//     global $post;
//     global $inf_context;

//     $save_state      = inf_get_render_state();
//     $context         = $inf_context;
//     $custom_template = get_infinitely_dir('inf-full-document-inline.php');
//     $template_post   = inf_get_current_template();

//     $post_html     = '';
//     $template_html = '';

//     if (!isset($template_post)) return $template;

//     // ═══════════════════════════════════════════════════════
//     // 🔥 CASE 1: Directly viewing an inf_template post (preview)
//     //    e.g. visiting /inf_template/single/ in the browser
//     // ═══════════════════════════════════════════════════════
//     if (is_singular('inf_template') && $post && $post->post_type === 'inf_template') {

//         $template_meta = get_post_meta($post->ID, 'inf_meta', true);

//         if (empty($template_meta[$save_state]['html'])) {
//             return $template; // No HTML saved, fallback to default
//         }

//         // 🔥 Check for preview post ID
//         $preview_post_id = (int) get_post_meta($post->ID, 'inf-template-post-preview-id', true);
//         var_dump($preview_post_id);
//         if ($preview_post_id > 0 && get_post($preview_post_id)) {
//             // Rebuild context using the PREVIEW post's data
//             // This makes {{post.title}}, {{post.content}}, etc. resolve
//             // to the real post's data instead of the empty template post
//             $context = inf_build_context($preview_post_id);
//             $context['post']['post_content'] = ''; // Will be filled by template
//             $context['post']['content']      = '';
//         } else {
//             // 🔥 NO PREVIEW ID SET:
//             // Try to find the first published post of the template's target type
//             // based on inf_template_type (e.g. "single" → post, "page-home" → page)
//             $template_type = get_post_meta($post->ID, 'inf_template_type', true);
//             $fallback_post = inf_find_preview_fallback($template_type);

//             if ($fallback_post) {
//                 $context = inf_build_context($fallback_post->ID);
//                 $context['post']['post_content'] = '';
//                 $context['post']['content']      = '';
//             }
//             // If no fallback found, context stays as-is (template's own empty data)
//         }

//         // Update global context
//         $inf_context = $context;

//         $template_html = inf_render_tokens(
//             inf_render_components($template_meta[$save_state]['html'], $save_state),
//             $context
//         );

//         if (file_exists($custom_template)) {
//             $GLOBALS['inf_full_html'] = $template_html;
//             return $custom_template;
//         }

//         return $template;
//     }

//     // ═══════════════════════════════════════════════════════
//     // CASE 2: Non-singular pages (404, archive, etc.)
//     // ═══════════════════════════════════════════════════════
//     if (!is_singular()) {

//         $template_post = inf_get_current_template();

//         if ($template_post) {
//             $template_meta = get_post_meta($template_post->ID, 'inf_meta', true);

//             if (!empty($template_meta[$save_state]['html'])) {
//                 $template_html = inf_render_tokens(
//                     inf_render_components($template_meta[$save_state]['html'], $save_state),
//                     $context
//                 );

//                 if (file_exists($custom_template)) {
//                     $GLOBALS['inf_full_html'] = $template_html;
//                     return $custom_template;
//                 }
//             } else {
//                 return $template;
//             }
//         }

//         return $template;
//     }

//     // ═══════════════════════════════════════════════════════
//     // CASE 3: Normal singular post/page with a template wrapper
//     // ═══════════════════════════════════════════════════════
//     $meta = get_post_meta($post->ID, 'inf_meta', true);

//     if (!empty($meta[$save_state]['html'])) {
//         $post_html = inf_render_tokens(
//             inf_render_components($meta[$save_state]['html'], $save_state),
//             $context
//         );
//     }

//     if ($template_post) {
//         $template_meta = get_post_meta($template_post->ID, 'inf_meta', true);

//         if (!empty($template_meta[$save_state]['html'])) {
//             $context['post']['post_content'] = $post_html;
//             $context['post']['content']      = $post_html;

//             $template_html = inf_render_tokens(
//                 inf_render_components($template_meta[$save_state]['html'], $save_state),
//                 $context
//             );
//         }
//     }

//     $final_html = $template_html ?: $post_html ?: '';

//     if (file_exists($custom_template)) {
//         $GLOBALS['inf_full_html'] = $final_html;
//         return $custom_template;
//     }

//     return $template;

// }, 5500);

add_action('rest_api_init', function () {

    $post_types = get_post_types();
    foreach ($post_types as $type => $obj) {
        // echo $type;

        register_rest_field($type, 'inf_meta', [
            'get_callback' => function ($post) {
                if (!isset($post['id'])) {
                    return [];
                }

                try {
                    $meta = get_post_meta((int) $post['id'], 'inf_meta', true);
                    $meta['before_save'] = replace_normal_with_symbol('before_save', $meta);
                    $meta['saved'] = replace_normal_with_symbol('saved', $meta);
                    return is_array($meta) ? $meta : [];
                } catch (\Throwable $th) {
                    // throw $th;
                    return $th;
                }
            },
            'schema' => [
                'description' => 'Infinitely builder meta',
                'type'        => 'object',
            ],
        ]);

        // 🔥 NEW: Isolated Helmet Field
        register_rest_field($type, 'helmet', [
            'get_callback' => function ($post) {
                if (!isset($post['id'])) return null;
                $helmet = get_post_meta((int) $post['id'], 'inf_helmet', true);
                return is_array($helmet) ? $helmet : null;
            },
            'schema' => [
                'description' => 'SEO Helmet data',
                'type'        => 'object',
            ],
        ]);
    }
});


// Add body attributes safely
add_filter('body_class', function ($classes) {
    global $post;
    // if (!is_singular()) return $classes;
    inf_set_render_state('saved');


    $save_state = inf_get_render_state();
    $template = inf_get_current_template();
    if (isset($template)) {
        $template_meta = get_post_meta($template->ID, 'inf_meta', true);
        $bodyAttrs = $template_meta[$save_state]['bodyAttributes'] ?? [];
        if (!empty($bodyAttrs['class'])) {
            if (is_array($bodyAttrs['class'])) {
                $classes = array_merge($classes, $bodyAttrs['class']);
            } else {
                $classes[] = $bodyAttrs['class'];
            }
        }
    }

    if (isset($post->ID)) {
        $meta = get_post_meta($post->ID, 'inf_meta', true);

        $bodyAttrs = $meta[$save_state]['bodyAttributes'] ?? [];

        if (!empty($bodyAttrs['class'])) {
            if (is_array($bodyAttrs['class'])) {
                $classes = array_merge($classes, $bodyAttrs['class']);
            } else {
                $classes[] = $bodyAttrs['class'];
            }
        }
    }


    return $classes;
});

// Add this to functions.php
function my_custom_body_attributes($output)
{
    // Add custom attributes
    $output .= get_body_attributes();
    return $output;
}

add_action('template_redirect', function () {
    $attrStr = get_body_attributes();

    if (empty($attrStr)) return;

    // Start output buffering
    ob_start(function ($buffer) use ($attrStr) {
        // Replace <body> tag with <body ...attributes>
        $buffer = preg_replace('/<body(.*?)>/', '<body$1' . $attrStr . '>', $buffer, 1);
        return $buffer;
    });
}, 1);


function create_dummy_meta_post_data()
{
    global $post;
    update_post_meta($post->ID, 'inf_meta', ['before_save' => [], 'saved' => [
        'html' =>  [
            [
                'tagName' => 'section',
                'attributes' => [
                    'id'    => 'hero',
                    'class' => 'hero-section',
                ],
                'components' => [
                    [
                        'tagName' => 'h1',
                        'attributes' => [
                            'class' => 'hero-title',
                        ],
                        'components' => [
                            [
                                'type'    => 'textnode',
                                'content' => 'Welcome to GrapesJS Renderer',
                            ],
                        ],
                    ],
                    [
                        'tagName' => 'p',
                        'attributes' => [
                            'class' => 'hero-desc',
                        ],
                        'components' => [
                            [
                                'type'    => 'textnode',
                                'content' => 'This paragraph tests nested text nodes.',
                            ],
                        ],
                    ],
                    [
                        'tagName' => 'img',
                        'attributes' => [
                            'src' => 'https://example.com/image.jpg',
                            'alt' => 'Test Image',
                        ],
                    ],
                    [
                        'tagName' => 'a',
                        'attributes' => [
                            'href'  => '#',
                            'class' => 'btn btn-primary',
                        ],
                        'components' => [
                            [
                                'type'    => 'textnode',
                                'content' => 'Click Me',
                            ],
                        ],
                    ],
                ],
            ],
            [
                'tagName' => 'div',
                'attributes' => [
                    'class' => 'empty-container',
                ],
            ],
            [
                "tagName" => "h1",
                "components" => [
                    [
                        "type" => 'textnode',
                        "content" => "{{post.post_content}}"
                    ]
                ],
            ],
            [
                'tagName' => 'input',
                'attributes' => [
                    'type'        => 'text',
                    'placeholder' => 'Dynamic self closing',
                ],
            ],

        ],
        // "html"=>[],
        'css' => "body {background-color:red}",
        "bodyAttributes" => [
            "style" => "background-color:aqua;",
            "class" => "infinitely77777777777"
        ],
        "motions" => "console.log('montions loaded')",

    ]]);
}

function get_body_attributes()
{
    global $post;
    if (!is_singular()) return;

    inf_set_render_state('saved');

    $meta = get_post_meta($post->ID, 'inf_meta', true);
    $bodyAttrs = $meta[inf_get_render_state()]['bodyAttributes'] ?? [];
    unset($bodyAttrs['class']); // handled by body_class
    // var_dump($bodyAttrs ,inf_get_render_state());
    $attrsStr = '';
    foreach ($bodyAttrs as $key => $value) {
        $attrsStr .= ' ' . esc_attr($key) . '="' . esc_attr($value) . '"';
    }


    return $attrsStr ?? '';
}

function inf_encode_attribute_value($value)
{
    return strtr((string) $value, [
        '$'  => '$dollar;',
        '&'  => '$amp;',
        '"'  => '$qoute;',
        "'"  => '$apos;',
        '<'  => '$lt;',
        '>'  => '$gt;',
    ]);
}

function inf_decode_attribute_value($value)
{
    return strtr((string) $value, [
        '$dollar;' => '$',
        '$amp;'    => '&',
        '$qoute;'  => '"',
        '$apos;'   => "'",
        '$lt;'     => '<',
        '$gt;'     => '>',
    ]);
}

function inf_render_components(array $components, string $save_state = 'saved'): string
{
    $html = '';
    $inf_config = get_option('inf_config');


    apply_filters('inf_before_render_components', null, $components);
    foreach ($components as $component) {
        $html .= inf_render_component($component, $save_state, $inf_config, $components);
    }

    return $html;
}

function inf_render_component(array $component, string $save_state = 'saved', $inf_config, array $all_components = []): string
{
    // var_dump($all_components);
    // var_dump($component);
    // 🔥 EARLY OVERRIDE POINT
    // $components_for_filter = array_values($all_components); // re-index numeric keys
    $override = apply_filters('inf_render_component', false, $component, $save_state, $inf_config, $all_components);
    // var_dump('override', $override);
    if (is_string($override)) {
        return $override;
    }
    $condition = true;
    // echo '<br/>';
    // var_dump($component);
    // echo '<br/>';

    // Text node
    if (($component['type'] ?? '') === 'textnode') {
        // $component['html'] = $component['content'];
        // return $component;
        return $component['content'] ?? '';
    }

    $tag = $component['tagName'] ?? 'div';

    // Attributes
    $attrs = '';
    if (!empty($component['attributes'])) {
        $attributes = $component['attributes'];
        $motions = $inf_config['motions'] ?? null;
        $motion_id = $attributes['motion-id'] ?? null;
        $main_motion_id = $attributes['main-motion-id'] ?? null;
        $instance_id = $attributes['motion-instance-id'] ?? null;

        // if ($attributes) {
        //     foreach ($attributes as $key => $value) {
        //         $val = html_entity_decode($value);
        //         $key_decoded = html_entity_decode($key);

        //         // 🚨 FIX: If the value is a JSON object/array, wrap it in SINGLE quotes
        //         if (is_string($val) && (str_starts_with($val, '{') || str_starts_with($val, '['))) {
        //             // Remove any existing quotes to prevent breaking out of the single quotes
        //             $val = trim($val, '"\'');
        //             $attrs .= ' ' . esc_attr($key_decoded) . "='" . esc_attr($val) . "'";
        //         } else {
        //             $attrs .= ' ' . esc_attr($key_decoded) . '="' . esc_attr($val) . '"';
        //         }
        //     }
        // }

        // var_dump('render mo',$inf_config);
        if ($motions && is_array($motions) && !empty($motions)) {
            if (!empty($motions[$motion_id])) {
                if ($motions[$motion_id]['isLoop']) {
                    $attributes['v-gsap'] = $motions[$motion_id]['script_for_wp'];
                } else {

                    inf_motions_registry($motions[$motion_id]['script_for_wp']);
                }
            } else {
                unset($attributes[$motion_id]);
            }
            // var_dump(($motions[$main_motion_id]['instances'] ?? [])[$instance_id] ?? null);
            if (!empty(($motions[$main_motion_id]['instances'])[$instance_id] ?? null)) {
                if ($motions[$main_motion_id]['isLoop']) {
                    $attributes['v-gsap'] = $motions[$main_motion_id]['script_for_wp'];
                } else {
                    inf_motions_registry($motions[$main_motion_id]['instances'][$instance_id]['script_for_wp']);
                }
            } else {
                unset($attributes[$main_motion_id]);
                unset($attributes[$instance_id]);
            }
        } else {
            unset($attributes[$motion_id]);
            unset($attributes[$main_motion_id]);
            unset($attributes[$instance_id]);
        }

        $interactions = $inf_config['interactions'] ?? null;
        $interaction_id = $attributes['interaction-id'] ?? null;
        $main_interaction_id = $attributes['main-interaction-id'] ?? null;
        $interaction_instance_id = $attributes['interaction-instance-id'] ?? null;
        if ($interactions && is_array($interactions) && !empty($interactions)) {
            if ($interaction_id) {
                $current_interactions = $interactions[$interaction_id] ?? null;
                if (is_array($current_interactions)) {
                    foreach ($current_interactions as  $interaction) {
                        if (is_array($interaction['attr_for_wp'])) {
                            foreach ($interaction['attr_for_wp'] as $key => $value) {
                                $attributes[$key] = $value;
                                // var_dump('value', $attributes);
                            }
                        }
                    }
                }
            }

            if ($main_interaction_id) {
                $current_interactions = $interactions[$main_interaction_id] ?? null;
                if (is_array($current_interactions)) {
                    foreach ($current_interactions as  $interaction) {
                        $current_instance = $interaction['instances'] ?? null;
                        $attr_for_wp = $current_instance[$interaction_instance_id]['attr_for_wp'] ?? null;

                        if (is_array($current_instance) && is_array($attr_for_wp)) {
                            foreach ($attr_for_wp as $key => $value) {
                                $attributes[$key] = $value;
                                // var_dump('instance', $current_instance );
                            }
                        }
                    }
                }
            }
        } else {
            unset($attributes[$interaction_id]);
            unset($attributes[$main_interaction_id]);
            unset($attributes[$interaction_instance_id]);
        }

        // global $inf_context;
        // $inf_if_json = $attributes['inf-if-json'] ?? null;

        // if ($inf_if_json) {
        //     $json_conditions = $inf_config['conditions'][$inf_if_json]['conditions'] ?? [];
        //     $condition_value = null;
        //     $logic = null;

        //     foreach ($json_conditions as $value) {

        //         // Logic operator
        //         if (is_string($value)) {
        //             $logic = strtolower($value); // and / or
        //             continue;
        //         }

        //         // Condition object
        //         if (is_array($value)) {

        //             // $var = inf_render_tokens('{{' . ($value['var'] ?? '') . '}}', $inf_context);
        //             // Replace with:
        //             $var_raw = $value['var'] ?? '';
        //             // Support both formats: "user.roles" and "{{user.roles}}"
        //             if (strpos($var_raw, '{{') !== false) {
        //                 $var = inf_render_tokens($var_raw, $inf_context);
        //             } else {
        //                 $var = inf_render_tokens('{{' . $var_raw . '}}', $inf_context);
        //             }
        //             $op  = $value['operator'] ?? '';
        //             $val = $value['value'] ?? '';

        //             $current = inf_get_condition_value($var, $op, $val);

        //             if ($condition_value === null) {
        //                 $condition_value = $current;
        //             } else {
        //                 if ($logic === 'and') {
        //                     $condition_value = $condition_value && $current;
        //                 } elseif ($logic === 'or') {
        //                     $condition_value = $condition_value || $current;
        //                 }
        //             }
        //         }
        //     }


        //     unset($attributes['inf-if-json']);
        //     unset($attributes['inf-if']);
        //     // var_dump('$condition_value', $condition_value);
        //     // $attributes['inf-if'] = $condition_value;
        //     $condition = $condition_value;
        // }


        global $inf_context;

        $inf_if_json = $attributes['inf-if-json'] ?? null;

        if ($inf_if_json) {
            $json_conditions = $inf_config['conditions'][$inf_if_json]['conditions'] ?? [];

            $condition_value = null;
            $logic = 'and';

            foreach ($json_conditions as $item) {

                // Handle AND / OR
                if (is_string($item)) {
                    $logic = strtolower(trim($item));
                    continue;
                }

                if (!is_array($item)) {
                    continue;
                }

                // Resolve the variable using the CURRENT loop context
                $var_raw = trim((string) ($item['var'] ?? ''));

                if ($var_raw === '') {
                    continue;
                }

                if (strpos($var_raw, '{{') !== false) {
                    $var = inf_render_tokens($var_raw, $inf_context);
                } else {
                    $var = inf_render_tokens(
                        '{{' . $var_raw . '}}',
                        $inf_context
                    );
                }

                // Resolve dynamic comparison values too
                $val = $item['value'] ?? '';

                if (is_string($val) && strpos($val, '{{') !== false) {
                    $val = inf_render_tokens($val, $inf_context);
                }

                $op = $item['operator'] ?? '';

                // Evaluate this condition
                $current = inf_get_condition_value($var, $op, $val);

                if ($condition_value === null) {
                    $condition_value = $current;
                } elseif ($logic === 'or') {
                    $condition_value = $condition_value || $current;
                } else {
                    $condition_value = $condition_value && $current;
                }
            }

            unset($attributes['inf-if-json']);
            unset($attributes['inf-if']);

            // No valid conditions means do not render
            $condition = $condition_value ?? false;
        }


        // $inf_if = html_entity_decode($attributes['inf-if'] ?? '');
        // if (isset($inf_if)) {
        //     // var_dump(inf_eval_expression(inf_render_tokens($inf_if, $inf_context, true)));
        //     // $inf_if = (inf_render_tokens($inf_if, $inf_context, true));
        //     // $attributes['inf-if'] = $inf_if;
        //     // $inf_if = inf_eval_expression($inf_if);
        //     // unset($attributes['inf-if']);
        //     // $condition = $inf_if;
        // }


        foreach ($attributes as $key => $value) {
            if (!is_scalar($value) && $value !== null) {
                continue;
            }

            // Decode entities received from the builder.
            $value = html_entity_decode(
                (string) $value,
                ENT_QUOTES | ENT_HTML5,
                'UTF-8'
            );

            // Escape for HTML attribute context.
            $value = htmlspecialchars(
                $value,
                ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5,
                'UTF-8',
                true
            );

            // Use SINGLE quotes around the HTML attribute.
            $attrs .= ' ' . esc_attr($key) . "='" . $value . "'";
        }
    }

    if (($component['classes'] ?? null) && is_array($component['classes'] ?? null)) {
        $attrs .= ' ' . esc_attr('class') . '=\'' . esc_attr(implode(' ', $component['classes'])) . '\'';
    }


    // Children
    if (!$condition) {
        return '';
    }
    $children = $component['components'] ?? [];
    $inner = '';

    foreach ($children as $child) {
        $inner .= inf_render_component($child, $save_state, $inf_config, $all_components);
    }

    $content = ($component['content'] ?? '') . $inner;

    $output = "<{$tag}{$attrs}>{$content}</{$tag}>";
    // $component['html'] = $output;
    return $output;
}

/**
 * Get all components by attribute.
 *
 * @param array  $components The components array to search.
 * @param string $attr_name  The attribute name to match.
 * @param mixed  $attr_val   Optional. The attribute value to match. Default null (match any value).
 *
 * @return array Filtered array of components.
 */
function get_components_by_attribute(array $components, string $attr_name, $attr_val = null): array
{
    $found = [];

    foreach ($components as $component) {
        $attributes = $component['attributes'] ?? [];

        // Match by attribute name
        if (array_key_exists($attr_name, $attributes)) {
            // If $attr_val is provided, check the value
            if ($attr_val === null || $attributes[$attr_name] == $attr_val) {
                $found[] = $component;
            }
        }

        // Recurse into child components
        if (!empty($component['components']) && is_array($component['components'])) {
            $found = array_merge($found, get_components_by_attribute($component['components'], $attr_name, $attr_val));
        }
    }

    return $found;
}
