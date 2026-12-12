---
name: petite-vue-architecture
description: Architecture for interactive pages: petite-vue handles reactive markup, heavy logic lives in named page-JS functions that v-scope calls.
---
# petite-vue architecture: markup thin, JS heavy

Petite-vue is the first choice for page behaviour in Infinitely Studio. It is progressive enhancement on plain HTML: no build step, no components, no `<script>` in the canvas. Read `petite-vue` for syntax; this skill decides where the code lives.

## The rule
- **Canvas markup:** declarations, bindings and short calls only. `v-scope`, `v-on:click`, `v-model`, `${ }` interpolation.
- **Page JS file (`js/<page>.js` via `apply_js_changes`):** data arrays, formatting, validation, calculations, fetch helpers, timers and all multi-step logic, written as named functions.
- **Never** inline a long expression, a nested ternary chain, a `fetch`, a loop body, or a multi-line handler in an HTML attribute. `prepareHtml` normalises syntax but cannot rescue unreadable logic.

## Shape of a page
```html
<section v-scope="shopState()">
  <input v-model="query" placeholder="Search products" aria-label="Search products">
  <button v-on:click="submitSearch()">Search</button>

  <p v-if="loading">Loading…</p>
  <p v-else-if="error">${ error }</p>
  <ul v-else>
    <li v-for="item in results" v-bind:key="item.id">
      ${ formatTitle(item) } — ${ formatPrice(item.price) }
    </li>
  </ul>
</section>
```

All interpolation uses `${ expression }`. Double braces `{{ }}` show as literal text in this builder. Use long-form `v-on:` / `v-bind:`, never `@click` or `:key`.

```js
// js/index.js — added with apply_js_changes
const shopState = () => ({
  query: "",
  results: [],
  loading: false,
  error: "",
  submitSearch() {
    return runProductSearch(this.query, this);
  },
});

async function runProductSearch(query, state) {
  const term = query.trim();
  if (!term) {
    state.results = [];
    state.error = "";
    return;
  }
  state.loading = true;
  state.error = "";
  try {
    const response = await fetch(`/api/products?q=${encodeURIComponent(term)}`);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    state.results = await response.json();
  } catch (error) {
    state.error = "Could not load products. Try again.";
    console.error(error);
  } finally {
    state.loading = false;
  }
}

const formatTitle = (item) => String(item?.title || "Untitled").slice(0, 80);
const formatPrice = (value) => new Intl.NumberFormat("en", { style: "currency", currency: "USD" }).format(Number(value) || 0);
```

## Conventions
- One root `v-scope` factory per interactive region: `cartState()`, `faqState()`, `formState()`. Keep unrelated state apart.
- Methods use `this` for state and call a plain function for work. Keep functions at top level so they are reusable and testable.
- Return new arrays/objects from functions that transform data so petite-vue sees the change.
- Keep page JS free of `window.parent`, `window.top`, `window.electron` and any desktop API.
- Use `v-if` / `v-for` on a real element, never `<template v-if>` (petite-vue does not support it here).
- Empty elements get `class="no-drop"`.
- Guard long lists: cap rendered rows, use `v-show` for small toggles, and clear timers in an `unmount` handler if you create any.
- Custom directives available: `v-view`, `v-ref`, `v-gsap`, `v-mount`, `v-auto-animate`. Use them only when they explain a real UI state.
- For animated lists, filters, cards, notifications, or reordering, write `v-auto-animate="true"` on the real container, not on its children or `<template>`; never send it through `update_attributes`: `<ul v-scope="listState()" v-auto-animate="true"><li v-for="item in items" v-bind:key="item.id">${ item.title }</li></ul>`. v-auto-animate can accept keyframs and can cause conflicts with some cases; do not combine it with existing keyframe animations on the same elements.

## Workflow
1. Load the `petite-vue` skill for syntax.
2. Check `get_project_settings` to confirm petite-vue and scripting are enabled.
3. Write the JS functions first with `apply_js_changes`; keep them small and named.
4. Then propose the canvas markup with short `v-scope` / `v-on:` calls and `${ }` interpolation.
5. Review with `get_page_code(part="js")` and `get_page_code(part="html")` before declaring the behaviour done.
