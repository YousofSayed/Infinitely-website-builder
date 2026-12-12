# Filter Button

The **Filter Button** lets visitors filter content displayed by a **Looper**. When clicked, it updates a named filter value used by the loop.

Use it for category buttons, product filters, status filters, or other options where visitors choose a value by clicking.

## How to Add a Filter Button

1. Add a **Looper** and configure its data source.
2. Add the **Filter Button** from the Logic category.
3. Select the button and configure its **Filter Name** and **Filter Value** traits.
4. Add more buttons using the same filter name but different values when visitors need multiple choices.

The filter traits appear when loop editing is active.

## Traits

### Filter Name

Identifies the filter that the button updates.

- Enter a name that identifies the filter.
- Use the same name on buttons that control the same filter.
- The name must match the property or filter name expected by your loop configuration.

Example:

`category`

### Filter Value

Specifies the value applied when the visitor clicks the button.

- Enter the value you want to apply.
- Use different values on buttons that control the same filter.
- The value is associated with the selected Filter Name.

Example:

`electronics`

The button updates its click binding using the configured filter name and value.

## Example: Product Category Buttons

Suppose your Looper displays products and you want visitors to filter by category.

Create these buttons:

| Button text | Filter Name | Filter Value |
|---|---|---|
| All | `category` | `_` |
| Electronics | `category` | `electronics` |
| Clothing | `category` | `clothing` |
| Books | `category` | `books` |

Use the same Filter Name for every category button so they control the same filter.

**Important:** The `_` value is handled specially by the Filter Button and is converted to `null` in the generated click expression when a filter name is configured. Use it when you want to represent an empty or cleared filter value. Ensure your loop logic treats that value as intended.

The values must correspond to the data and filtering logic used by your Looper. Configuring the button alone does not guarantee that your data will be filtered correctly if the loop does not use the filter.

## Styling

The Filter Button extends the standard Button, so you can style it like a normal button.

You can customize:

- Text and typography
- Background and text colors
- Padding and dimensions
- Borders and rounded corners
- Hover and active states

For a category selector, use consistent styling across all buttons and visually distinguish the currently selected category if your design supports that state.

## Troubleshooting

### The filter traits are not visible

The Filter Name and Filter Value traits are shown only when loop editing is active. Select or activate the relevant Looper context.

### Clicking the button does not filter the content

Check that:

- The Filter Name matches the name expected by your loop.
- The Filter Value matches a value in your data.
- Your Looper's filtering logic actually uses that filter.
- The loop is configured correctly and its data is available.

### Multiple buttons affect the wrong filter

Make sure buttons intended to control the same filter use exactly the same Filter Name.

### The empty or default option behaves unexpectedly

Check how your loop handles the special `_` value and the resulting `null` value. The Filter Button sets the filter value; the loop's filtering logic determines what that value means.

## Related Features

- **Looper** — displays and manages repeated data.
- **Filter Input** — lets visitors enter filter values through an input.
- **Load More Button** — controls a loop counter for loading more displayed items.
- **Next & Previous Button** — lets visitors move through looped items or pages.
