<?php

/**
 * inf-ssr: Server-Side Render external API data on ANY element
 * 
 * Just add inf-ssr-url to any HTML element to fetch data and inject it 
 * into the context for that element and all its children.
 * 
 * Attributes:
 *   - inf-ssr-url:            The API endpoint to fetch
 *   - inf-ssr-method:         GET | POST | PUT | PATCH | DELETE (default: GET)
 *   - inf-ssr-headers:        JSON string of headers
 *   - inf-ssr-body:           JSON string of POST body (optional)
 *   - inf-ssr-response-var:   Variable name to inject into context (default: "response")
 *   - inf-ssr-response-path:  Dot-notation path to extract from response
 *   - inf-ssr-timeout:        Request timeout in seconds (default: 20)
 */

// Internal SSR attributes to strip before rendering the final HTML tag
define('INF_SSR_ATTRS', [
    'inf-ssr-url', 'inf-ssr-method', 'inf-ssr-headers', 'inf-ssr-body', 'inf-ssr-timeout',
    'inf-ssr-response-var', 'inf-ssr-response-path',
]);

/**
 * Fetch external API and return decoded response
 */
function inf_ssr_fetch($attributes)
{
    $url        = $attributes['inf-ssr-url'] ?? '';
    $method     = strtoupper($attributes['inf-ssr-method'] ?? 'GET');
    $headers    = json_decode($attributes['inf-ssr-headers'] ?? '{}', true) ?: [];
    $body       = $attributes['inf-ssr-body'] ?? null;
    $timeout    = (int) ($attributes['inf-ssr-timeout'] ?? 20);

    if (empty($url)) return null;

    $args = [
        'method'  => $method,
        'headers' => $headers,
        'timeout' => $timeout,
    ];

    if ($body && in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'])) {
        $args['body'] = is_string($body) ? $body : json_encode($body);
        
        $has_content_type = false;
        foreach (array_keys($headers) as $key) {
            if (strtolower($key) === 'content-type') {
                $has_content_type = true;
                break;
            }
        }
        if (!$has_content_type) {
            $args['headers']['Content-Type'] = 'application/json';
        }
    }

    $response_wp = wp_remote_request($url, $args);

    if (is_wp_error($response_wp)) {
        return null;
    }

    $body_raw = wp_remote_retrieve_body($response_wp);
    $decoded  = json_decode($body_raw, true);

    return is_array($decoded) ? $decoded : null;
}

/**
 * Main inf-ssr filter — triggers on ANY element that has inf-ssr-url
 */
add_filter('inf_render_component', function ($any, $component, $save_state, $inf_config, $components) {

    $attributes = $component['attributes'] ?? [];
    
    // 🔥 ONLY trigger if this element has inf-ssr-url
    if (empty($attributes['inf-ssr-url'])) {
        return $any; // Let standard rendering handle it
    }

    global $inf_context;
    $context_pushed = false;
    $original_context = $inf_context;

    $response_var  = $attributes['inf-ssr-response-var'] ?? 'response';
    $response_path = $attributes['inf-ssr-response-path'] ?? null;

    // 1. Fetch the API
    $fetched = inf_ssr_fetch($attributes);
    
    if ($fetched !== null) {
        // 2. Extract nested path if specified (e.g., "data.products")
        $data_to_inject = $response_path
            ? inf_get_by_path($fetched, $response_path)
            : $fetched;

        if ($data_to_inject !== null) {
            // 3. 🔥 PUSH: Save context and inject response variable
            $inf_context[$response_var] = $data_to_inject;
            $context_pushed = true;
        }
    }
 // 4. Strip SSR attributes so they don't leak into the final HTML output
    $clone = $component;
    foreach (INF_SSR_ATTRS as $attr) {
        unset($clone['attributes'][$attr]);
    }

    // 5. Render the HTML tree (children render, but {{tokens}} remain as raw text)
    $rendered_html = inf_render_component($clone, $save_state, $inf_config, $components);

    // 🔥 6. CRITICAL FIX: Resolve tokens NOW while the SSR context is still active!
    // If we don't do this, the context gets popped below, and the global 
    // inf_render_tokens at the end of the page won't find 'apid' anymore.
    $html = inf_render_tokens($rendered_html, $inf_context);

    // 7. 🔥 POP: Restore context
    if ($context_pushed) {
        $inf_context = $original_context;
    }

    return $html;

}, 10, 5);