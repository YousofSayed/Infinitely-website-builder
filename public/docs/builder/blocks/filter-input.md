# Filter Input

The **Filter Input** lets visitors filter content displayed by a **Looper** by entering a value into an input field.

Use it for search fields, product-name filters, keyword filters, or other text-based filtering controls.

## How to Add a Filter Input

1. Add a **Looper** and configure its data source.
2. Add **Filter Input** from the Logic category.
3. Select the input and configure its **Filter Name**.
4. Configure your loop to use that filter name when filtering its data.

The filter-specific trait appears when loop editing is active.

## Traits

### Select Type

Controls the input's HTML type. The Filter Input inherits the standard Input block's input-type selection.

Choose a type appropriate for the value visitors will enter, such as `text` for a keyword or name.

### Filter Name

Identifies the filter variable that the input controls.

- Enter a name that your Looper's filtering logic expects.
- Use the same name in the loop's filter configuration.
- Changing the name updates the input's `v-model` binding.
- Clearing the name removes the `v-model` attribute.

Example:

`searchTerm`

When configured, the input binds its value to the specified filter name. Your loop must use that value for filtering to occur.

## Example: Product Search

Suppose your Looper displays products and you want visitors to search by product name.

1. Add a Filter Input above the product list.
2. Set **Filter Name** to `searchTerm`.
3. Configure the Looper's filtering logic to use `searchTerm` when matching product names.
4. Test the input with several search terms.

Example configuration:

| Setting | Value |
|---|---|
| Input type | `text` |
| Filter Name | `searchTerm` |
| Filtered property | Product name |

The filtered property is an example of your data configuration, not an additional Filter Input trait.

## Example: Multiple Filters

You can use multiple Filter Inputs for different filter criteria.

| Input purpose | Filter Name |
|---|---|
| Search by product name | `searchTerm` |
| Filter by brand | `brand` |
| Filter by location | `location` |

Each name must match the corresponding filter variable used by the Looper. Configure the loop to combine these criteria as needed.

## Styling

Filter Input extends the standard Input block. You can customize its appearance using the normal input styling controls:

- Width and height
- Padding and spacing
- Text size and color
- Background and border
- Border radius
- Placeholder text, where supported by the standard input attributes

For a search field, consider adding a descriptive placeholder and enough width for visitors to enter their query.

## Troubleshooting

### Filter Name is not visible

The Filter Name trait is displayed only when loop editing is active. Activate or select the relevant Looper context.

### Typing does not filter the content

Check that:

- The Filter Name is configured.
- The Looper uses the same filter name.
- The loop's filtering logic reads the input value.
- The data property being filtered exists and contains comparable values.

The Filter Input provides the value binding; it does not independently define which data property should be searched.

### The input is not connected to the expected filter

Check the spelling and capitalization of the Filter Name. If you change or clear the name, verify the corresponding filter configuration in the Looper.

### The input displays the wrong kind of keyboard or accepts the wrong value

Review **Select Type** and choose an appropriate input type.

## Related Features

- **Looper** — displays and manages repeated data.
- **Filter Button** — applies a filter value when visitors click a button.
- **Load More Button** — controls a loop counter for loading more displayed items.
- **Next & Previous Button** — lets visitors move through looped items or pages.
