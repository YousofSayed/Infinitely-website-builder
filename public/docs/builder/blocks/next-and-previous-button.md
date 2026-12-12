# Next & Previous Button

The **Next & Previous Button** is a logic block designed to navigate through items displayed by a Looper. It contains two buttons:

- **Prev** — moves backward through the loop.
- **Next** — moves forward through the loop.

Use it when visitors need to browse a collection in smaller groups, such as product listings, post collections, or other repeated content.

## 1. Requirements

Before configuring the block:

1. Add a Looper and configure its data source.
2. Add a child element that represents each repeated item.
3. Configure the child's loop value and loop count settings.
4. Add the **Next & Previous Button** in the Looper's content.
5. Configure its counter to match the relevant child element.

The navigation block depends on the Looper's existing configuration.

## 2. Block Structure

The block contains two nested buttons:

| Button | Default text | Purpose |
|---|---|---|
| Previous | `Prev` | Moves the loop counter backward. |
| Next | `Next` | Moves the loop counter forward. |

You can edit the button text and style each button independently.

## 3. Traits

The block defines one trait.

### Count Name

- **Trait name:** `count-name`
- **Type:** Text
- **Purpose:** Connects the navigation buttons to the counter configured on a child element inside the Looper.
- **Visibility:** Available when a loop is active.

Set **Count Name** to the same value used by the child's **Loop Count Name**.

When the counter is configured, Infinitely Studio sets up the navigation behavior for both buttons.

## 4. How Navigation Works

The block uses the configured counter and the loop's array value to navigate between items.

### Previous

The Previous button decreases the counter by the configured loop count value.

It also receives a disabled condition when the starting counter reaches or falls below zero.

### Next

The Next button increases the counter by the configured loop count value.

It receives a disabled condition when the counter reaches the length of the loop's array value.

### Counter configuration

The counter must correspond to a child element with a configured loop value. The block uses that element's **Loop Count Value** when setting up navigation.

Make sure the loop value evaluates to the array you want to navigate.

## 5. Example: Browse Products

Suppose a Looper displays a collection of products.

1. Add the Looper and configure its data source.
2. Add the product layout inside it.
3. Configure the product element's loop value.
4. Set its **Loop Count Name**.
5. Set its **Loop Count Value** to the number of items you want to navigate through per step.
6. Add the **Next & Previous Button**.
7. Set the block's **Count Name** to match the child's **Loop Count Name**.
8. Customize the Prev and Next labels and style both buttons.

The navigation buttons will use the configured counter to move through the collection.

## 6. Styling and Content

You can customize the navigation block to fit your design:

- Change `Prev` and `Next` to other labels.
- Replace or style the button text as needed.
- Adjust typography, colors, backgrounds, borders, and corner radius.
- Customize padding, spacing, and alignment.
- Position the controls above or below the repeated content.
- Style the two nested buttons independently.

Keep the counter configuration intact when changing the appearance.

## 7. Troubleshooting

### The buttons do nothing

Verify that a Looper is configured, the loop is active, and the navigation block's **Count Name** matches the child's **Loop Count Name**.

### The counter is not found

Check the spelling and capitalization of the counter name. Ensure the matching child element exists inside the Looper and has a configured loop value.

### Previous is disabled

The Previous button is disabled when the starting counter is zero or less. Check the current counter and the configured loop count value.

### Next is disabled

The Next button is disabled when the counter reaches the length of the configured array. Verify that the loop value returns the expected array and that the counter is correct.

### The trait is not visible

The **Count Name** trait is conditional on an active loop. Configure the block within a Looper context.

## 8. Related Features

- **Looper** — configures the data source and repeated content.
- **Load More Button** — reveals additional items using the loop counter.
- **Filter Button** — filters loop content using a button.
- **Filter Input** — filters loop content using an input.