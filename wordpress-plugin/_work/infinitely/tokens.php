<?php

/**
 * Unlimited Dynamic Token Engine
 * - Unlimited context keys
 * - Unlimited depth
 * - Unlimited tokens per string
 * - JS-style logic
 */

/* =========================================================
 * 1) DEEP PATH RESOLVER (JS reduce equivalent)
 * ======================================================= */

// function inf_get_by_path($data, $path)
// {
//     $keys = explode('.', $path);

//     foreach ($keys as $key) {
//         if (is_array($data) && array_key_exists($key, $data)) {
//             $data = $data[$key];
//         } elseif (is_object($data) && isset($data->$key)) {
//             $data = $data->$key;
//         } else {
//             return null;
//         }
//     }

//     return $data;
// }


function inf_get_by_path($data, $path)
{
    $keys = explode('.', $path);

    foreach ($keys as $key) {
        if (is_array($data)) {
            // JavaScript-style array length
            if ($key === 'length') {
                $data = count($data);
            } elseif (array_key_exists($key, $data)) {
                $data = $data[$key];
            } else {
                return null;
            }
        } elseif (is_object($data) && isset($data->$key)) {
            $data = $data->$key;
        } else {
            return null;
        }
    }

    return $data;
}


function get_token($template)
{
    $template =    preg_replace_callback(
        '/\{\{\s*([\w.\-\[\]]+)\s*\}\}/',
        function ($matches) {
            return $matches[1];
        },
        $template
    );

    return $template;
}

function extract_context_tokens($template, $context)
{
    $template = preg_replace_callback(
        '/\{\{\s*([\w.\-\[\]]+)\s*\}\}/',
        function ($matches) use ($context) {
            $value = inf_get_by_path($context, $matches[1]);
            // var_dump('matches " ', $matches);
            if (is_array($value) || is_object($value)) {
                return json_encode($value);
            }

            return (string) ($value ?? '');
        },
        $template
    );

    return $template;
}





function inf_math_parse_primary(array $tokens, int &$position, $context, bool &$valid)
{
    if (!isset($tokens[$position])) {
        $valid = false;
        return null;
    }

    $token = $tokens[$position++];

    if ($token === '(') {
        $result = inf_math_parse_additive($tokens, $position, $context, $valid);

        if (($tokens[$position] ?? null) !== ')') {
            $valid = false;
            return null;
        }

        $position++;

        return $result;
    }

    if (is_numeric($token)) {
        return $token + 0;
    }

    if (preg_match('/^[a-zA-Z_][a-zA-Z0-9_.]*(?:\[\d+\])*$/', $token)) {
        $path = preg_replace('/\[(\d+)\]/', '.$1', $token);
        $value = inf_get_by_path($context, $path);

        if (is_numeric($value)) {
            return $value + 0;
        }
    }

    $valid = false;
    return null;
}

function inf_math_parse_power(array $tokens, int &$position, $context, bool &$valid)
{
    $left = inf_math_parse_primary($tokens, $position, $context, $valid);

    if (!$valid) {
        return null;
    }

    if (($tokens[$position] ?? null) === '**') {
        $position++;

        $right = inf_math_parse_unary($tokens, $position, $context, $valid);

        if (!$valid) {
            return null;
        }

        $left = pow($left, $right);

        if (!is_finite($left)) {
            $valid = false;
            return null;
        }
    }

    return $left;
}

function inf_math_parse_unary(array $tokens, int &$position, $context, bool &$valid)
{
    $operator = $tokens[$position] ?? null;

    if ($operator === '+' || $operator === '-') {
        $position++;

        $value = inf_math_parse_unary($tokens, $position, $context, $valid);

        if (!$valid) {
            return null;
        }

        return $operator === '-' ? -$value : $value;
    }

    return inf_math_parse_power($tokens, $position, $context, $valid);
}

function inf_math_parse_multiplicative(array $tokens, int &$position, $context, bool &$valid)
{
    $left = inf_math_parse_unary($tokens, $position, $context, $valid);

    while ($valid && isset($tokens[$position])) {
        $operator = $tokens[$position];

        if (!in_array($operator, ['*', '/', '%'], true)) {
            break;
        }

        $position++;

        $right = inf_math_parse_unary($tokens, $position, $context, $valid);

        if (!$valid) {
            return null;
        }

        if (($operator === '/' || $operator === '%') && $right == 0) {
            $valid = false;
            return null;
        }

        switch ($operator) {
            case '*':
                $left *= $right;
                break;

            case '/':
                $left /= $right;
                break;

            case '%':
                $left = (int) $left % (int) $right;
                break;
        }
    }

    return $left;
}

function inf_math_parse_additive(array $tokens, int &$position, $context, bool &$valid)
{
    $left = inf_math_parse_multiplicative($tokens, $position, $context, $valid);

    while ($valid && isset($tokens[$position])) {
        $operator = $tokens[$position];

        if (!in_array($operator, ['+', '-'], true)) {
            break;
        }

        $position++;

        $right = inf_math_parse_multiplicative($tokens, $position, $context, $valid);

        if (!$valid) {
            return null;
        }

        if ($operator === '+') {
            $left += $right;
        } else {
            $left -= $right;
        }
    }

    return $left;
}

function inf_evaluate_math_expression($expression, $context)
{
    $expression = trim($expression);

    if ($expression === '') {
        return null;
    }

    $pattern = '/\s*(\d+(?:\.\d+)?|[a-zA-Z_][a-zA-Z0-9_.]*(?:\[\d+\])*|\*\*|[+\-*\/%()])/';

    preg_match_all($pattern, $expression, $matches);

    $tokens = $matches[1] ?? [];

    // Reject unsupported characters and incomplete expressions
    if (
        empty($tokens) ||
        preg_replace('/\s+/', '', $expression) !== implode('', $tokens)
    ) {
        return null;
    }

    $position = 0;
    $valid = true;

    $result = inf_math_parse_additive(
        $tokens,
        $position,
        $context,
        $valid
    );

    if (
        !$valid ||
        $position !== count($tokens) ||
        !is_numeric($result) ||
        !is_finite((float) $result)
    ) {
        return null;
    }

    return $result;
}


/* =========================================================
 * 2) RENDER TOKENS USING PROVIDED CONTEXT
 * ======================================================= */


function inf_render_tokens($template, $context = [], $for_eval = false)
{
    if (!is_string($template)) {
        return $template;
    }

    // $template = html_entity_decode($template);

    if (strpos($template, '{{') !== false) {
        $template = preg_replace_callback(
            '/\{\{\s*([^{}]+?)\s*\}\}/',
            function ($matches) use ($context, $for_eval) {

                $expression = trim($matches[1]);

                // Normal token: {{post.title}}
                if (preg_match('/^[\w.\-\[\]]+$/', $expression)) {
                    $value = inf_get_by_path($context, $expression);

                } else {
                    // Arithmetic expression: {{section_index + 1}}
                    $value = inf_evaluate_math_expression(
                        $expression,
                        $context
                    );
                }

                if (is_array($value) || is_object($value)) {
                    return $for_eval ? json_encode($value) : '';
                }

                if (is_string($value)) {
                    return $for_eval
                        ? "'" . addslashes($value) . "'"
                        : $value;
                }

                return (string) ($value ?? '');
            },
            $template
        );
    }

    if (strpos($template, '<?php') !== false) {
        ob_start();

        try {
            eval('?>' . $template);
        } catch (Throwable $e) {
            ob_end_clean();
            return "PHP Error: " . $e->getMessage();
        }

        $template = ob_get_clean();
    }

    return $template;
}





function inf_build_context($post_id = null, $post_type = null)
{
    global $wpdb;

    $post = $post_id ? get_post($post_id) : get_post();

    /* ======================================================
     * CORE CONTEXT
     * ====================================================== */
    $context = [

        'post' => normalize_post($post_id),

        'user' => wp_get_current_user(),

        'site' => [
            'name'        => get_bloginfo('name'),
            'description' => get_bloginfo('description'),
            'url'         => get_site_url(),
            'home_url'    => home_url(),
            'language'    => get_locale(),
            'charset'     => get_bloginfo('charset'),
            'timezone'    => wp_timezone_string(),
            'admin_email' => get_bloginfo('admin_email'),
        ],

        'theme' => [
            'name'     => wp_get_theme()->get('Name'),
            'version'  => wp_get_theme()->get('Version'),
            'template' => wp_get_theme()->get_template(),
        ],

        'request' => [
            'method'  => $_SERVER['REQUEST_METHOD'] ?? null,
            'uri'     => $_SERVER['REQUEST_URI'] ?? null,
            'query'   => $_GET,
            'post'    => $_POST,
            'cookie'  => $_COOKIE,
            'headers' => function_exists('getallheaders') ? getallheaders() : [],
            'ip'      => $_SERVER['REMOTE_ADDR'] ?? null,
            'agent'   => $_SERVER['HTTP_USER_AGENT'] ?? null,
        ],

        'query' => [
            'id'            => get_queried_object_id(),
            'type'          => get_post_type(),
            'object'        => get_queried_object(),
            'is_home'       => is_home(),
            'is_front_page' => is_front_page(),
            'is_single'     => is_single(),
            'is_singular'     => is_singular(),
            'is_page'       => is_page(),
            'is_archive'    => is_archive(),
            'is_search'     => is_search(),
            'is_404'        => is_404(),
            'is_author'     => is_author(),
            'is_category'   => is_category(),
            'is_tag'        => is_tag(),
            'is_tax'        => is_tax(),
        ],

        'time' => [
            'now'      => current_time('timestamp'),
            'date'     => current_time('Y-m-d'),
            'datetime' => current_time('Y-m-d H:i:s'),
            'year'     => current_time('Y'),
            'month'    => current_time('m'),
            'day'      => current_time('d'),
        ],

        'env' => [
            'php'   => PHP_VERSION,
            'wp'    => get_bloginfo('version'),
            'debug' => WP_DEBUG,
            'https' => is_ssl(),
            'ajax'  => wp_doing_ajax(),
            'rest'  => defined('REST_REQUEST') && REST_REQUEST,
        ],

        'db' => [
            'prefix' => $wpdb->prefix,
            'name'   => DB_NAME,
        ],
    ];

    /* ======================================================
     * FILTER META (PASSED TO FILTER)
     * ====================================================== */
    $filter_meta = isset($post) ?   [
        'post_id'   => $post->ID,
        'post_type' => $post->post_type,
        'post'      => $post,
    ] : [];

    /* ======================================================
     * CONTEXT FILTER (🔥 EXTENSION POINT)
     * ====================================================== */
    $context = apply_filters('inf/context', $context, $filter_meta);

    /* ======================================================
     * POST TYPE ALIAS (MAGIC)
     * Allows {{ product.* }}, {{ course.* }}
     * ====================================================== */
    // $context[$post->post_type] = &$context['post'];
    global $inf_context;
    $inf_context = $context;
    return $context;
}

/* =========================================================
 * 3) TOKEN SCHEMA — DERIVED DYNAMICALLY FROM REAL CONTEXT
 * - Walks whatever inf_build_context() actually returns
 *   (core + anything added via the 'inf/context' filter,
 *   e.g. WooCommerce's 'product' group) so it can never
 *   drift out of sync with what tokens really exist.
 * - 'inf/tokens/schema' filter still exists for add-ons that
 *   want to inject documentation-only tokens not present in
 *   the live context, but it's no longer required for normal
 *   groups like 'product' — those now show up automatically.
 * ======================================================= */

// Whole groups never exposed to the picker (internal/sensitive, not content).
define('INF_TOKENS_EXCLUDED_GROUPS', ['request', 'env', 'db']);

// Leaf key names never exposed, wherever they appear in the tree.
define('INF_TOKENS_EXCLUDED_KEY_PATTERN', '/(pass|secret|activation_key|nonce|^caps$|allcaps|cap_key)/i');



function inf_get_tokens_schema($context, array $options = [])
{
    $options = array_merge([
        'max_depth'      => 5,
        'max_leaves'     => 400,
        'include_arrays' => false,  // 🔥 NEW: default off
    ], $options);

    $flat   = inf_context_to_json($context);
    $count  = 0;
    $groups = [];

    foreach ($flat as $group_key => $group_value) {
        if (in_array($group_key, INF_TOKENS_EXCLUDED_GROUPS, true)) {
            continue;
        }

        $tokens = [];
        inf_walk_tokens_for_schema($group_value, $group_key, $tokens, 1, $options, $count);

        if (!empty($tokens)) {
            $groups[$group_key] = [
                'label'  => inf_humanize_token_key($group_key),
                'tokens' => $tokens,
            ];
        }
    }

    return apply_filters('inf/tokens/schema', $groups, $context);
}



// function inf_walk_tokens_for_schema(
//     $value,
//     $path,
//     array &$tokens,
//     $depth,
//     array $options,
//     int &$count,
//     array &$seen = []
// ) {
//     if ($count >= $options['max_leaves']) {
//         return;
//     }

//     $last_key = substr(
//         $path,
//         strrpos($path, '.') !== false
//             ? strrpos($path, '.') + 1
//             : 0
//     );

//     if (preg_match(INF_TOKENS_EXCLUDED_KEY_PATTERN, $last_key)) {
//         return;
//     }

//     if (is_array($value)) {
//         if ($depth > $options['max_depth']) {
//             return;
//         }

//         // Handle indexed/list arrays.
//         if (array_is_list($value)) {

//             // Expose the array itself as a loopable token.
//             if (
//                 $options['include_arrays'] &&
//                 !isset($seen[$path])
//             ) {
//                 $seen[$path] = true;

//                 $count++;

//                 $tokens[] = [
//                     'key'        => $path,
//                     'label'      => inf_humanize_token_key($path) . ' (array)',
//                     'type'       => 'array',
//                     'live_value' => null,
//                     'resolves'   => !empty($value),
//                     'count'      => count($value),
//                 ];
//             }

//             /*
//              * IMPORTANT:
//              * Inspect EVERY item, not only item 0.
//              *
//              * All items share the .0 token path because the builder
//              * accesses them through the loop variable, not by index.
//              *
//              * The $seen array prevents duplicate tokens while allowing
//              * fields from different array items to be combined.
//              */
//             foreach ($value as $item) {
//                 inf_walk_tokens_for_schema(
//                     $item,
//                     $path . '.0',
//                     $tokens,
//                     $depth + 1,
//                     $options,
//                     $count,
//                     $seen
//                 );

//                 if ($count >= $options['max_leaves']) {
//                     break;
//                 }
//             }

//             return;
//         }

//         // Handle associative arrays.
//         foreach ($value as $key => $item) {
//             inf_walk_tokens_for_schema(
//                 $item,
//                 $path . '.' . $key,
//                 $tokens,
//                 $depth + 1,
//                 $options,
//                 $count,
//                 $seen
//             );

//             if ($count >= $options['max_leaves']) {
//                 break;
//             }
//         }

//         return;
//     }

//     // Handle scalar leaves; each token key is added only once.
//     if (isset($seen[$path])) {
//         return;
//     }

//     $seen[$path] = true;
//     $count++;

//     $tokens[] = [
//         'key'        => $path,
//         'label'      => inf_humanize_token_key($path),
//         'type'       => inf_infer_token_type($value),
//         'live_value' => is_scalar($value) ? (string) $value : null,
//         'resolves'   => ($value !== null && $value !== ''),
//     ];
// }



function inf_walk_tokens_for_schema($value, $path, array &$tokens, $depth, array $options, int &$count)
{
    if ($count >= $options['max_leaves']) {
        return;
    }

    $last_key = substr($path, strrpos($path, '.') !== false ? strrpos($path, '.') + 1 : 0);

    if (preg_match(INF_TOKENS_EXCLUDED_KEY_PATTERN, $last_key)) {
        return;
    }

    if (is_array($value)) {
        if ($depth > $options['max_depth']) {
            return;
        }

        // Expose the length of every array
        if ($count < $options['max_leaves']) {
            $count++;

            $tokens[] = [
                'key'        => $path . '.length',
                'label'      => inf_humanize_token_key($path) . ' Length',
                'type'       => 'integer',
                'live_value' => (string) count($value),
                'resolves'   => true,
            ];
        }

        // Numeric/list arrays — sample item 0 only
        if (array_is_list($value)) {
            // Include the array itself as a loopable token
            if ($options['include_arrays'] && $count < $options['max_leaves']) {
                $count++;

                $tokens[] = [
                    'key'        => $path,
                    'label'      => inf_humanize_token_key($path) . ' (array)',
                    'type'       => 'array',
                    'live_value' => null,
                    'resolves'   => !empty($value),
                    'count'      => count($value),
                ];
            }

            if (!empty($value)) {
                inf_walk_tokens_for_schema(
                    $value[0],
                    $path . '.0',
                    $tokens,
                    $depth + 1,
                    $options,
                    $count
                );
            }

            return;
        }

        // Associative arrays
        foreach ($value as $k => $v) {
            inf_walk_tokens_for_schema(
                $v,
                $path . '.' . $k,
                $tokens,
                $depth + 1,
                $options,
                $count
            );
        }

        return;
    }

    // Leaf value
    $count++;

    $tokens[] = [
        'key'        => $path,
        'label'      => inf_humanize_token_key($path),
        'type'       => inf_infer_token_type($value),
        'live_value' => is_scalar($value) ? (string) $value : null,
        'resolves'   => ($value !== null && $value !== ''),
    ];
}



function inf_humanize_token_key($path)
{
    $last = substr($path, strrpos($path, '.') !== false ? strrpos($path, '.') + 1 : 0);
    $last = str_replace(['_', '-'], ' ', $last);
    return ucwords($last);
}

function inf_infer_token_type($value)
{
    if (is_bool($value))  return 'boolean';
    if (is_int($value))   return 'integer';
    if (is_float($value)) return 'float';
    if ($value === null)  return 'null';
    return 'string';
}

function inf_context_to_json($context)
{
    // Recursive converter
    $convert = function ($value) use (&$convert) {
        if (is_object($value)) {
            // Convert WP_User, WP_Post, WP_Term etc. to array
            if (method_exists($value, 'to_array')) {
                return $value->to_array();
            }
            // Fallback: convert public properties to array
            return array_map($convert, get_object_vars($value));
        } elseif (is_array($value)) {
            return array_map($convert, $value);
        } else {
            return $value; // scalar value
        }
    };

    return $convert($context);
}





/* =========================================================
 * 3) (old static schema removed — see inf_get_tokens_schema()
 *    near inf_build_context(), now derived dynamically)
 * ======================================================= */

add_action('rest_api_init', function () {
    register_rest_route('infinitely-api/v1', '/render-tokens', [
        'methods'             => 'POST',
        'permission_callback' => 'inf_query_permission', // was __return_true — this endpoint eval()s PHP, must not be public
        'args' => [
            'template' => [
                'required' => true,
                'type'     => 'string',
            ],
            'post_id' => [
                'required' => false,
                'type'     => 'integer',
            ],
            'post_type' => [
                'required' => false,
                'type'     => 'string',
            ],
        ],
        'callback' => function ($request) {
            $template  = $request->get_param('template');
            $post_id   = $request->get_param('post_id') ?: null;
            $post_type = $request->get_param('post_type') ?: null;

            // Build context for the post
            $context = inf_build_context($post_id, $post_type);

            // Render tokens
            $output = inf_render_tokens($template, $context);

            return rest_ensure_response([
                'success' => true,
                'output'  => $output,
            ]);
        }
    ]);
});
