---
name: wordpress-dynamic
description: WordPress projects: queries (WP_Query arguments) and conditions, and how not to invent fields.
---
# WordPress dynamic content

Queries and conditions exist **only in WordPress projects** (`get_project_summary` shows `app_type`).

## Queries (`apply_wp_query`)
- `args_json` holds WP_Query arguments, for example `{"post_type":"post","posts_per_page":3,"order":"DESC","orderby":"date"}`.
- Numbers must be numbers (`posts_per_page`, `paged`, `offset`, `author`, `cat`, ...), booleans must be booleans (`nopaging`, `ignore_sticky_posts`, ...), `order` is `ASC` or `DESC`.
- `posts_per_page: -1` loads everything and can be slow; prefer a limit.
- To update an existing query pass its `query_id` (from `get_feature_data` wp_queries).

## Conditions (`apply_wp_condition`)
- `conditions_json` is a list that alternates rules and the strings `"and"` / `"or"`, and it must end with a rule: `[{"var":"post.title","operator":"contains","value":"Sale"},"and",{"var":"x","operator":"is_not_empty"}]`.
- Operators: equals, not_equals, includes, not_includes, greater, less, greater_equals, less_equals, contains, not_contains, starts_with, ends_with, is_empty, is_not_empty.

## Do not guess
Variable names, post fields and loop syntax depend on the builder. Use `get_builder_docs` (search "wordpress", "query", "loop") and `get_feature_data` to find real names. If you cannot verify one, say so.
