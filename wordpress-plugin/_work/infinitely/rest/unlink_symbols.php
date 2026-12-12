<?php

add_action('rest_api_init', function () {
    register_rest_route(MAIN_ENDPOINT_NAME, '/symbols/remove-references', [
        'methods'             => 'POST',
        'callback'            => 'inf_remove_symbol_references_endpoint',
        'permission_callback' => 'inf_query_permission',
    ]);
});


function inf_remove_symbol_references_endpoint(WP_REST_Request $request)
{
    $symbolIds = $request->get_param('symbol_ids');

    if (!is_array($symbolIds)) {
        $symbolIds = [$symbolIds];
    }

    $symbolIds = array_unique(array_values(array_filter(
        array_map('sanitize_text_field', $symbolIds),
        static fn($id) => $id !== ''
    )));

    if (empty($symbolIds)) {
        return new WP_Error(
            'missing_symbol_ids',
            'symbol_ids is required.',
            ['status' => 400]
        );
    }

    /*
     * Get all posts containing inf_meta.
     *
     * We intentionally don't search inside the JSON/serialized value
     * because the exact database representation can vary.
     */
    $posts = get_posts([
        'post_type'      => 'any',
        'post_status'    => 'any',
        'posts_per_page' => -1,
        'fields'         => 'ids',
        'meta_key'       => 'inf_meta',
        'no_found_rows'  => true,
    ]);

    $updatedPosts = [];

    foreach ($posts as $postId) {

        $meta = get_post_meta($postId, 'inf_meta', true);

        /*
         * inf_meta can already be an array when WordPress
         * automatically unserializes post meta.
         */
        if (is_string($meta)) {
            $decoded = json_decode($meta, true);

            if (json_last_error() === JSON_ERROR_NONE) {
                $meta = $decoded;
            }
        }

        if (!is_array($meta)) {
            continue;
        }

        $changed = false;

        /*
         * saved -> html -> components
         */
        if (
            isset($meta['saved']['html']) &&
            is_array($meta['saved']['html'])
        ) {
            inf_remove_symbol_references_recursive(
                $meta['saved']['html'],
                $symbolIds,
                $changed
            );
        }

        /*
         * before_save -> html -> components
         */
        if (
            isset($meta['before_save']['html']) &&
            is_array($meta['before_save']['html'])
        ) {
            inf_remove_symbol_references_recursive(
                $meta['before_save']['html'],
                $symbolIds,
                $changed
            );
        }

        /*
         * Only update the post if something was actually removed.
         */
        if ($changed) {
            update_post_meta(
                $postId,
                'inf_meta',
                wp_json_encode($meta)
            );

            $updatedPosts[] = $postId;
        }
    }

    return rest_ensure_response([
        'success' => true,
        'updated' => count($updatedPosts),
        'posts'   => $updatedPosts,
        'symbol_ids'=>$symbolIds
    ]);
}


/**
 * Recursively remove inf-symbol-id from GrapesJS components.
 */
function inf_remove_symbol_references_recursive(
    array &$components,
    array $symbolIds,
    bool &$changed
) {
    foreach ($components as &$component) {

        /*
         * Remove the symbol reference from this component.
         */
        if (
            isset($component['attributes']) &&
            is_array($component['attributes']) &&
            isset($component['attributes']['inf-symbol-id'])
        ) {
            $symbolId = (string) $component['attributes']['inf-symbol-id'];

            if (in_array($symbolId, $symbolIds, true)) {
                unset($component['attributes']['inf-symbol-id']);

                $changed = true;
            }
        }

        /*
         * Recursively inspect nested components.
         */
        if (
            isset($component['components']) &&
            is_array($component['components'])
        ) {
            inf_remove_symbol_references_recursive(
                $component['components'],
                $symbolIds,
                $changed
            );
        }
    }

    unset($component);
}
