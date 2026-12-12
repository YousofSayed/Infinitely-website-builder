---
name: frontend-design
description: Quality rules for the HTML/CSS you propose: semantics, accessibility, responsive layout, typography, states, RTL.
---
# Frontend design rules

## Structure
- Use semantic elements: `header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, `h1`-`h6` in order (one `h1` per page), `ul`/`ol` for lists, `button` for actions, `a` for navigation.
- Images: always `alt`, give `width`/`height` or an aspect ratio, `loading="lazy"` below the fold. Decorative images get `alt=""`.
- Forms: every input has a `<label>`; use the right `type`, `autocomplete` and `required`.

## Layout and spacing
- Mobile first. Build with flex/grid and `gap`; avoid fixed heights; constrain text width (`max-w-prose`) and page width (`max-w-7xl mx-auto px-4`).
- Use a consistent spacing scale (multiples of 4px) and generous section padding. Align to a grid.
- One clear visual hierarchy per section: heading, supporting text, one primary action.

## Typography and colour
- 2 font sizes for body, 3-4 for headings; line-height 1.5 for body. Keep text contrast at least 4.5:1.
- Take colours and fonts from Themes variables when they exist. Do not invent a new palette for every section.
- Avoid the generic look: no random gradients, no centred-everything, no emoji as icons. Prefer purposeful whitespace and one accent colour.

## States and motion
- Every interactive element has `hover`, `focus-visible` and `disabled` styles. Never remove focus outlines without a replacement.
- Respect `prefers-reduced-motion` (`motion-reduce:`).

## Arabic and RTL projects
- Use `dir="auto"` on user-facing text blocks and logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`) instead of left/right.
- Use a font that supports Arabic, and increase line-height slightly.

## Before you propose
Re-read the user's request, check the selected component, keep the change small, and explain what you changed in one or two sentences.
