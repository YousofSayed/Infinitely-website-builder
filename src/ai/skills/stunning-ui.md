---
name: stunning-ui
description: Make UI visually strong, polished, and memorable: clear hierarchy, deliberate typography, restrained color, real spacing rhythm, responsive behavior, and tasteful motion. Use for any visual/page/section/component design task.
---
# Stunning UI

Use this skill whenever the user asks for UI, landing pages, sections, components, redesigns, polish, "make it better", "make it modern", or "make it stunning". Read `human-crafted-design` and `frontend-design` too. This skill is about producing a high-quality visual result inside Infinitely Studio, not a generic mockup.

## First moves

1. **Read before styling.** Call `get_page_outline`, `get_selected_component` if relevant, and `get_page_code(part="css")` / `get_feature_data` as needed. Do not redesign blind.
2. **Check capabilities.** Call `get_project_settings` before using Tailwind, GSAP, Swiper, Spline, or petite-vue. The auto-animate runtime is always loaded, but `v-auto-animate` requires petite-vue.
3. **Pick one direction.** Choose a clear visual direction that fits the product/content: editorial, calm premium, bold product, utilitarian, playful, technical, etc. Do not mix directions in one page.
4. **Make one thing memorable.** Every screen should have one dominant idea: a strong hero composition, a striking type moment, a distinctive layout rhythm, or a clear product story. Not five competing effects.

## Visual system

- **Hierarchy first.** The eye should know what to read first, second, and third. Use size, weight, contrast, spacing, and placement. One primary action per section.
- **Type scale.** Use a deliberate scale, not random sizes. Headlines tight and confident; body readable (1.5-1.7 line-height). Limit body measure to ~60-75ch. Avoid default-looking all-center typography unless the content truly needs it.
- **Spacing rhythm.** Use a consistent spacing scale (4/8px multiples). Group related items tightly; separate sections generously. Uneven, intentional rhythm is better than equal padding everywhere.
- **Color discipline.** Prefer a small palette: 1 accent, strong neutrals, and clear semantic states. Do not invent a new palette per component. Use existing theme variables when available. Keep text contrast at least 4.5:1.
- **Surfaces and depth.** Use borders, subtle shadows, background shifts, and spacing to create depth. Avoid cheap glassmorphism, random gradients, neon glows, and over-rounded everything. Shadows should feel believable and consistent.
- **Layout.** Use grid/flex intentionally. Break symmetry only with purpose: an offset image, a 7/5 split, a sticky detail, a strong caption, or a featured card. Avoid three identical cards with generic icons unless the content demands it.
- **Imagery/icons.** Use meaningful images, real product shots, or intentional abstract visuals. Give images `alt`, dimensions/aspect-ratio, and lazy loading below fold. Icons must be consistent in style, stroke, and size.

## States, responsiveness, and accessibility

- **Responsive by default.** Design mobile-first, then scale up. No fixed heights that break content. Check narrow and wide layouts mentally; use wrap/grid/flex and clamp/relative sizing where appropriate.
- **Interactive states.** Buttons, links, inputs, tabs, cards, and menus need hover, focus-visible, active/selected, and disabled states where relevant. Never remove focus outlines without a clear replacement.
- **Accessibility is part of polish.** Semantic elements, label-input pairing, keyboard reachability, visible focus, contrast, reduced-motion respect, and sensible heading order. Beautiful but unusable is poor UI.
- **RTL/Arabic.** When the project/content is Arabic or RTL, use logical properties (`ms/me/ps/pe`, `text-start/end`), `dir` where appropriate, fonts with Arabic support, and slightly generous line-height.

## Motion and content

- **Motion with purpose.** Animate state changes, hierarchy reveals, or attention cues. Keep UI transitions short (150-300ms) and entrances restrained. One deliberate motion idea beats many.
- **No animation spam.** Do not animate every element on scroll. Avoid stacking auto-animate with existing keyframe/scroll animations; `v-auto-animate` can accept keyframes and can cause conflicts in some cases.
- **Real copy.** Write specific, human copy. Avoid "Elevate your experience", "Unlock potential", "Seamless solution", generic lorem, and fake testimonials. Headlines should say something concrete.

## Infinitely Studio implementation rules

- **Small validated proposals.** Prefer several small canvas/CSS/JS proposals over one giant rewrite. Never clear existing HTML/CSS and stream a full replacement.
- **Canvas is truth.** For the open page, use `get_page_outline` and propose canvas/CSS/JS changes. Do not edit generated `index.html`, `pages/*.html`, preview output, or OPFS-generated files.
- **No-drop.** Give intentionally empty decorative elements `no-drop`.
- **Petite-vue for behavior.** Use long-form `v-on:` / `v-bind:`, `${ }` interpolation, nearest `v-scope`, and no `<script>`/inline handlers. Put heavy logic in page JS.
- **Use builder features.** Prefer themes, interactions, motions, queries/conditions, and project settings over ad-hoc hacks when they fit.

## Before proposing

- Is the hierarchy obvious?
- Is the primary action clear?
- Does it look intentional on mobile and desktop?
- Are contrast, focus, and semantics solid?
- Did I avoid generic AI-template clichés?
- Did I keep the change small, verified, and easy for the user to review?