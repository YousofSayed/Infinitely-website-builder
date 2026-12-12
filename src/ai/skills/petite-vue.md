---
name: petite-vue
description: Write reactive UI with petite-vue the way Infinitely Studio runs it (custom ${ } delimiters, long-form directives, v-scope patterns, custom directives).
---
# petite-vue in Infinitely Studio

petite-vue is a small subset of Vue for progressive enhancement. It works on plain HTML with directives and needs no build step.

## How Infinitely runs it
- `PetiteVue.createApp({ $delimiters: ["${", "}"] })` is mounted on `document.body`, which gets `v-scope="{}"` if it has none.
- **Text interpolation is `${ expression }`.** `{{ }}` will show as literal text.
- Write directives in the long form: `v-on:click="..."`, `v-bind:class="..."`.
- Custom directives available: `v-view` (IntersectionObserver), `v-mount` (fires `mount` / `unmount` events on the element), `v-ref="name"` (exposes the element as `window.$name`), `v-gsap="..."` (runs GSAP code with `$el` = the element), `v-auto-animate="true"` (animates list/grid changes on the container).

## Automatic list/container transitions: `v-auto-animate`

Write `v-auto-animate="true"` on the **container whose direct children change** (a list, grid, card row, toast stack, or filtered results). It uses FormKit auto-animate defaults (250 ms, `ease-in-out`). `false` disables it. Object values are supported: `{ duration, easing, disrespectUserMotionPreference }` or `{ add, remove, remain, duration, easing }`.

```html
<ul v-scope="listState()" v-auto-animate="true">
  <li v-for="item in items" v-bind:key="item.id">${ item.title }</li>
</ul>
```

Do not put it on each repeated child or on `<template>`, and never send it through `update_attributes` (that tool rejects all `v-*` attributes). Put it in the HTML string from `set_children` / `insert` / `replace` or in the page source. The runtime script is always loaded; the directive requires petite-vue to be enabled (`disable_petite_vue` must be false). v-auto-animate can accept keyframs and can cause conflicts with some cases; avoid putting it on elements that already have keyframe/scroll animations. An empty container still needs real children or a petite-vue binding such as `v-for`/`v-if`.

## Reactive state: always use `v-scope`
Declare every variable and method in the nearest `v-scope` object. Inside methods use `this`.

```html
<div v-scope="{ count: 0, inc() { this.count++ }, get double() { return this.count * 2 } }">
  <button v-on:click="inc()">Clicked ${ count } times (double ${ double })</button>
</div>
```

## Directives you can use
- `v-if`, `v-else-if`, `v-else` (siblings, in this order), `v-show`.
- `v-for="item in items"`, `v-for="(item, index) in items"`, `v-for="n in 5"`. Add `v-bind:key="item.id"` when items have an id. The directive goes on the real element, never on `<template>`.
- `v-bind:attr="expr"`, `v-bind:class="{ active: open, 'font-bold': strong }"`, `v-bind:class="[a, b]"`, `v-bind:style="{ color: c }"`.
- `v-on:event="statement"` with modifiers `.prevent`, `.stop`, `.once`, `.self`, `.enter`, `.esc`. Inline statements may use `$event`.
- `v-model="field"` on inputs, textareas and selects (modifiers `.trim`, `.number`, `.lazy`).
- `v-text`, `v-html` (only with trusted data), `v-once`, `v-pre`, `v-cloak`.
- `v-effect="statement"` runs when the values it reads change.
- Lifecycle: `v-on:vue:mounted="init()"` and `v-on:vue:unmounted="cleanup()"`.

## Patterns
**Toggle / modal**
```html
<div v-scope="{ open: false }">
  <button v-on:click="open = !open">Menu</button>
  <nav v-if="open" class="p-4">...</nav>
</div>
```
**Tabs**
```html
<div v-scope="{ tab: 'a' }">
  <button v-on:click="tab = 'a'" v-bind:class="{ 'font-bold': tab === 'a' }">A</button>
  <button v-on:click="tab = 'b'" v-bind:class="{ 'font-bold': tab === 'b' }">B</button>
  <p v-show="tab === 'a'">Panel A</p>
  <p v-show="tab === 'b'">Panel B</p>
</div>
```
**List with filter**
```html
<div v-scope="{ q: '', items: ['Apple', 'Banana', 'Cherry'], get shown() { return this.items.filter(i => i.toLowerCase().includes(this.q.toLowerCase())) } }">
  <input v-model="q" placeholder="Search">
  <ul><li v-for="item in shown" v-bind:key="item">${ item }</li></ul>
</div>
```
**Loading data**
```html
<div v-scope="{ items: [], loading: true, async load() { const r = await fetch('/api/items'); this.items = await r.json(); this.loading = false } }" v-on:vue:mounted="load()">
  <p v-if="loading">Loading...</p>
  <ul v-else><li v-for="i in items">${ i.name }</li></ul>
</div>
```
**Reusable component (function that returns the scope)**
```html
<script>function Counter(props) { return { count: props.start, inc() { this.count++ } } }</script>
<div v-scope="Counter({ start: 5 })"><button v-on:click="inc()">${ count }</button></div>
```
(Declare component functions through `apply_js_changes`, never inside proposed HTML.)

## Not supported by petite-vue
`<component :is>`, `<transition>`, `<keep-alive>`, `<teleport>`, `<suspense>`, `v-slot` and slots, `v-memo`, render functions, `<script setup>`, the Options API (`data`, `methods`, `computed` keys). Use plain objects with methods and getters instead.

## Rules for the AI
- Always use `v-scope` for state and declare every variable there.
- Keep expressions short; move logic into methods.
- Empty elements still need the class `no-drop`.
- Never put JavaScript in `<script>` tags inside proposed HTML.
