# Global Traits

Global Traits adds shared behavior to elements in the editor. Depending on the selected element and its position inside a Looper, you can control visibility, configure repeated items, filter loop data, and bind element attributes to dynamic values.

## 1. Where Global Traits appear

1. Select an element on the canvas.
2. Open the **Traits** panel.
3. Find the additional traits available for the selected element.
4. If the element is inside a **Looper**, configure its loop-related traits as needed.

Global Traits are context-sensitive. Some traits are available on ordinary elements, while loop-specific traits appear when the selected element belongs to a Looper. Additional loop settings are shown only when **Enable Loop** is active.

## 2. Hide

The **Hide** switch controls whether an element should be hidden or shown.

- Enable it to apply the element's hide setting.
- Disable it to remove that setting.
- Use it when you need to control an element's visibility without deleting it from the page.

The Hide trait is not added to the page wrapper.

## 3. Loop-related traits

When an element is inside a Looper, Global Traits adds controls for repeating that element using data from the parent Looper.

### Enable Loop

Turns loop behavior on or off for the selected element.

When enabled, the element is configured to repeat using the loop item and loop value. When disabling it, Infinitely Studio asks you to confirm removal of the loop attribute.

### Loop Item

**Purpose:** Sets the variable name representing the current item.

For example, use `product` when each iteration represents a product. This variable is then available to the other loop-related settings.

### Loop Index

**Purpose:** Sets an optional variable name for the current item's index.

Use this when you need to refer to an item's position in the repeated collection.

### Loop Value

**Purpose:** Defines the data expression used as the collection for the selected element.

The default expression is `data`. The trait supports JavaScript expressions and can offer the parent Looper's configured name as a suggestion.

The expression should resolve to an array for reliable repeated rendering.

### Loop Count Name

**Purpose:** Names the counter used to control how many loop items are displayed.

This setting connects the repeated element to controls such as **Load More Button** and **Next & Previous Button**.

Choose a clear, consistent name and use the same name in the related controls.

### Loop Count Value

**Purpose:** Sets the initial numeric count used by the loop.

This value works with Loop Count Name and the related navigation controls to determine the visible portion of the collection.

### Loop Filter Prop

**Purpose:** Defines the item property or JavaScript expression used to filter the collection.

For example, an expression that reads the current item's product name can be used to filter products by their names.

This field supports JavaScript expressions.

### Loop Filter Name

**Purpose:** Sets the value used by the loop filter.

Use this with Loop Filter Prop to match items against a search term or another filter value. The filter controls work together; setting only one of these traits is not enough to configure the intended filtering behavior.

String values are matched without case sensitivity.

### Loop Attributes

**Purpose:** Binds dynamic values to element attributes inside a loop.

Use this trait to provide attribute names and expressions that should be evaluated for each item. It supports property-style input and code editing.

For example, you can bind an element attribute to a property of the current item instead of assigning the same static value to every repeated element.

## 4. Example: Repeating product cards

1. Add a **Looper** and configure its data source.
2. Add a product card inside the Looper.
3. Select the element that should repeat.
4. Enable **Enable Loop**.
5. Set **Loop Item** to `product`.
6. Set **Loop Value** to the appropriate collection expression, such as `data`.
7. If the collection needs filtering, configure **Loop Filter Prop** and **Loop Filter Name**.
8. If you need progressive loading or navigation, configure **Loop Count Name** and **Loop Count Value** and connect the related controls.

Use expressions and variable names that match the data returned by your Looper.

## 5. How Global Traits work with loop controls

Global Traits provide the loop configuration that related controls use:

- **Load More Button** increases the configured counter.
- **Next & Previous Button** moves the counter forward or backward.
- **Filter Button** updates the active filter value.
- **Filter Input** provides an input value for filtering.

These controls depend on compatible settings on the repeated element and its parent Looper. See the individual feature guides for their setup instructions.

## 6. Troubleshooting

**Loop traits are missing.** Make sure the selected element is inside a Looper and that you have selected the element you intend to repeat.

**The element does not repeat.** Check that Enable Loop is active, Loop Value resolves to an array, and Loop Item contains the intended variable name.

**Filtering has no effect.** Check that both Loop Filter Prop and Loop Filter Name are configured and that the property expression matches your data.

**Load More or navigation does not update the items.** Confirm that the related controls use the same Loop Count Name as the repeated element.

**Dynamic attributes are incorrect.** Review Loop Attributes and ensure each expression refers to valid data for the current loop item.

## Related Features

- **Traits** — understand the general Traits panel and its controls.
- **Looper** — configure the data source for repeated content.
- **Load More Button** — progressively increase the visible item count.
- **Next & Previous Button** — navigate through loop items.
- **Filter Button** and **Filter Input** — filter the repeated collection.