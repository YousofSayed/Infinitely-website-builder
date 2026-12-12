# Responsive Design

Responsive Design in Infinitely Studio lets you preview your page at different viewport sizes and adjust styling for desktop, tablet, mobile, and custom widths.

Use responsive controls to check how your layout behaves at different sizes, identify styling rules for specific viewport ranges, and make adjustments where needed.

## 1. Open Responsive Design controls

1. Open your project in Infinitely Studio.
2. Open the page you want to edit.
3. Find the device controls in the top toolbar above the canvas.
4. Select a device size to preview your page.
5. To change responsive styles, select an element and open the **Styling** panel.

The device controls include Desktop, Tablet, and Mobile, along with custom viewport dimensions.

## 2. Preview Desktop, Tablet, and Mobile

Infinitely Studio provides three standard device presets.

| Device | Default width configuration | Purpose |
|---|---|---|
| Desktop | Uses the default desktop canvas width | Review the main desktop layout |
| Tablet | 900px | Review the layout at a tablet-sized viewport |
| Mobile | 480px | Review the layout at a mobile-sized viewport |

These values configure the editor's device previews and responsive styling behavior. They are starting points, not a guarantee that a design will fit every physical device.

### Switch between device sizes

1. Click the **Desktop**, **Tablet**, or **Mobile** control.
2. Inspect the page on the canvas.
3. Select individual elements to examine their layout and styling.
4. Switch to another device and repeat the inspection.
5. Adjust the styles that need to change at narrower or wider widths.

**Example:** A three-column product section looks good on desktop but feels cramped on mobile. Preview the Mobile device, select the section, and adjust its layout and spacing through the Styling panel.

## 3. Set a custom viewport size

The top toolbar includes **Width** and **Height** inputs for custom device dimensions.

To configure a custom viewport:

1. Enter the desired width in the **Width** field.
2. Enter the desired height in the **Height** field if needed.
3. Inspect the page at the resulting dimensions.
4. Select the element you want to adjust and open the Styling panel.

Infinitely Studio creates a custom device for the entered dimensions and switches the canvas to that device.

If you enter a new width or height, the custom device is updated to reflect the new dimensions.

### Example: Test a narrow mobile layout

Try a width of `375` and a height of `812` to inspect a narrow mobile viewport.

Check the following:

- Whether headings wrap correctly.
- Whether buttons fit without overflowing.
- Whether images stay within their containers.
- Whether navigation and columns remain usable.
- Whether sections have appropriate spacing.

These dimensions are an example test size, not a required device preset.

## 4. Understand responsive styling rules

Responsive styling rules let you apply CSS properties within a particular viewport range instead of applying every change universally.

Infinitely Studio provides a **Media** control in the top toolbar. Its available conditions include:

- `max-width`
- `min-width`

The selected device and media condition help determine which responsive styling rule is being edited.

### Max-width

A `max-width` condition targets a viewport at or below a specified width.

For example, a rule using `max-width: 480px` is intended for narrow viewports up to that width.

Use this approach when an element needs a different appearance on smaller screens.

**Example:** Reduce a section's padding on mobile.

1. Select the Mobile device.
2. Set the media condition to `max-width`.
3. Select the section.
4. Open **Styling**.
5. Adjust the section's padding for the mobile layout.
6. Switch back to Desktop and check the result.

### Min-width

A `min-width` condition targets a viewport at or above a specified width.

For example, a rule using `min-width: 768px` is intended for viewports at least that wide.

Use this approach when a layout or visual adjustment should apply to larger viewports.

**Example:** Apply a wider layout to a content section on larger screens while keeping the narrow-screen layout simpler.

1. Select the relevant device or viewport.
2. Set the media condition to `min-width`.
3. Select the content section.
4. Adjust the required styling properties.
5. Test the result at widths below and above the chosen threshold.

**Important:** The `min-width` or `max-width` condition alone does not define a breakpoint. The width associated with the responsive rule determines the threshold.

## 5. Choose the correct media condition

Use the condition that matches the behavior you want.

| Goal | Suitable condition |
|---|---|
| Change a layout at or below a width | `max-width` |
| Change a layout at or above a width | `min-width` |
| Keep the default desktop styling | Use the Desktop device and its default condition |

For example, if a section should have less padding on smaller screens, a `max-width` rule is a natural choice. If a layout should become wider after a certain threshold, a `min-width` rule may be more appropriate.

Review the current media condition before editing responsive styles so that you do not unintentionally change the wrong rule.

## 6. Identify existing responsive rules

Infinitely Studio can indicate when styling rules exist for different device sizes.

When you select an element, the device controls can show indicators for device categories that have detected styling rules. Additional detected media rules can appear in the toolbar's options menu.

To inspect an existing responsive rule:

1. Select the relevant element.
2. Review the device indicators.
3. Switch to the appropriate device or select a detected custom media rule.
4. Check the styling rule displayed at the top of the Styling panel.
5. Edit the properties only after confirming which rule is active.

The Styling panel may display the selector and media condition associated with the current rule. Use that information to distinguish default styles from responsive styles.

## 7. Practical responsive design examples

### Example A: Reduce section padding on mobile

**Goal:** Keep generous spacing on desktop and reduce it on narrow screens.

1. Select the section.
2. Set up the mobile responsive context using the Mobile device and `max-width`.
3. Open **Styling → Layout**.
4. Adjust the padding values.
5. Switch to Desktop and confirm that the desktop appearance remains correct.

### Example B: Adjust heading size

**Goal:** Prevent a large heading from taking up too much space on mobile.

1. Select the heading.
2. Switch to the mobile responsive context.
3. Open **Styling → Typography**.
4. Adjust the font size and line height.
5. Check the heading at multiple viewport widths.

### Example C: Prevent image overflow

**Goal:** Keep an image inside its container on narrow screens.

1. Select the image.
2. Switch to the relevant device size.
3. Open **Styling → Layout**.
4. Review the width and maximum width.
5. If needed, use **Styling → Others** to adjust the supported **Object Fit** property.
6. Check the image at desktop and mobile widths.

### Example D: Test a custom breakpoint

**Goal:** Find a suitable width for a layout change.

1. Enter a custom width in the toolbar.
2. Inspect the layout at that width.
3. Gradually change the width to locate where the design begins to break.
4. Choose an appropriate `min-width` or `max-width` condition.
5. Adjust the styling rule and test above and below the threshold.

## 8. Troubleshooting

### My responsive changes also affect Desktop

Check the active device, media condition, and styling rule displayed in the Styling panel. You may be editing a default rule instead of a responsive rule.

### My responsive changes do not appear

Confirm that the correct device is selected and that the media condition and threshold match the viewport you are testing.

### I cannot find a custom media rule

Select the element associated with the rule and inspect the device indicators and detected-media options in the toolbar. The available custom rules depend on the styling rules present in the project.

### The layout looks correct on the standard Mobile preset but breaks on another phone size

The standard Mobile preset is only a starting point. Enter a custom width and test the layout at the narrower or wider dimensions that cause the problem.

### My custom device dimensions are incorrect

Check the Width and Height inputs in the toolbar. Enter the desired dimensions and inspect the canvas again.

### I do not know which rule I am editing

Select the element and inspect the current rule information at the top of the Styling panel. Check its selector and media condition before making changes.

## 9. Recommended workflow

For each page, follow this process:

1. Build the initial layout at the default Desktop size.
2. Switch to Tablet and identify layout or spacing problems.
3. Switch to Mobile and review text, images, buttons, and navigation.
4. Use custom viewport sizes to test layouts around problematic widths.
5. Use the Media control to work with the appropriate responsive conditions.
6. Review the active rule before changing styles.
7. Test the page at all relevant device sizes before considering the layout finished.

Responsive design is an iterative process. Test the actual layout at multiple widths rather than relying exclusively on the standard device presets.

## Related features

- **Styling:** Adjust layout, typography, dimensions, and other visual properties.
- **Traits:** Configure element-specific properties and behavior.
- **Global Traits:** Configure supported shared element controls.
