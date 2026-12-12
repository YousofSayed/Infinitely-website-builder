<?php
// 2. Register REST API endpoint
add_action('rest_api_init', function () {
    register_rest_route('infinitely-api/v1', '/connect', [
        'methods' => 'POST',
        'callback' => 'wp_infinitley_connect_user',
        'permission_callback' => '__return_true', // No auth required initially
        'args' => [
            'username' => [
                'required' => true,
                'type' => 'string',
            ],
            'password' => [
                'required' => true,
                'type' => 'string',
            ],
        ],
    ]);
});

// 3. Callback: validate login and return app password
function wp_infinitley_connect_user($request)
{
    $username = $request->get_param('username');
    $password = $request->get_param('password');

    // Authenticate user
    $user = wp_authenticate($username, $password);
    if (is_wp_error($user)) {
        return [
            'success' => false,
            'message' => 'Invalid username or password.',
        ];
    }

    // Ensure Application Passwords class exists
    if (!class_exists('WP_Application_Passwords')) {
        return [
            'success' => false,
            'message' => 'WP version does not support Application Passwords.',
        ];
    }

    $app_name = 'InfinitleyAPI';
    $existing_passwords = $user->get_application_passwords();

    // Return existing password if exists
    if (!empty($existing_passwords)) {
        foreach ($existing_passwords as $app) {
            if ($app['name'] === $app_name) {
                return [
                    'success' => true,
                    'app_password' => $app['password'] ?? '', // old WP may hide it, safe to regenerate
                    'message' => 'App password already exists.',
                ];
            }
        }
    }

    // Generate new App Password using the core class
    list($new_app_pass, $item) = WP_Application_Passwords::create_new_application_password(
        $user->ID,
        ['name' => $app_name]
    );

    if (is_wp_error($new_app_pass)) {
        return [
            'success' => false,
            'message' => 'Failed to generate App Password: ' . $new_app_pass->get_error_message(),
        ];
    }

    return [
        'success' => true,
        'app_password' => $new_app_pass,
        'message' => 'App Password generated successfully.',
    ];
}