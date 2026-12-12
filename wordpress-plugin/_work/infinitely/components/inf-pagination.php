<?php
// components/inf-pagination.php

// Internal pagination attributes to strip before rendering HTML
define('INF_PAGINATION_ATTRS', [
    'inf-pagination-id',
    'inf-pagination-var',
    'allow-numbers',
    'allow-prev-next',
    'mid-size',
    'end-size',
    'show-dots',
    'show-all-pages', // 🔥 NEW: Render every single page number
]);

add_filter('inf_render_component', function ($any, $component, $save_state, $inf_config, $components) {

    $attributes = $component['attributes'] ?? [];
    $inf_query_id = $attributes['inf-pagination-id'] ?? null;

    // 🔥 TRIGGER ON ANY ELEMENT that has inf-pagination-id
    if (!$inf_query_id) {
        return $any;
    }

    // 🔥 Read from inf_runtime_queries() (stored by inf-query-id filter)
    $wp_q = function_exists('inf_runtime_queries') ? inf_runtime_queries($inf_query_id) : null;
    if (!$wp_q) return $any;

    global $inf_context;

    // 🔥 DYNAMIC VAR NAME (fallback to 'pagination')
    $var_name = $attributes['inf-pagination-var'] ?? 'pagination';

    $allow_numbers   = filter_var($attributes['allow-numbers'] ?? 'false', FILTER_VALIDATE_BOOLEAN);
    $allow_prev_next = filter_var($attributes['allow-prev-next'] ?? 'false', FILTER_VALIDATE_BOOLEAN);
    $show_dots       = filter_var($attributes['show-dots'] ?? 'true', FILTER_VALIDATE_BOOLEAN);
    $show_all_pages  = filter_var($attributes['show-all-pages'] ?? 'false', FILTER_VALIDATE_BOOLEAN); // 🔥 NEW
    
    $mid_size = (int) ($attributes['mid-size'] ?? 1);
    $end_size = (int) ($attributes['end-size'] ?? 1);

    $paged_query_var = max(1, (int) get_query_var('paged', 1));
    $paged = $paged_query_var;
    $max_number = max(1, (int) $wp_q->max_num_pages);

    $items = [];

    // ═══════════════════════════════════════════════════════
    // 🔥 CASE 1: SHOW ALL PAGES (No dots, no windowing)
    // ═══════════════════════════════════════════════════════
    if ($show_all_pages) {
        for ($i = 1; $i <= $max_number; $i++) {
            if ($i === $paged) {
                $items[] = [
                    'type' => 'current',
                    'text' => $i,
                ];
            } else {
                $items[] = [
                    'type' => 'link',
                    'url'  => esc_url(get_pagenum_link($i)),
                    'text' => $i,
                ];
            }
        }
    } 
    // ═══════════════════════════════════════════════════════
    // CASE 2: WINDOWED PAGINATION (WordPress default)
    // ═══════════════════════════════════════════════════════
    else {
        $raw_links = paginate_links([
            'base'      => str_replace($max_number, '%#%', esc_url(get_pagenum_link($max_number))),
            'format'    => '?paged=%#%',
            'current'   => $paged,
            'total'     => $max_number,
            'mid_size'  => $mid_size,
            'end_size'  => $end_size,
            'prev_next' => false,
            'type'      => 'array',
        ]);

        if (is_array($raw_links)) {
            foreach ($raw_links as $link) {
                // Handle dots
                if (strpos($link, 'dots') !== false) {
                    if ($show_dots) {
                        $items[] = ['type' => 'dots', 'text' => '…'];
                    }
                    continue;
                }
                
                // Extract page number text
                if (preg_match('/>(\d+)</', $link, $text_match)) {
                    // Extract URL if exists (current page has no href in WP core)
                    if (preg_match('/href=["\']([^"\']+)["\']/', $link, $url_match)) {
                        $items[] = [
                            'type' => 'link',
                            'url'  => esc_url($url_match[1]),
                            'text' => (int) $text_match[1],
                        ];
                    } else {
                        $items[] = [
                            'type' => 'current',
                            'text' => (int) $text_match[1],
                        ];
                    }
                }
            }
        }
    }

    // Build pagination object
    $pagination = [
        'pagination_links' => $items,
        'allow_numbers'    => $allow_numbers,
        'allow_prev_next'  => $allow_prev_next,
        'show_dots'        => $show_dots,
        'show_all_pages'   => $show_all_pages,
        'query_id'         => $inf_query_id,
        'current'          => $paged,
        'max_number'       => $max_number,
    ];

    if ($allow_prev_next) {
        $prev_num = max(1, $paged - 1);
        $next_num = min($max_number, $paged + 1);
        $pagination['prev_link'] = get_pagenum_link($prev_num);
        $pagination['next_link'] = get_pagenum_link($next_num);
    }

    // 🔥 PUSH: Save context and inject pagination under the DYNAMIC var name
    $original_context = $inf_context;
    $inf_context[$var_name] = $pagination;

    // Strip internal attributes so they don't leak into HTML
    $clone = $component;
    foreach (INF_PAGINATION_ATTRS as $attr) {
        unset($clone['attributes'][$attr]);
    }

    // Render children with enriched context
    $rendered = inf_render_component($clone, $save_state, $inf_config, $components);
    $html = inf_render_tokens($rendered, $inf_context);

    // 🔥 POP: Restore context
    $inf_context = $original_context;

    return $html;

}, 15, 5); // Priority 15 — after inf-query (10) has stored the query