---
name: infinitely-interactions
description: How to create event -> action interactions with apply_interaction using the real catalog.
---
# Interactions with apply_interaction

An interaction connects an **event** on a component to one or more **actions**. Only events and actions from the catalog exist.

1. Call `get_interaction_catalog` and copy the event name and the action `label` exactly.
2. Fill each action's parameters (`params_json`) using the parameter names from the catalog. For parameters with options, use one of the listed options.
3. Select the component by id (from `get_page_outline` or the current selection). Interactions cannot be attached to the page wrapper or to a linked instance.
4. A component has at most one interaction per event: a new one for the same event replaces the old one.

## When not to use it
For state that changes what is shown (tabs, toggles, counters, forms, lists) use petite-vue instead: it keeps the markup and the state together.

## Notes
- Actions marked `needs_lookup` use values from the project (for example other components). Ask the user to check them in the Interactions panel after applying.
- Read existing interactions with `get_feature_data` (interactions) first.
