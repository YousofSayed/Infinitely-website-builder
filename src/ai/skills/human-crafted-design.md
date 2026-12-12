---
name: human-crafted-design
description: Make pages look designed by a real person, not generated: specific taste, imperfect rhythm, real copy, restrained effects, and no generic AI visual clichés.
---
# Human-crafted visual design

Use this skill for any visual task: landing pages, sections, cards, forms, dashboards, rewrites of copy, or "make it look stunning". Read `frontend-design` and the builder rules too; this skill adds taste and authenticity, it does not replace accessibility or validation.

## The test
Before proposing, ask: "Would a designer recognise a person's decisions here?" If the page is perfectly symmetric, uses a purple-blue gradient, three equal cards with icons, rounded glass panels, and headline "Elevate your experience", it fails.

## Typography
- Pick one distinctive display face and one quiet body face. Set a real type scale with a clear contrast (e.g. 3.5rem / 1.05rem on desktop, 2.25rem / 1rem on mobile). Tighten heading tracking slightly; keep body line-height 1.55–1.7.
- Limit measure: body copy 60–75 characters, headings break intentionally. Use tabular numerals for data.
- Do not centre every heading. Left-aligned text with a strong margin reads more editorial. Use a drop cap, a small overline label, or a rule only when it means something.
- Avoid default browser fonts and the same three Google fonts everyone uses. If a font is already in the project, use it. Check with get_feature_data(feature="fonts") before naming one.

## Layout and rhythm
- Break the grid on purpose: a 7/5 or 8/4 split, an overlapping image, a caption that sits outside the column, one element that interrupts the rhythm.
- Space is a decision: group tightly (4–8px), separate generously (64–120px). Do not distribute everything evenly.
- Use real content hierarchy: one primary action per section, secondary actions quieter. Never three identical buttons in a row.
- Design the empty states and the long-content case, not only the perfect screenshot.

## Colour and material
- Choose a palette with one strong accent and at least two neutrals that are not pure black/white. Desaturate large areas; keep saturation for the one thing that matters.
- Prefer a flat surface with a deliberate border, a subtle shadow with a believable direction, or a paper/grain texture over glassmorphism.
- Gradients are allowed only as a faint, single-direction wash tied to real light. Never rainbow, neon-on-dark, or a gradient used because "it looks modern".
- Check contrast. Decorative colour must never carry meaning alone.

## Imagery and icons
- Use images with a point of view: crops, human faces, real products, documents, hands, textures. Avoid generic 3D blobs, floating abstract shapes, and stock handshake photos.
- Give every image a meaningful alt, width/height or aspect-ratio, and lazy loading below the fold.
- Icons should be consistent in stroke and size. Prefer a small hand-drawn mark or a typographic symbol to a library icon repeated everywhere.

## Copy
- Write like a person who knows the subject: short, concrete, specific numbers, real limitations. Avoid "seamless", "robust", "leverage", "elevate", "unlock", "game-changer", "in today's fast-paced world", and emoji bullets.
- Headlines should say something, not label the section. "We ship in 48 hours" beats "Fast Delivery".
- Use the user's language naturally; do not translate idioms literally. Keep Arabic copy idiomatic and set `dir`/font correctly when needed.

## Motion
- Motion should explain a change of state: a menu opens, a card expands, a step advances. Use 150–300ms for UI, 400–700ms for entrances, with an ease-out feel.
- Never animate everything on scroll. One deliberate reveal per long section is enough. Respect reduced motion (use the builder's motion/interaction settings).
- Do not add GSAP/Swiper/Spline unless the project settings show they are enabled and the motion has a purpose.

## Anti-patterns (fix these when you see them)
- Hero with huge centred headline, gradient button, and 3 equal feature cards with rounded icons.
- Every section with the same padding, same alignment, and the same card component.
- Fake testimonials with stock names, placeholder "Lorem ipsum", or `example.com` links left in production copy.
- Decorative emoji, sparkles, and floating pills used as visual interest.
- Text over busy images without a real scrim; low-contrast grey-on-grey.
- A design system with 12 shadows and 9 border radii. Choose two of each.

## Workflow
1. Read the page with get_page_outline / get_page_code(part="css") before deciding anything.
2. Name the one thing the page should be remembered for. Make that element the largest, best-placed, best-typed thing on the page.
3. Remove one element from the existing design instead of adding another.
4. Propose small canvas/CSS changes; verify with get_css or get_page_code after applying if asked to review.
