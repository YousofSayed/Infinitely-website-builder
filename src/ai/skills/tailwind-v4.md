---
name: tailwind-v4
description: Tailwind CSS v4 reference (utilities that were removed or renamed from v3) for projects that enable Tailwind.
---
# Tailwind CSS v4 in Infinitely Studio

The builder loads Tailwind v4 (browser build) only when **Tailwind is enabled** in the project settings. Check `get_project_settings`. If it is disabled, class names have no effect: use `apply_css_changes` instead.

## Removed in v4 (they do nothing, never write them)
- `bg-opacity-*`, `text-opacity-*`, `border-opacity-*`, `divide-opacity-*`, `ring-opacity-*`, `placeholder-opacity-*`: use an opacity modifier, `bg-black/50`, `text-white/80`.
- `flex-shrink-*` -> `shrink-*`; `flex-grow-*` -> `grow-*`.
- `overflow-ellipsis` -> `text-ellipsis`.
- `decoration-slice` / `decoration-clone` -> `box-decoration-slice` / `box-decoration-clone`.

## Renamed or changed
- Gradients: `bg-gradient-to-r` is now `bg-linear-to-r` (also `bg-linear-45`, `bg-radial`, `bg-conic`). Stops are still `from-*`, `via-*`, `to-*`.
- Scale shift: `shadow-sm` -> `shadow-xs`, `shadow` -> `shadow-sm`; `blur-sm` -> `blur-xs`, `blur` -> `blur-sm`; `rounded-sm` -> `rounded-xs`, `rounded` -> `rounded-sm`.
- `outline-none` now removes the outline style entirely; use `outline-hidden` for the old "hide but stay accessible" behaviour.
- A bare `ring` is 1px now; use `ring-3` for the old 3px ring.
- CSS variables in arbitrary values use parentheses: `bg-(--brand)` instead of `bg-[--brand]`.
- The important modifier goes at the end: `bg-red-500!` (the leading `!bg-red-500` still works).
- Variant stacking reads left to right: `*:first:pt-0`.
- Borders default to `currentColor` (not gray): always set a colour, e.g. `border border-gray-200`.

## Useful modern utilities
`size-*` (width + height), `grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]`, `text-balance`, `text-pretty`, `aspect-video`, `min-h-dvh`, `@container` with `@md:` variants, `dark:` variants, `motion-reduce:`, `inset-x-*`, `gap-*` / `space-y-*`.

## Habits
Mobile first (`md:` and up). Use `gap` rather than margins between siblings. Use colours from Themes variables when a theme exists: `bg-(--color-primary)`.
