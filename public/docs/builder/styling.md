# Styling

The **Styling** panel lets you control the appearance and layout of elements on your page. You can adjust dimensions, spacing, typography, colors, borders, backgrounds, positioning, filters, transforms, animations, and other visual properties.

Styling is applied to the selected element through its CSS rules. You can also work with classes and element states, copy styles, and paste styles onto another element.

## 1. Open the Styling panel

1. Open your page in Infinitely Studio.
2. Select the element you want to style on the canvas.
3. Open the **Styling** panel from the element editor's toolbar.
4. Expand a styling category to find the property you want to change.
5. Change a value and check the result on the canvas.

**Important:** Select an element before editing its styles. If no element is selected, the panel displays **Select element to style**.

## 2. Styling categories

The Styling panel organizes properties into categories so you can find the relevant controls more easily.

### Layout

Use Layout to control an element's dimensions, spacing, positioning, and layout behavior.

| Property | What it controls |
|---|---|
| Width and Height | The element's width and height |
| Min Width and Min Height | The minimum dimensions |
| Max Width and Max Height | The maximum dimensions |
| Aspect Ratio | The relationship between width and height |
| Overflow | How content behaves when it exceeds the element's boundaries |
| Z Index | The element's stacking order |
| Padding | Space inside the element's boundaries |
| Margin | Space outside the element's boundaries |
| Position | The element's positioning behavior |
| Top, Right, Bottom, Left | Position offsets |
| Display and Layout Controls | Display mode, alignment, direction, wrapping, gaps, and related flex or grid properties |

**Example: Create a centered content container**

1. Select the container.
2. Open **Layout**.
3. Set **Width** to `100%`.
4. Set **Max Width** to `1200px`.
5. Adjust the left and right margins or use the available layout alignment controls to center the content.
6. Add padding to provide space around its contents.

### Typography

Use Typography to control how text appears.

| Property | What it controls |
|---|---|
| Font | The font family |
| Weight | The thickness of the text |
| Color | The text color |
| Size | The font size |
| Spacing | The spacing between letters |
| Line Height | The distance between lines |
| Transform | Uppercase, lowercase, capitalization, or normal text |
| Align | Text alignment |
| Decoration Line | Underline, line-through, and other supported decoration lines |
| Decoration Style and Thickness | The appearance and thickness of text decoration |
| Overflow | How overflowing text is displayed |
| Word Breaking and Word Wrap | How long words wrap or break |
| Word Spacing | The spacing between words |
| White Space | How whitespace and line breaks are handled |
| Writing Mode | The direction in which text is laid out |

**Example: Style a heading**

1. Select a heading.
2. Open **Typography**.
3. Choose a font and set its weight.
4. Set the font size, text color, and line height.
5. Choose the text alignment you want.

### Border

Use Border to style an element's outline and corners.

| Property | What it controls |
|---|---|
| Border Width | The thickness of the border |
| Border Color | The border color |
| Border Style | The border's appearance |
| Border Radius | The roundness of the corners |

The border controls support individual sides or corners where applicable.

**Example: Create a rounded card**

1. Select the card.
2. Open **Border**.
3. Set the border width and color.
4. Choose a border style.
5. Increase the border radius to round the corners.

### Background

Use Background to change an element's background appearance.

| Property | What it controls |
|---|---|
| Color | The background color |
| Image | The background image |
| Position X and Position Y | The image's horizontal and vertical position |
| Repeat | Whether the image repeats |
| Size | How the image is sized |
| Attachment | How the background image behaves relative to scrolling |
| Gradient | A gradient background |
| Clip | The area in which the background is painted |
| Origin | The background positioning area |
| Blend Mode | How the background layers blend |

**Example: Add a background image**

1. Select a section or container.
2. Open **Background**.
3. Choose a background image.
4. Adjust its position, repeat, and size.
5. Change the background color or add a gradient if needed.

### Backdrop

Use Backdrop to configure backdrop filters, which affect the content behind an element.

The **Add Filter** control lets you add supported filter functions and configure their values.

**Example:** Add a blur filter to a translucent overlay to soften the content visible behind it.

### Filters

Use Filters to configure visual effects on an element itself.

The **Add Filter** control lets you add supported filter functions and adjust their values.

**Example:** Add a blur filter to an image or adjust a supported filter value to change its appearance.

Backdrop filters and regular filters affect different content: backdrop filters affect what is behind the element, while regular filters affect the element itself.

### Transform

Use Transform to configure an element's transformation.

- **Origin:** Choose the point around which the transformation occurs.
- **Transform:** Add supported transformation functions and configure their values.

**Example:** Change the transform origin and add a rotation or scale transformation to adjust an element's appearance.

### Animation

Use Animation to configure CSS animation properties.

| Property | What it controls |
|---|---|
| Animation Name | The animation to use |
| Duration | How long the animation takes |
| Delay | How long to wait before it starts |
| Counts | How many times it repeats |
| Directions | The direction in which it plays |
| Fill | How styles are applied before or after playback |
| Timing | The timing function |
| State | Whether playback is running or paused |
| Composition | How animation effects combine |
| Will Change | Which properties are expected to change |
| Contain | The element's containment behavior |

**Example:** Select an element, open **Animation**, choose an available animation name, and adjust its duration, delay, and other animation settings.

The Animation category is hidden while the Animation Builder is active.

### SVG

Use SVG styling controls to customize vector graphics.

| Property | What it controls |
|---|---|
| Fill | The interior color of an SVG shape |
| Stroke | The outline color |
| Stroke Width | The outline thickness |
| Stroke Linecap | The appearance of open stroke ends |
| Stroke Linejoin | How stroke corners are joined |
| Stroke Dasharray | The pattern of dashes and gaps |
| Stroke Dashoffset | The offset of the dash pattern |

**Example:** Select an SVG element, open **SVG**, and adjust its fill or stroke properties.

These controls apply to SVG elements and their supported vector properties.

### Others

Use Others for additional visual and interaction-related CSS properties.

| Property | What it controls |
|---|---|
| User Select | Whether content can be selected by the user |
| Transition | The transition property |
| Tab Size | The width of tab characters |
| Opacity | The element's transparency |
| Empty Cells | How empty table cells are displayed |
| Touch Action | Touch interaction behavior |
| Mix Blend Mode | How an element blends with its background |
| Isolation | Whether an element establishes an isolated blending group |
| Cursor | The cursor shown when pointing at the element |
| Pointer Events | How the element participates in pointer interactions |
| Object Fit | How replaced content, such as an image, fits its box |

## 3. Work with classes

The Styling panel includes a **Classes** section.

Classes let you organize and reuse styling across elements that share the same class. Use this section to work with the selected element's classes.

A styling rule may apply to a class rather than only to a particular element. When multiple elements use that class, changing its rule can affect those elements as well.

**Example:**

1. Select an element.
2. Open **Styling** and expand **Classes**.
3. Choose or manage the class associated with the element.
4. Edit the desired styling properties.
5. Check the result on the canvas, including other elements that share the class.

When you intend to change only one element, check which class or selector the styling rule targets before making changes.

## 4. Style element states

The **States** section lets you work with styling rules for element states.

State-specific styling is useful when an element should look different under a particular state, such as when a user interacts with it.

1. Select the element.
2. Open **Styling**.
3. Expand **States**.
4. Choose the relevant state available for the selected element.
5. Change the required styling properties.

**Example:** Create a different visual appearance for a button when a user hovers over it.

State-specific rules are separate from the element's ordinary styling rules. If a property does not appear to change in the expected situation, check whether the relevant state rule is active.

## 5. Work with the current styling rule

At the top of the Styling panel, Infinitely Studio displays information about the current styling rule when one exists.

If no rule is available, the panel displays **There is no rule yet**.

The panel also provides the following actions.

### Copy Styles

1. Select the element whose styles you want to reuse.
2. Open the Styling panel.
3. Open the panel's options menu.
4. Choose **Copy Styles**.

The current rule's styles are copied as JSON text to the clipboard. If there are no styles to copy for the current rule, Infinitely Studio displays a warning.

### Paste Styles

1. Select the destination element.
2. Open the Styling panel.
3. Open the panel's options menu.
4. Choose **Paste Styles**.
5. Confirm that you want to overwrite the current styles.

Infinitely Studio reads the style data from the clipboard and applies it to the current rule. Invalid style data produces an error.

**Important:** Pasting styles can overwrite the destination rule. Review the selected element and current rule before confirming.

### Delete Current Rule

Use **Delete Current Rule** to remove the current styling rule.

Before using this action, verify which selector and rule are currently displayed. Removing a rule can affect every element that depends on it.

## 6. Style for different device sizes

Infinitely Studio provides device controls for viewing and editing your page at different viewport sizes.

To adjust an element for a particular device:

1. Select the element.
2. Switch to the device size you want to work on.
3. Open **Styling** and adjust the required properties.
4. Check the result at that device size.
5. Switch to other device sizes to review the layout.

The current device and its media settings are used when working with styling rules. A rule may therefore apply only to a particular responsive context rather than every device size.

**Example:** Reduce a section's padding for a narrow viewport while keeping more spacing on a desktop viewport.

Do not assume that every change is device-specific. Check the current device and displayed styling rule before editing.

## 7. Practical styling workflow

For a reliable workflow, style elements in this order:

1. **Layout:** Set dimensions, spacing, positioning, and layout behavior.
2. **Typography:** Set fonts, sizes, colors, alignment, and line height.
3. **Background:** Add colors, images, or gradients.
4. **Border:** Configure outlines and corner radii.
5. **Effects:** Apply filters, backdrop filters, or transformations where needed.
6. **Animation:** Configure animation properties when the element needs them.
7. **States:** Add state-specific appearance changes.
8. **Responsive review:** Check the result at different device sizes.

You do not need to use every category. Change only the properties required for the intended design.

## 8. Troubleshooting

### I cannot see styling controls

Select an element on the canvas first. The Styling panel needs a selected element to provide its styling controls.

### My changes affect other elements

Check the selected element's classes and the selector displayed at the top of the panel. The rule may be shared by other elements.

### A style does not appear at a particular device size

Check the current device, media settings, and active styling rule. A rule may be limited to a particular responsive context.

### A hover or other state style does not appear

Check the **States** section and make sure you are testing the state for which the styling rule was configured.

### Pasting styles fails

Make sure the clipboard contains valid style data copied from Infinitely Studio. Confirm the overwrite prompt only after checking the destination element.

### I cannot copy styles

The current rule may not contain any styles to copy. Select the appropriate element and verify the current styling rule.

## Related features

- **Traits:** Configure an element's available properties and behavior.
- **Global Traits:** Configure shared element controls, including supported loop-related settings.
- **Responsive Design:** Adjust and review layouts across device sizes.
- **Motion:** Configure motion-related behavior for elements.
- **Animation Builder:** Create and manage animation definitions.
- **SVG:** Add and customize vector graphics.
