<?php

/**
 * Register REST routes
 */
add_action('rest_api_init', function () {

    // CREATE + UPDATE
    register_rest_route(MAIN_ENDPOINT_NAME, '/option', [
        [
            'methods'  => 'POST',
            'callback' => 'inf_create_option',
            'permission_callback' => 'inf_option_permission',
        ],
        [
            'methods'  => 'PUT',
            'callback' => 'inf_update_option',
            'permission_callback' => 'inf_option_permission',
        ],
    ]);

    // GET + DELETE
    register_rest_route(MAIN_ENDPOINT_NAME, '/option/(?P<name>[a-zA-Z0-9_\-]+)', [
        [
            'methods'  => 'GET',
            'callback' => 'inf_get_option',
            'permission_callback' => 'inf_option_permission',
        ],
        [
            'methods'  => 'DELETE',
            'callback' => 'inf_delete_option',
            'permission_callback' => 'inf_option_permission',
        ],
    ]);
});



/**
 * GET OPTION
 * GET /wp-json/infinitely-api/v1/option/{name}
 */
function inf_get_option(WP_REST_Request $request)
{

    $name = $request['name'];

    if (!$name) {
        return new WP_Error('missing_name', 'Option name is required', ['status' => 400]);
    }

    $value = get_option($name, null);

    if ($value === null) {
        // return new WP_Error('not_found', 'Option not found', ['status' => 404]);
        return [
            'success' => false,
            'message' => 'Option not found',
            'code'    => 404,
            'name'    => $name,
            'value'   => $value
        ];
    }

    return [
        'success' => true,
        'name'    => $name,
        'value'   => $value,
    ];
}

/**
 * CREATE OPTION
 * POST /wp-json/infinitely-api/v1/option
 */
function inf_create_option(WP_REST_Request $request)
{

    $name     = $request->get_param('name');
    $value    = $request->get_param('value');
    $autoload = (bool) $request->get_param('autoload');

    if (!$name) {
        return new WP_Error('missing_name', 'Option name is required', ['status' => 400]);
    }

    if (get_option($name, null) !== null) {
        return new WP_Error('option_exists', 'Option already exists', ['status' => 409]);
    }

    add_option($name, $value, '', $autoload);

    return [
        'success' => true,
        'action'  => 'created',
        'name'    => $name,
    ];
}

/**
 * UPDATE OPTION
 * PUT /wp-json/infinitely-api/v1/option
 */
function inf_update_option(WP_REST_Request $request)
{
    $name  = $request->get_param('name');
    $value = $request->get_param('value');
    $merge = $request->get_param('merge');

    if (!$name) {
        return new WP_Error('missing_name', 'Option name is required', ['status' => 400]);
    }
    $merged_value = null;
    if ($merge) {
        $old_value = get_option('inf_config');
        $merged_value =  array_replace($old_value, $value);
    }

    update_option($name, $merge ? $merged_value : $value, false); // ✅ this works with arrays
    return [
        'success' => true,
        'action'  => 'updated',
        'name'    => $name,
    ];
}


/**
 * DELETE OPTION
 * DELETE /wp-json/infinitely-api/v1/option/{name}
 */
function inf_delete_option(WP_REST_Request $request)
{

    $name = $request['name'];

    if (!$name) {
        return new WP_Error('missing_name', 'Option name is required', ['status' => 400]);
    }

    delete_option($name);

    return [
        'success' => true,
        'action'  => 'deleted',
        'name'    => $name,
    ];
}
