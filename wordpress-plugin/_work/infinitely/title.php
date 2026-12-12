<?php
/**
 * Remove site name from <title> tag for Infinitely Studio pages
 */
add_filter('document_title_parts', function($title_parts) {
    global $post;
    
    if (!$post) return $title_parts;
    
    // 🔥 Read from isolated inf_helmet
    $helmet = get_post_meta($post->ID, 'inf_helmet', true);
    
    if (!empty($helmet) && is_array($helmet)) {
        $helmet_title = $helmet['title'] ?? null;
        
        if ($helmet_title) {
            return [ 'title' => $helmet_title ];
        }
        
        return [ 'title' => $post->post_title ];
    }
    
    return $title_parts;
});

/**
 * Remove separator completely
 */
add_filter('document_title_separator', function($sep) {
    global $post;
    
    if (!$post) return $sep;
    
    $inf_meta = get_post_meta($post->ID, 'inf_meta', true);
    
    if (!empty($inf_meta) && is_array($inf_meta)) {
        return '';
    }
    
    return $sep;
});