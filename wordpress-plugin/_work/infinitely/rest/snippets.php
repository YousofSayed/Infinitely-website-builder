<?php
/**
 * Code Snippets REST API for Infinitely Studio
 *
 * Endpoints:
 *   GET    /snippets              → list all snippets
 *   POST   /snippets              → create snippet
 *   GET    /snippets/{id}         → get one
 *   PUT    /snippets/{id}         → update
 *   DELETE /snippets/{id}         → delete
 *   POST   /snippets/{id}/execute → execute one
 *   POST   /snippets/execute      → execute by name
 *
 * Auth: inf_query_permission (login + allowed origin) — NO nonce
 *
 * Snippet meta fields:
 *   - code        (string)  PHP code to execute
 *   - description (string)
 *   - hook        (string)  ANY WordPress hook: 'init', 'wp_head', 'wp_enqueue_scripts',
 *                           'woocommerce_before_cart', 'the_content', 'body_class', etc.
 *                           Use 'manual' to only run via API.
 *   - is_filter   (bool)    true = add_filter (must return), false = add_action (echo ok)
 *   - priority    (int)     Hook priority (default 10)
 *   - accepted_args (int)   Number of args the hook passes (default 1)
 *   - enabled     (bool)
 */

/* =========================================================
 * CRUD ROUTES
 * ========================================================= */
add_action('rest_api_init', function () {

    register_rest_route(MAIN_ENDPOINT_NAME, '/snippets', [
        [
            'methods'             => 'GET',
            'permission_callback' => 'inf_query_permission',
            'callback'            => function () {
                return rest_ensure_response([
                    'success'  => true,
                    'snippets' => inf_get_all_snippets(),
                ]);
            },
        ],
        [
            'methods'             => 'POST',
            'permission_callback' => 'inf_query_permission',
            'args'                => [
                'name'          => ['required' => true,  'type' => 'string'],
                'code'          => ['required' => true,  'type' => 'string'],
                'description'   => ['required' => false, 'type' => 'string'],
                'hook'          => ['required' => false, 'type' => 'string'],
                'is_filter'     => ['required' => false, 'type' => 'boolean'],
                'priority'      => ['required' => false, 'type' => 'integer'],
                'accepted_args' => ['required' => false, 'type' => 'integer'],
                'enabled'       => ['required' => false, 'type' => 'boolean'],
            ],
            'callback'            => function (WP_REST_Request $request) {
                $name = sanitize_text_field($request->get_param('name'));

                if (inf_get_snippet_by_name($name)) {
                    return new WP_Error('duplicate', 'Snippet with this name already exists', ['status' => 409]);
                }

                $post_id = wp_insert_post([
                    'post_type'   => 'inf_snippets',
                    'post_title'  => $name,
                    'post_status' => 'publish',
                ]);

                if (is_wp_error($post_id)) return $post_id;

                $snippet_meta = [
                    'code'          => $request->get_param('code'),
                    'description'   => sanitize_text_field($request->get_param('description') ?? ''),
                    'hook'          => sanitize_text_field($request->get_param('hook') ?? 'manual'),
                    'is_filter'     => (bool) ($request->get_param('is_filter') ?? false),
                    'priority'      => (int)  ($request->get_param('priority') ?? 10),
                    'accepted_args' => (int)  ($request->get_param('accepted_args') ?? 1),
                    'enabled'       => (bool) ($request->get_param('enabled') ?? true),
                    'created_at'    => current_time('mysql'),
                ];

                update_post_meta($post_id, 'inf_meta', $snippet_meta);

                return rest_ensure_response([
                    'success' => true,
                    'snippet' => inf_format_snippet($post_id),
                ]);
            },
        ],
    ]);

    register_rest_route(MAIN_ENDPOINT_NAME, '/snippets/(?P<id>\d+)', [
        [
            'methods'             => 'GET',
            'permission_callback' => 'inf_query_permission',
            'callback'            => function (WP_REST_Request $request) {
                $snippet = inf_format_snippet((int) $request->get_param('id'));
                if (!$snippet) {
                    return new WP_Error('not_found', 'Snippet not found', ['status' => 404]);
                }
                return rest_ensure_response(['success' => true, 'snippet' => $snippet]);
            },
        ],
        [
            'methods'             => 'PUT',
            'permission_callback' => 'inf_query_permission',
            'callback'            => function (WP_REST_Request $request) {
                $id   = (int) $request->get_param('id');
                $post = get_post($id);

                if (!$post || $post->post_type !== 'inf_snippets') {
                    return new WP_Error('not_found', 'Snippet not found', ['status' => 404]);
                }

                $name = $request->get_param('name');
                if ($name) {
                    wp_update_post(['ID' => $id, 'post_title' => sanitize_text_field($name)]);
                }

                $current = get_post_meta($id, 'inf_meta', true) ?: [];
                $updates = [];

                foreach (['code', 'description', 'hook', 'is_filter', 'priority', 'accepted_args', 'enabled'] as $field) {
                    $val = $request->get_param($field);
                    if ($val === null) continue;

                    if (in_array($field, ['is_filter', 'enabled'])) $updates[$field] = (bool) $val;
                    elseif (in_array($field, ['priority', 'accepted_args'])) $updates[$field] = (int) $val;
                    elseif (is_string($val)) $updates[$field] = sanitize_text_field($val);
                    else $updates[$field] = $val;
                }

                update_post_meta($id, 'inf_meta', array_merge($current, $updates));

                return rest_ensure_response([
                    'success' => true,
                    'snippet' => inf_format_snippet($id),
                ]);
            },
        ],
        [
            'methods'             => 'DELETE',
            'permission_callback' => 'inf_query_permission',
            'callback'            => function (WP_REST_Request $request) {
                $id   = (int) $request->get_param('id');
                $post = get_post($id);

                if (!$post || $post->post_type !== 'inf_snippets') {
                    return new WP_Error('not_found', 'Snippet not found', ['status' => 404]);
                }

                wp_delete_post($id, true);
                return rest_ensure_response(['success' => true, 'deleted' => $id]);
            },
        ],
    ]);

    register_rest_route(MAIN_ENDPOINT_NAME, '/snippets/(?P<id>\d+)/execute', [
        'methods'             => 'POST',
        'permission_callback' => 'inf_query_permission',
        'callback'            => function (WP_REST_Request $request) {
            return inf_execute_snippet_by_id((int) $request->get_param('id'), $request->get_params());
        },
    ]);

    register_rest_route(MAIN_ENDPOINT_NAME, '/snippets/execute', [
        'methods'             => 'POST',
        'permission_callback' => 'inf_query_permission',
        'args'                => ['name' => ['required' => true, 'type' => 'string']],
        'callback'            => function (WP_REST_Request $request) {
            $name    = sanitize_text_field($request->get_param('name'));
            $snippet = inf_get_snippet_by_name($name);

            if (!$snippet) {
                return new WP_Error('not_found', "Snippet '{$name}' not found", ['status' => 404]);
            }
            return inf_execute_snippet_by_id($snippet['id'], $request->get_params());
        },
    ]);
});

/* =========================================================
 * HELPERS
 * ========================================================= */

function inf_get_all_snippets()
{
    $posts = get_posts([
        'post_type'      => 'inf_snippets',
        'posts_per_page' => -1,
        'post_status'    => 'publish',
        'orderby'        => 'title',
        'order'          => 'ASC',
    ]);
    return array_map('inf_format_snippet', array_column($posts, 'ID'));
}

function inf_format_snippet($post_id)
{
    $post = get_post($post_id);
    if (!$post || $post->post_type !== 'inf_snippets') return null;

    $meta = get_post_meta($post_id, 'inf_meta', true) ?: [];

    return [
        'id'            => $post_id,
        'name'          => $post->post_title,
        'description'   => $meta['description'] ?? '',
        'code'          => $meta['code'] ?? '',
        'hook'          => $meta['hook'] ?? 'manual',
        'is_filter'     => (bool) ($meta['is_filter'] ?? false),
        'priority'      => (int)  ($meta['priority'] ?? 10),
        'accepted_args' => (int)  ($meta['accepted_args'] ?? 1),
        'enabled'       => (bool) ($meta['enabled'] ?? true),
        'created_at'    => $meta['created_at'] ?? $post->post_date,
        'modified_at'   => $post->post_modified,
    ];
}

function inf_get_snippet_by_name($name)
{
    $posts = get_posts([
        'post_type'      => 'inf_snippets',
        'title'          => $name,
        'post_status'    => 'publish',
        'posts_per_page' => 1,
    ]);
    return empty($posts) ? null : inf_format_snippet($posts[0]->ID);
}

/* =========================================================
 * SHARED EXECUTOR (used by manual + dynamic hooks)
 *
 * Variables available inside the snippet:
 *   $context   — Infinitely context (post, user, site, time, ...)
 *   $snippet   — the snippet record itself
 *   $params    — request params (manual execution only)
 *   $args      — array of args passed by the WordPress hook
 *   $post_id   — current post ID
 *   $post      — current WP_Post
 * ========================================================= */
function inf_run_snippet_code(array $snippet, array $hook_args = [], array $params = [])
{
    $code = $snippet['code'] ?? '';
    if (empty($code)) {
        return ['output' => '', 'return' => null, 'error' => null];
    }

    $context  = function_exists('inf_build_context') ? inf_build_context() : [];
    $params   = $params;
    $args     = $hook_args;
    $post_id  = get_the_ID();
    $post     = get_post($post_id);

    $output       = '';
    $return_value = null;
    $error        = null;

    try {
        ob_start();
        $return_value = eval($code);
        $output       = ob_get_clean();
    } catch (Throwable $e) {
        if (ob_get_level()) ob_end_clean();
        $error = [
            'message' => $e->getMessage(),
            'file'    => $e->getFile(),
            'line'    => $e->getLine(),
            'trace'   => $e->getTraceAsString(),
        ];
    }

    return ['output' => $output, 'return' => $return_value, 'error' => $error];
}

/** Manual execution via REST */
function inf_execute_snippet_by_id($id, $params = []){
    $snippet = inf_format_snippet($id);
    if (!$snippet) {
        return new WP_Error('not_found', 'Snippet not found', ['status' => 404]);
    }
    if (!$snippet['enabled']) {
        return new WP_Error('disabled', 'Snippet is disabled', ['status' => 403]);
    }

    $result = inf_run_snippet_code($snippet, [], $params);

    if ($result['error']) {
        return rest_ensure_response([
            'success' => false,
            'error'   => $result['error'],
            'snippet' => $snippet['name'],
        ]);
    }

    return rest_ensure_response([
        'success' => true,
        'snippet' => $snippet['name'],
        'output'  => $result['output'],
        'return'  => $result['return'],
    ]);
}

/* =========================================================
 * 🔥 DYNAMIC HOOK REGISTRATION
 *
 * Runs on `init` priority 5 — early enough to catch any
 * hook that fires after init (wp_head, wp_footer, wp,
 * wp_enqueue_scripts, template_redirect, shutdown,
 * woocommerce_*, tutor_*, any plugin hook, etc.)
 *
 * For each enabled snippet with hook != 'manual':
 *   - is_filter = true  → add_filter, returns value (or $args[0])
 *   - is_filter = false → add_action, echoes output
 * ========================================================= */
add_action('init', function () {
    inf_register_dynamic_snippets();
}, 5);

function inf_register_dynamic_snippets()
{
    $posts = get_posts([
        'post_type'      => 'inf_snippets',
        'posts_per_page' => -1,
        'post_status'    => 'publish',
    ]);

    foreach ($posts as $post) {
        $meta = get_post_meta($post->ID, 'inf_meta', true) ?: [];

        if (empty($meta['enabled']))                  continue;
        if (empty($meta['code']))                     continue;
        $hook = $meta['hook'] ?? 'manual';
        if ($hook === 'manual' || $hook === '')       continue;

        $is_filter     = !empty($meta['is_filter']);
        $priority      = (int) ($meta['priority'] ?? 10);
        $accepted_args = max(1, (int) ($meta['accepted_args'] ?? 1));

        // Build snippet record once, closed over into the callback
        $snippet = [
            'id'   => $post->ID,
            'name' => $post->post_title,
            'meta' => $meta,
            'code' => $meta['code'],
        ];

        $callback = function () use ($snippet, $is_filter, $accepted_args) {
            $hook_args = func_get_args();
            $result    = inf_run_snippet_code($snippet, $hook_args);

            if ($result['error']) {
                if (defined('WP_DEBUG') && WP_DEBUG) {
                    error_log("[inf_snippets] Error in '{$snippet['name']}': " . $result['error']['message']);
                }
                // Filters MUST return something — fall back to the first arg
                return $is_filter ? ($hook_args[0] ?? null) : null;
            }

            if ($is_filter) {
                // Filters: prefer explicit return value, else pass through first arg
                return $result['return'] !== null ? $result['return'] : ($hook_args[0] ?? null);
            }

            // Actions: echo any output produced by the snippet
            if ($result['output'] !== '') {
                echo $result['output'];
            }
            return null;
        };

        if ($is_filter) {
            add_filter($hook, $callback, $priority, $accepted_args);
        } else {
            add_action($hook, $callback, $priority, $accepted_args);
        }
    }
}