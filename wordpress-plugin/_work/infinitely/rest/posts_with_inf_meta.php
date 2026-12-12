<?php
add_action('rest_api_init', function () {
  register_rest_route(MAIN_ENDPOINT_NAME, '/posts-with-inf-meta', [
    'methods'             => 'GET',
    'callback'            => 'inf_get_posts_with_inf_meta',
    'permission_callback' => 'inf_query_permission',
  ]);
});

function inf_get_posts_with_inf_meta(WP_REST_Request $request)
{
  $post_types = get_post_types([], 'names');
  $args = [
    'post_type'      => $post_types,
    'post_status'    => ['publish', 'auto-draft'],
    'posts_per_page' => -1,
    'meta_query'     => [
      [
        'key'     => 'inf_meta',
        'compare' => 'EXISTS',
      ],
    ],
  ];

  $query = new WP_Query($args);
  $data = [];

  foreach ($query->posts as $post) {
    // $raw_meta = get_post_meta($post->ID);
    // $meta = [];

    // foreach ($raw_meta as $key => $values) {
    //   // WordPress returns an array of values for each key.
    //   // Since we use 'single' => true, we just grab the first one.
    //   $val = $values[0] ?? null;

    //   if (is_string($val)) {
    //     $val = maybe_unserialize($val);
    //   }

    //   // Extra safety: if _wp_page_template is somehow still an array in DB, flatten it
    //   if ($key === '_wp_page_template' && is_array($val)) {
    //     $val = is_string($val[0] ?? null) ? $val[0] : 'default';
    //   }

    //   $meta[$key] = $val;
    // }
    // unset($values, $value);

    // // REST base keyword (pages, posts, products, inf_template, etc.)
    // $post_type_obj = get_post_type_object($post->post_type);
    // $rest_base = ($post_type_obj && $post_type_obj->rest_base)
    //   ? $post_type_obj->rest_base
    //   : $post->post_type;

    // // inf_meta once (reuse for helmet)
    // $inf_meta = get_post_meta($post->ID, 'inf_meta', true);

    $data[] = normalize_post_for_rest_response($post);
  }

  return rest_ensure_response($data);
}
