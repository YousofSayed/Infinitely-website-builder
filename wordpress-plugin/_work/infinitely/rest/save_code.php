<?php
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/save-code', [
        'methods'  => 'POST',
        'callback' => 'inf_save_code',
        'permission_callback' => 'inf_query_permission',
        'args' => [
            'post_id' => [
                'required' => true,
                'type'     => 'integer',
            ],
            'meta' => [
                'required' => true,
                'type'     => 'object',
            ],
            'global' => [
                'required' => true,
                'type'     => 'object',
            ],
            'save_state' => [
                'required' => true,
                'type'     => 'string',
            ],
            // 🔥 NEW: Optional helmet parameter
            'helmet' => [
                'required' => false,
                'type'     => 'object',
            ],
        ],
    ]);
});


function inf_save_code(WP_REST_Request $request)
{
    $post_id = (int) $request->get_param('post_id');
    $meta = (array) $request->get_param('meta');
    $global = (array) $request->get_param('global');
    $save_state =  $request->get_param('save_state');
    $helmet = $request->get_param('helmet'); // 🔥 NEW: Get helmet param

    if (empty($post_id)) {
        return new WP_Error(
            'missing_post_id',
            'Post id is required',
            ['status' => 400]
        );
    }

    $post = get_post($post_id);

    if (empty($post)) {
        return new WP_Error(
            'post_not_founded',
            'Post not founded',
            ['status' => 404]
        );
    }

 
    //handle_meta
    if (!empty($meta) && is_array($meta)) {
        $post_meta = get_post_meta($post_id, 'inf_meta', true);
        $post_meta = is_array($post_meta) ? $post_meta : [];
        foreach ($meta as $key => $value) {
           
            $post_meta[$save_state][$key] = $value;
        }
        update_post_meta($post_id, 'inf_meta', $post_meta);
    }

    //handle_global
    if (!empty($global) && is_array($global)) {
        $js_content  = $global['js']  ?? '';
        $css_content = $global['css'] ?? '';

        $js_post = inf_get_attachment_by_slug('global-js');
        $css_post = inf_get_attachment_by_slug('global-css');

        if (isset($js_post)) {
            $js_file_path = get_attached_file($js_post->ID);
            file_put_contents($js_file_path, $js_content);
        }

        if (isset($css_post)) {
            $css_file_path = get_attached_file($css_post->ID);
            file_put_contents($css_file_path, $css_content);
        }
    }

    // 🔥 NEW: handle_helmet (optional)
    if (!empty($helmet) && is_array($helmet)) {
        // Extract preview_post_id FROM INSIDE helmet
        $preview_post_id = $helmet['preview_post_id'] ?? null;
        unset($helmet['preview_post_id']);

        // Handle Logo Upload
        $logo_url = $helmet['logo'] ?? null;
        $files = $request->get_file_params();

        if (!empty($files['logo'])) {
            require_once ABSPATH . 'wp-admin/includes/file.php';
            require_once ABSPATH . 'wp-admin/includes/media.php';
            require_once ABSPATH . 'wp-admin/includes/image.php';

            $uploaded_file = $files['logo'];

            if ($uploaded_file['error'] === UPLOAD_ERR_OK) {
                $upload = wp_handle_upload($uploaded_file, ['test_form' => false]);

                if (!isset($upload['error'])) {
                    $attachment = [
                        'guid'           => $upload['url'],
                        'post_mime_type' => mime_content_type($upload['file']),
                        'post_title'     => pathinfo($uploaded_file['name'], PATHINFO_FILENAME),
                        'post_content'   => '',
                        'post_status'    => 'inherit',
                    ];

                    $attachment_id = wp_insert_attachment($attachment, $upload['file'], $post_id);

                    if (!is_wp_error($attachment_id)) {
                        $attach_data = wp_generate_attachment_metadata($attachment_id, $upload['file']);
                        wp_update_attachment_metadata($attachment_id, $attach_data);
                        set_post_thumbnail($post_id, $attachment_id);
                        $logo_url = $upload['url'];
                    }
                }
            }
        } elseif (array_key_exists('logo', $helmet)) {
            if (is_string($helmet['logo']) && $helmet['logo'] !== '') {
                $logo_url = sanitize_text_field($helmet['logo']);
            } elseif ($helmet['logo'] === null || $helmet['logo'] === '') {
                delete_post_thumbnail($post_id);
                $logo_url = null;
            }
        }

        // Sanitize helmet data
        $helmet_data = [
            'title'           => sanitize_text_field($helmet['title'] ?? ''),
            'description'     => sanitize_textarea_field($helmet['description'] ?? ''),
            'author'          => sanitize_text_field($helmet['author'] ?? ''),
            'keywords'        => sanitize_text_field($helmet['keywords'] ?? ''),
            'robots'          => sanitize_text_field($helmet['robots'] ?? ''),
            'template'        => sanitize_text_field($helmet['template'] ?? ''),
            'customMetaTags'  => $helmet['customMetaTags'] ?? '',
            'logo'            => $logo_url,
            'is_maintainance' => isset($helmet['is_maintainance'])
                ? rest_sanitize_boolean($helmet['is_maintainance'])
                : false,
        ];

        // Update WordPress core post fields
        $post_update = ['ID' => $post_id];
        $should_update = false;

        if (array_key_exists('title', $helmet)) {
            $post_update['post_title'] = $helmet_data['title'];
            $should_update = true;
        }

        if (array_key_exists('description', $helmet)) {
            $post_update['post_excerpt'] = $helmet_data['description'];
            $should_update = true;
        }

        if (isset($helmet['author']) && is_numeric($helmet['author'])) {
            $author_id = absint($helmet['author']);
            if ($author_id > 0 && get_user_by('id', $author_id)) {
                $post_update['post_author'] = $author_id;
                $should_update = true;
            }
        }

        if ($should_update) {
            wp_update_post(wp_slash($post_update), true);
        }

        // Update inf_template_type meta
        if (array_key_exists('template', $helmet)) {
            $template_val = $helmet_data['template'];
            if (is_array($template_val)) {
                $template_val = reset($template_val) ?: '';
            }
            update_post_meta($post_id, 'inf_template_type', (string) $template_val);
        }

        // Save to separate inf_helmet meta
        update_post_meta($post_id, 'inf_helmet', $helmet_data);

        // Save preview_post_id for inf_template posts
        if ($post->post_type === 'inf_template' && $preview_post_id !== null) {
            if ($preview_post_id > 0 && get_post(absint($preview_post_id))) {
                update_post_meta($post_id, 'inf-template-post-preview-id', absint($preview_post_id));
            } else {
                delete_post_meta($post_id, 'inf-template-post-preview-id');
            }
        }

        // Clear cache
        wp_cache_delete($post_id, 'post_meta');
    }


    return rest_ensure_response([
        'success' => true,
        'post_id' => $post_id,
        'post_meta'=>get_post_meta($post_id, 'inf_meta', true),
        'post_title'=>$post->post_title,
        'post_link'=>get_permalink($post_id),
        'post_type'=>$post->post_type,
        'global' => [
            'js'  => $js_content ?? '',
            'css' => $css_content ?? '',
        ],
        
    ]);
}
// add_action('rest_api_init', function () {

//     register_rest_route(MAIN_ENDPOINT_NAME, '/save-code', [
//         'methods'  => 'POST',
//         'callback' => 'inf_save_code',
//         'permission_callback' => 'inf_query_permission',
//         'args' => [
//             'post_id' => [
//                 'required' => true,
//                 'type'     => 'integer',
//             ],
//             'meta' => [
//                 'required' => true,
//                 'type'     => 'object',
//             ],
//             'global' => [
//                 'required' => true,
//                 'type'     => 'object',
//             ],
//             'save_state' => [
//                 'required' => true,
//                 'type'     => 'string',
//             ],
//         ],
//     ]);
// });


// function inf_save_code(WP_REST_Request $request)
// {
//     $post_id = (int) $request->get_param('post_id');
//     $meta = (array) $request->get_param('meta');
//     $global = (array) $request->get_param('global');
//     $save_state =  $request->get_param('save_state');

//     if (empty($post_id)) {
//         return new WP_Error(
//             'missing_post_id',
//             'Post id is required',
//             ['status' => 400]
//         );
//     }

//     $post = get_post($post_id);

//     if (empty($post)) {
//         return new WP_Error(
//             'post_not_founded',
//             'Post not founded',
//             ['status' => 404]
//         );
//     }

 
//     //handle_meta
//     if (!empty($meta) && is_array($meta)) {
//         $post_meta = get_post_meta($post_id, 'inf_meta', true);
//         $post_meta = is_array($post_meta) ? $post_meta : [];
//         foreach ($meta as $key => $value) {
           
//             $post_meta[$save_state][$key] = $value;
//         }
//         update_post_meta($post_id, 'inf_meta', $post_meta);
//     }

//     //handle_global
//     if (!empty($global) && is_array($global)) {
//         $js_content  = $global['js']  ?? '';
//         $css_content = $global['css'] ?? '';

//         $js_post = inf_get_attachment_by_slug('global-js');
//         $css_post = inf_get_attachment_by_slug('global-css');

//         if (isset($js_post)) {
//             $js_file_path = get_attached_file($js_post->ID);
//             file_put_contents($js_file_path, $js_content);
//         }

//         if (isset($css_post)) {
//             $css_file_path = get_attached_file($css_post->ID);
//             file_put_contents($css_file_path, $css_content);
//         }
//     }


//     return rest_ensure_response([
//         'success' => true,
//         'post_id' => $post_id,
//         'post_meta'=>get_post_meta($post_id, 'inf_meta', true),
//         'post_title'=>$post->post_title,
//         'post_link'=>get_permalink($post_id),
//         'post_type'=>$post->post_type,
//         'global' => [
//             'js'  => $js_content ?? '',
//             'css' => $css_content ?? '',
//         ],
        
//     ]);
// }
