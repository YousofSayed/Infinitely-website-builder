---
name: infinitely-motions
description: How to create animations with apply_motion (GSAP) and what is supported.
---
# Motions (GSAP) with apply_motion

Use `apply_motion` for entrance, hover-in and scroll animations instead of writing GSAP in page JavaScript. It is a beta feature: the user can review the result in the Motion panel.

## Shape
`animations` is a list. Each item has:
- `selector`: `"self"` (the component) or a CSS selector.
- `from_json`: the start state, e.g. `{"opacity":0,"y":40}`.
- `to_json`: the end state, e.g. `{"opacity":1,"y":0}` (required).
- `options_json`: `{"duration":0.8,"ease":"power2.out","delay":0.1,"stagger":0.1,"scrollTrigger":{"trigger":"self","start":"top 80%","once":true}}`.
- `position`: timeline position (optional).

## Supported properties
`opacity, autoAlpha, x, y, z, xPercent, yPercent, scale, scaleX, scaleY, rotation, rotationX, rotationY, rotationZ, skewX, skewY, width, height, top, left, right, bottom, color, backgroundColor, borderRadius, borderColor, boxShadow, filter, clipPath, transformOrigin, textContent`. Timing keys (`duration, delay, ease, stagger, repeat, repeatDelay, yoyo, scrollTrigger`) go in `options_json`.
Eases: `none`, `linear`, `power1-4.in/out/inOut`, `back`, `elastic`, `bounce`, `circ`, `expo`, `sine` (e.g. `power2.out`, `back.out(1.7)`).
scrollTrigger keys: `trigger, start, end, scrub, toggleActions, once, pin, markers, toggleClass`.

## Rules
- Durations between 0 and 20 seconds; typical UI motion is 0.3 - 0.9 s.
- One motion per component. If the component already has a motion, tell the user to edit it in the Motion panel.
- Read existing motions with `get_feature_data` (motions) before adding more.
- Animate `opacity` and `transform` properties (x, y, scale, rotation) for smooth results.
