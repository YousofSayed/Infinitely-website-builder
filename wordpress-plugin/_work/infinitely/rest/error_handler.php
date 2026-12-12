<?php
/**
 * Global REST Error Handler for Infinitely Studio
 * Catches ALL errors and returns clean JSON responses
 */

/* ======================================================
 * 1. Start output buffering EARLY to catch stray HTML
 * ====================================================== */
add_action('rest_api_init', function () {
    // Only for REST requests
    if (!defined('REST_REQUEST') || !REST_REQUEST) {
        return;
    }
    
    ob_start();
}, -9999); // Very early priority

/* ======================================================
 * 2. Convert PHP errors to exceptions
 * ====================================================== */
add_action('init', function () {
    if (!defined('REST_REQUEST') || !REST_REQUEST) {
        return;
    }
    
    set_error_handler(function ($severity, $message, $file, $line) {
        // Only convert to exception if error reporting is enabled for this level
        if (!(error_reporting() & $severity)) {
            return false;
        }
        
        throw new ErrorException($message, 0, $severity, $file, $line);
    });
}, 0);

/* ======================================================
 * 3. Catch uncaught exceptions
 * ====================================================== */
add_action('init', function () {
    if (!defined('REST_REQUEST') || !REST_REQUEST) {
        return;
    }
    
    set_exception_handler(function (\Throwable $e) {
        // Clean all output buffers
        while (ob_get_level()) {
            ob_end_clean();
        }
        
        if (!headers_sent()) {
            status_header(500);
            header('Content-Type: application/json; charset=UTF-8');
            
            // CORS (same rules as every REST reply).
            if (function_exists('inf_cors_set_headers')) {
                inf_cors_set_headers();
            }
        }
        
        $is_debug = defined('WP_DEBUG') && WP_DEBUG;
        
        $error = [
            'success' => false,
            'error'   => [
                'code'    => $e->getCode() ?: 'server_error',
                'message' => $e->getMessage(),
                'type'    => get_class($e),
            ],
        ];
        
        if ($is_debug) {
            $error['error']['file'] = $e->getFile();
            $error['error']['line'] = $e->getLine();
            $error['error']['trace'] = array_slice(
                array_map(fn($f) => [
                    'file'     => $f['file'] ?? null,
                    'line'     => $f['line'] ?? null,
                    'function' => $f['function'] ?? null,
                    'class'    => $f['class'] ?? null,
                ], $e->getTrace()),
                0, 10
            );
        }
        
        echo wp_json_encode($error);
        exit;
    });
}, 0);

/* ======================================================
 * 4. Catch FATAL errors (memory, parse, etc.)
 * ====================================================== */
add_action('init', function () {
    register_shutdown_function(function () {
        $error = error_get_last();
        if (!$error) return;
        
        $fatal_types = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR];
        if (!in_array($error['type'], $fatal_types, true)) return;
        
        // Only handle REST requests
        if (!defined('REST_REQUEST') || !REST_REQUEST) return;
        
        // Clean all output buffers
        while (ob_get_level()) {
            ob_end_clean();
        }
        
        if (!headers_sent()) {
            status_header(500);
            header('Content-Type: application/json; charset=UTF-8');
            
            // CORS (same rules as every REST reply).
            if (function_exists('inf_cors_set_headers')) {
                inf_cors_set_headers();
            }
        }
        
        echo wp_json_encode([
            'success' => false,
            'error'   => [
                'code'    => 'fatal_error',
                'message' => $error['message'],
                'type'    => 'fatal',
                'file'    => $error['file'],
                'line'    => $error['line'],
            ],
        ]);
    });
}, 0);

/* ======================================================
 * 5. Clean output before REST response is sent
 * ====================================================== */
add_filter('rest_pre_serve_request', function ($served, $result, $request, $server) {
    // Discard any stray output (var_dump, echo, warnings)
    if (ob_get_length()) {
        ob_end_clean();
    }
    return $served;
}, 1, 4);

/* ======================================================
 * 6. Format WP_Error responses consistently
 * ====================================================== */
add_filter('rest_post_dispatch', function ($response, $server, $request) {
    // Only format error responses
    if ($response->get_status() >= 400) {
        $data = $response->get_data();
        
        // If it's a WP_Error converted to array
        if (is_array($data) && isset($data['code'])) {
            $response->set_data([
                'success'  => false,
                'error'    => [
                    'code'    => $data['code'] ?? 'unknown_error',
                    'message' => $data['message'] ?? 'An error occurred',
                ],
                'endpoint' => $request->get_route(),
                'method'   => $request->get_method(),
            ]);
        }
    }
    
    return $response;
}, 10, 3);