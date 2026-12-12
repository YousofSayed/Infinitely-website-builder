# petite-vue-animated

## Shipped API

This file is the classic browser script at `public/scripts/petite-vue-animated.js`. It registers one directive, `v-auto-animate`, through FormKit's `autoAnimate` runtime.

```js
window.PetiteVueAutoAnimate.registerDirective(app);
```

`public/scripts/initPVue.js` and `public/scripts/pvMount.js` already call this. Do not add another copy through project library records; `public/scripts/auto-animate.js` is always injected by the builder and exposes `window.autoAnimate`.

## Canvas syntax

Put the directive on the container whose direct children change:

```html
<ul v-scope="listState()" v-auto-animate="true">
  <li v-for="item in items" v-bind:key="item.id">${ item.title }</li>
</ul>
```

- `v-auto-animate="true"` enables the default 250 ms / `ease-in-out` transition.
- `v-auto-animate="false"` is a no-op.
- An object config is passed through to `autoAnimate(el, config)` when it has `duration`, `easing`, or `disrespectUserMotionPreference`.
- Otherwise an object config is treated as custom keyframes with `add`, `remove`, `remain`, `duration`, and `easing`.
- The directive initializes only once per element (`el.__autoAnimated`); later value changes do not reconfigure it.
- Petite-vue must be enabled. The auto-animate runtime has no separate project setting.

Do not put the directive on each repeated child or on `<template>`. Do not send `v-*` attributes through `update_attributes`; write them in the HTML source or use the typed MCP directive tools.

## Removed legacy documentation

Earlier revisions of this document described `registerAnimatedDirectives`, `v-in`, `v-out`, and `v-animated-if`. Those APIs are not shipped in `public/scripts/petite-vue-animated.js` and must not be used in generated pages.
