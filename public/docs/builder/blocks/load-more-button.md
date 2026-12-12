# Load More Button

The **Load More Button** is a logic block designed to work with a **Looper**. It lets visitors reveal additional items from a loop progressively instead of displaying the entire collection at once.

Use it when building post listings, product collections, galleries, or other repeated content where visitors should be able to load more items.

## 1. Requirements

Before configuring the button:

1. Add a **Looper** to the page.
2. Configure the Looper's data source and loop name.
3. Add a child element inside the Looper to represent each repeated item.
4. Configure the child's loop settings, including its loop value and count settings.
5. Add a **Load More Button** inside the Looper or its surrounding content.

The button depends on the Looper's configuration. Its settings are available when Infinitely Studio recognizes an active loop.

## 2. Traits

The Load More Button defines two traits.

### Event Target

- **Trait name:** `event-target`
- **Type:** Select
- **Default value:** `click`
- **Purpose:** Selects the event that triggers the load-more action.
- **Visibility:** Available when a loop is active.

The selected event determines when the button updates the loop counter. The available choices come from Infinitely Studio's supported event names.

For a conventional Load More Button, keep the default `click` event.

### Count Name

- **Trait name:** `count-name`
- **Type:** Text
- **Purpose:** Identifies the counter used by the button to reveal additional loop items.
- **Visibility:** Available when a loop is active.

The count name must match the `Loop Count Name` configured on the relevant child element inside the Looper.

The button uses that counter to control how many items are displayed. It also configures a disabled condition based on the length of the loop's array value.

**Important:** Use the same counter name in the Looper's child configuration and the button. A mismatch prevents the button from finding the corresponding loop item configuration.

## 3. How It Works

When configured correctly, the button:

1. Responds to its selected event.
2. Updates the associated loop counter.
3. Allows the Looper's repeated content to display additional items as the counter changes.
4. Applies a disabled condition when the counter reaches the length of the loop's array value.

The button does not independently fetch another page of data. Its behavior is tied to the Looper's existing data and counter configuration.

## 4. Example: Load More Posts

Suppose a Looper displays posts from a data source and each repeated item represents one post.

### Setup

1. Add a Looper and configure its data source.
2. Set the Looper's loop name.
3. Add a child element for the post content.
4. Configure the child element's loop value and loop count settings.
5. Add a Load More Button.
6. Set the button's **Event Target** to `click`.
7. Set the button's **Count Name** to the same name used by the child's **Loop Count Name**.
8. Style the button and position it below the repeated content.

Example button text:

```html
Load More Posts
```

The text is editable content; it does not change the button's underlying behavior.

## 5. Styling and Content

The Load More Button extends the standard button element, so you can customize its content and appearance like a normal button.

For example, you can change:

- The button label.
- Typography and text alignment.
- Background and text colors.
- Padding, borders, and corner radius.
- Width, spacing, and positioning.
- Hover and other visual states supported by the editor.

Keep the button's loop-related traits configured while changing its visual styling.

## 6. Troubleshooting

### The Load More Button does nothing

Check that a Looper is configured and the button is being used in an active loop context. Then verify that the selected event and counter configuration are correct.

### The button cannot find the counter

Ensure the button's **Count Name** exactly matches the child's **Loop Count Name**. Check spelling and capitalization.

### Additional items do not appear

Verify that the child element is configured to repeat from the intended loop value and that its loop count settings use the same counter as the button.

### The button becomes disabled unexpectedly

The button uses the length of the configured array value to determine when the counter reaches its limit. Check that the loop value evaluates to the expected array and that the counter is configured correctly.

### The traits are not visible

The block's two traits are conditional on an active loop. Select or configure the button in the context of a Looper.

## 7. Related Documentation

- [`looper`](looper.md) — Configure the data source, loop name, and repeated items.
- [`next-and-previous-button`](next-and-previous-button.md) — Navigate through loop items.
- [`filter-button`](filter-button.md) — Filter loop content using a button.
- [`filter-input`](filter-input.md) — Filter loop content using an input.