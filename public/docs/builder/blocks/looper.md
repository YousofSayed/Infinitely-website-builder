# Looper

The **Looper** block lets you fetch data from a URL and use that data to generate repeated elements. It can be used for API-driven content such as product cards, articles, user lists, and other collections.

A Looper contains the elements that belong to the repeated layout. Configure the data source on the Looper, then configure the child elements to display the returned data.

## When to use Looper

Use Looper when you need to:

- Fetch data from a URL.
- Display a collection of items using a repeated layout.
- Bind element content or attributes to values from the current item.
- Add filtering controls for looped content.
- Add load-more or previous/next controls where appropriate.

## 1. Add and configure a Looper

1. Open the **Blocks** panel.
2. Add a **Looper** block to the page.
3. Select the Looper.
4. Configure its URL and optional request headers.
5. Give the loop a name.
6. Use **Run** to activate the loop in the editor.
7. Add and configure the elements that should repeat inside it.

The Looper is inserted as an **empty section** — it has no default placeholder content. Add the elements that should repeat for each item inside it.

## 2. Looper traits

The Looper defines the following traits.

### Loop URL

- **Trait name:** `loop-url`
- **Label:** Loop Url
- **Type:** Text

Enter the URL from which the Looper should fetch data.

The URL is used for a GET request. The response is expected to be JSON.

Example:

```text
https://example.com/api/products
```

The example URL is illustrative; use an endpoint that actually exists and returns the data your page needs.

### Loop Headers

- **Trait name:** `loop-headers`
- **Label:** Loop Headers
- **Type:** Add Props
- **Default value:** `{}`

Use this trait to configure request headers when the endpoint requires them.

Example:

```json
{
  "Authorization": "Bearer YOUR_TOKEN",
  "Accept": "application/json"
}
```

Replace the example token with a valid credential when authentication is required. Do not publish private credentials in a public page.

Leave the headers empty if the endpoint does not require custom headers.

### Loop Name

- **Trait name:** `loop-name`
- **Label:** Loop Name
- **Type:** Text

Set the name used to reference the fetched data inside the loop.

Example:

```text
products
```

The name is used when configuring child elements to iterate over the collection. Choose a clear name and use it consistently.

When the name changes, Infinitely Studio also updates the associated request configuration stored with the project.

### Run

- **Trait name:** `run-loop`
- **Label:** Run
- **Type:** Button

Use **Run** to activate the selected Looper in the editor.

The action requires a selected Looper and an online connection. It activates the loop through the editor's loop-mounting process.

### Revoke

- **Trait name:** `revoke-loop`
- **Label:** Revoke
- **Type:** Button

Use **Revoke** to remove the active loop behavior from the selected Looper through the editor's loop-unmounting process.

This is different from deleting the Looper block itself.

## 3. Understand the returned data

The endpoint must return valid JSON in a shape that matches how the child elements are configured.

For example, an endpoint might return:

```json
[
  {
    "id": 1,
    "name": "Product One",
    "price": 29.99
  },
  {
    "id": 2,
    "name": "Product Two",
    "price": 49.99
  }
]
```

This is an illustrative response, not a built-in data source.

If the response is an array, child elements can iterate over that array. If the endpoint returns an object containing an array, configure the loop to use the relevant property of that object.

For example, if the response is:

```json
{
  "products": [
    {
      "id": 1,
      "name": "Product One"
    },
    {
      "id": 2,
      "name": "Product Two"
    }
  ]
}
```

the repeated elements must use the `products` collection rather than the whole response object.

## 4. Configure elements inside the Looper

The elements inside a Looper can be configured to repeat over a data collection.

Select the element you want to repeat and configure its loop-related traits. These traits are available in the loop context.

### Enable Loop

- **Trait name:** `enable-loop`
- **Label:** Enable Loop
- **Type:** Switch

Enables or disables repetition on the selected element.

When enabled, the element receives a loop expression based on the configured item, optional index, and collection.

Disabling it prompts for confirmation before removing the loop expression.

### Loop Item

- **Trait name:** `loop-item`
- **Label:** Loop Item
- **Type:** Text

Defines the variable representing the current item in the collection.

Example:

```text
product
```

Inside the repeated element, this variable represents one item at a time.

### Loop Index

- **Trait name:** `loop-index`
- **Label:** Loop Index
- **Type:** Text

Defines an optional variable for the current item's index.

Example:

```text
index
```

Use it when the layout needs to refer to the position of an item in the collection.

### Loop Value

- **Trait name:** `loop-value`
- **Label:** Loop Value
- **Type:** Textarea

Defines the collection to iterate over. The trait supports JavaScript-style expressions.

If the Looper is named `products` and the response is an array, the collection can be:

```javascript
products
```

If the response contains a nested collection, use the appropriate expression, such as:

```javascript
data.products
```

Use an expression that matches the actual response shape and the variable available in the current loop context.

### Example configuration

For a collection named `products`, a repeated card can use:

| Trait | Example value |
|---|---|
| Enable Loop | Enabled |
| Loop Item | `product` |
| Loop Index | `index` |
| Loop Value | `products` |

The resulting loop iterates over the collection, making the current item available to the repeated element.

## 5. Loop count and pagination

The loop-related traits also include settings for controlling how many items are displayed and coordinating navigation.

### Loop Count Name

- **Trait name:** `loop-count-name`
- **Label:** Loop Count Name
- **Type:** Text

Defines the name used for the loop's count or pagination state.

Example:

```text
page
```

The count name is also used by the previous/next controls to coordinate their state with the repeated content.

### Loop Count Value

- **Trait name:** `loop-count-value`
- **Label:** Loop Count Value
- **Type:** Number

Defines the count increment used by the loop controls.

Enter a number appropriate for the intended navigation behavior. The editor uses this value when updating the loop's count state and related controls.

### Loop Filter Prop

- **Trait name:** `loop-filter-prop`
- **Label:** Loop Filter Prop
- **Type:** Textarea

Defines the expression used for the loop's filter property.

Use an expression that matches the data and filtering behavior you want. This field supports JavaScript-style expressions.

### Loop Filter Name

- **Trait name:** `loop-filter-name`
- **Label:** Loop Filter Name
- **Type:** Text

Defines the name of the filter state associated with the loop.

The editor uses this name when updating the loop's filter state.

### Loop Attributes

- **Trait name:** `loop-attributes`
- **Label:** Loop Attributes
- **Type:** Add Props

Provides a way to configure additional attributes for loop-related bindings. Its input supports code for JavaScript-style expressions.

Use this when the repeated element needs additional data bindings beyond the standard loop settings.

## 6. Related loop controls

Infinitely Studio includes additional blocks designed to work with a Looper. Their loop-specific traits are available when the editor recognizes the loop context.

### Filter Button

The Filter Button extends the regular Button block and provides two loop-related traits:

| Trait | Purpose |
|---|---|
| `filter-name` | Identifies the filter state to update. |
| `filter-value` | Specifies the value applied by the filter action. |

Both traits are shown in the loop context.

Configure the filter name and value to match the filter state used by the Looper. Changing these values updates the button's click behavior.

### Filter Input

The Filter Input extends the Input block and adds:

| Trait | Purpose |
|---|---|
| `input-filter-name` | Names the filter value controlled by the input. |

When configured, the input receives a `v-model` binding for that name. Clearing the trait removes that binding.

The input type can also be configured using the inherited input-type trait.

### Load More Button

The Load More Button extends the regular Button block and provides:

| Trait | Purpose |
|---|---|
| `event-target` | Selects the event used to update the loop count. |
| `count-name` | Identifies the count state to update. |

These traits appear in the loop context. The selected event determines which event binding the editor updates. The count name must correspond to a compatible loop count configuration.

### Next & Previous Button

The Next & Previous Button contains two buttons, **Prev** and **Next**, and provides a `count-name` trait.

Set the count name to match the corresponding loop count name. The editor updates the two buttons' click behavior and disabled-state expressions to coordinate navigation with the collection.

These controls rely on the expected loop count and collection configuration. They are not a replacement for configuring the data source itself.

## 7. Recommended workflow

For a data-driven collection, follow this order:

1. Add a Looper.
2. Set **Loop URL** to the endpoint.
3. Configure **Loop Headers** if needed.
4. Set **Loop Name**.
5. Add the intended repeated layout inside the Looper.
6. Configure **Enable Loop**, **Loop Item**, and **Loop Value** on the element that should repeat.
7. Bind the element's content and attributes to the current item.
8. Use **Run** to activate the loop in the editor.
9. Add filter or navigation controls only when the layout requires them.
10. Verify the result against the actual endpoint response.

## 8. Troubleshooting

| Problem | What to check |
|---|---|
| No items appear | Verify the URL and confirm that the endpoint returns valid JSON. |
| The request fails | Check the endpoint, required headers, authentication, and whether the endpoint permits requests from the page's origin. |
| The repeated content is empty | Make sure **Loop Value** points to the correct array or nested collection. |
| The repeated item fields are unavailable | Verify **Loop Item** and the expressions used by the child elements. |
| The loop does not activate | Select the Looper, confirm that the editor is online, and use **Run**. |
| A filter does not update the results | Check that the filter name and value match the configured loop filter state. |
| Previous/next controls behave incorrectly | Verify that the count name and count value match the loop configuration. |
| Loop-specific traits are missing | Select the relevant element and confirm that it is in the Looper context. |

## Important notes

- The Looper fetches data from the configured URL; it does not automatically create an API endpoint.
- The examples in this guide illustrate configuration patterns. Actual expressions depend on the response returned by your endpoint.
- Loop-specific controls depend on a compatible Looper and matching state names.
- This guide covers the Looper block and its directly related loop controls. General trait behavior will be documented separately in `traits.md` and `global-traits.md`.
