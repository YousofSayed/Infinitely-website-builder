# Slider

The **Slider** block displays content as a sequence of slides. Visitors can navigate between slides, swipe through content, and view different amounts of content depending on the screen size.

Use it for image galleries, product carousels, testimonials, featured content, and other horizontally or vertically navigable layouts.

## How to Add a Slider

1. Add **Slider** to your page.
2. Select the Slider and configure the number of slides.
3. Add or edit content inside each slide.
4. Configure navigation, pagination, animation, and other available settings.
5. Adjust the responsive settings for desktop, tablet, and mobile.

The Slider contains individual **Slide** elements. Each slide is a container for the content you want to display together.

## Slider Traits

### Slides

Controls how many slides the Slider contains.

- Enter the desired number.
- Increasing the number creates additional empty slides.
- Decreasing the number removes slides from the end.
- The displayed value updates when slides are added or removed.

**Important:** Reducing the slide count can remove existing slide content from the end of the Slider. Check your content before decreasing this value.

### General Settings

The Slider provides configurable attributes for its behavior. Available controls include the following.

| Trait | Purpose |
|---|---|
| `direction` | Chooses horizontal or vertical movement. |
| `initial-slide` | Sets the initial slide index, starting at `0`. |
| `speed` | Controls the transition duration in milliseconds. |
| `loop` | Enables or disables continuous looping. |
| `rewind` | Allows navigation to return to the beginning or end when reaching a boundary. |
| `effect` | Selects the transition effect. |
| `autoplay` | Controls automatic slide advancement. |
| `navigation` | Controls navigation arrows. |
| `pagination` | Controls slide-position indicators. |

The available settings and their defaults are represented by the Slider's traits and initial attributes. Some settings may depend on the project's slider configuration.

### Additional Behavior Settings

Other available traits let you configure interaction and movement, including:

- Whether visitors can move to the previous or next slide.
- Whether touch movement is enabled.
- Transition speed and swipe sensitivity.
- Slide grouping and spacing.
- Slide offsets and dimensions.
- Automatic height adjustment.
- Whether clicking a slide navigates to it.
- Whether slide movement follows the visitor's finger.
- Resistance when dragging beyond the normal movement limits.

You do not need to configure every setting. Start with the defaults and change only what your design requires.

## Responsive Breakpoints

The Slider provides a dedicated **Breakpoints** section with responsive controls.

### Slides Per View

Controls how many slides are visible at the same time at a particular screen-size breakpoint.

Examples:

- `1` — display one slide at a time.
- `2` — display two slides together.
- `3` — display three slides together.

### Space Between

Controls the spacing between slides at a particular breakpoint.

Use a larger value for separated cards or a smaller value for a compact carousel.

### Configure Responsive Slides

1. Select the Slider.
2. Open the **Breakpoints** section.
3. Select the desired device or responsive breakpoint in the editor.
4. Set **slidesPerView** and **spaceBetween**.
5. Switch to another breakpoint and configure its values independently.
6. Preview the result at each screen size.

The breakpoint controls save their values against the selected responsive breakpoint. Test the published page as well as the editor preview.

## Working with Slides

Each Slide is an individual child element inside the Slider.

You can:

- Add content to a slide.
- Edit the content of an existing slide.
- Reorder slides to change their sequence.
- Remove slides you no longer need.
- Style the content inside each slide.

### Example: Product Carousel

Create a product carousel with four slides:

1. Add a Slider.
2. Set **Slides** to `4`.
3. Place a product image, title, description, and price inside each Slide.
4. Enable navigation and pagination if desired.
5. Set **slidesPerView** to `1` on mobile and `3` on desktop.
6. Adjust **spaceBetween** for the desired card spacing.

This creates a carousel that shows one product at a time on mobile and three products together on larger screens.

### Example: Testimonial Slider

1. Add a Slider.
2. Create one Slide for each testimonial.
3. Add the testimonial text and customer information to each slide.
4. Choose a transition effect.
5. Configure the visible slide count and spacing.
6. Enable navigation or pagination to help visitors move between testimonials.

## Styling Recommendations

For a polished slider:

- Keep slide layouts consistent.
- Use images with consistent proportions.
- Avoid overly long transitions.
- Ensure navigation controls remain visible against the surrounding content.
- Check spacing and text wrapping at smaller screen sizes.
- Avoid placing essential information only in slides visitors may never reach.

## Troubleshooting

### The Slider does not move

Check that the project's slider functionality is enabled and that the Slider is configured correctly. Also check whether movement or touch interaction has been disabled.

### The number of slides is incorrect

Review the **Slides** trait. It reflects the number of child slides and can add or remove them when changed.

### The layout looks wrong on mobile

Open **Breakpoints** and configure **slidesPerView** and **spaceBetween** for the mobile breakpoint. Check the content width and spacing inside each slide as well.

### The wrong slide appears first

Check **initial-slide**. Its value starts at `0`, so the first slide uses index `0`.

### The transition behaves unexpectedly

Review **effect**, **speed**, **loop**, and **rewind**. These settings affect the transition and navigation behavior.

### Changes do not appear in the preview

Confirm that the project's slider functionality is enabled. Then check the selected Slider's attributes and refresh the preview if necessary.

## Related Features

- **Image** — adds images to individual slides.
- **Container** — helps organize content inside a slide.
- **Video** — adds video content to a slide.
- **Section** — lets you organize the slider within your page layout.
