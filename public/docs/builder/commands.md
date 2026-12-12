# Commands

The **Commands** panel lets you add behavior to elements by configuring directives. You can use it to display dynamic content, bind HTML attributes, respond to events, control visibility, render repeated items, and evaluate conditions.

Each directive has its own configuration control. Some use a code editor, some use an attribute or event selector, and others use a switch or dedicated input fields.

## 1. Open the Commands Panel

1. Open your project in Infinitely Studio.
2. Select the element you want to configure.
3. Open the **Commands** panel.
4. Expand the directive you want to use.
5. Enter the expression or configure its fields.
6. Preview the page to check the result.

Use the search field to find a directive by its display name or directive identifier.

The panel marks directives that are already configured on the selected element. Some directives are hidden for the page wrapper and its direct children.

## 2. Understand Directive Values

A directive is an attribute that adds behavior to an element.

For example:

```html
<button v-on:click="count++">
  Increase
</button>
```

In this example:

- `v-on` is the directive for event handlers.
- `click` identifies the event.
- `count++` is the expression executed when the event occurs.

In Infinitely Studio, you configure these parts through the Commands panel instead of having to construct the entire attribute yourself.

## 3. Data — `v-scope`

**Purpose:** Define an element's data scope using an object expression.

The **Data** section opens a code editor for the object associated with `v-scope`.

### Example: Create product data

1. Select a container element.
2. Expand **Data**.
3. Enter this object expression:

```js
({
  name: "Wireless Headphones",
  price: 49.99,
  inStock: true
})
```

4. Add child elements inside the container.
5. Use expressions in those elements to access the values in the applicable scope.

For example, a child text element can use:

```js
product.name
```

That expression assumes the product object is available under the name `product` in the child's scope. If your scope uses different names, use the corresponding variable.

**Important:** `v-scope` defines data for the applicable element scope. It does not automatically create an arbitrary variable name such as `product`; the name used by an expression must actually exist in the relevant scope.

## 4. Effect — `v-effect`

**Purpose:** Configure an effect expression for an element.

The **Effect** section provides a code editor. Enter the expression that should run as an effect.

### Example: Inspect a value

1. Select the element.
2. Expand **Effect**.
3. Enter:

```js
console.log("Product section is active");
```

4. Preview the page and inspect the browser's developer console.

This example is useful for testing whether an effect runs.

### Example: Update a value

If your effect needs to interact with data, use variables and operations that are valid in the current scope.

```js
console.log(product.name, product.price);
```

This example assumes `product` is available to the effect.

**Tip:** Effects can run as part of rendering and reactive updates. Avoid placing expensive operations or actions that repeatedly trigger further updates inside an effect without considering when it runs.

## 5. Show — `v-show`

**Purpose:** Control an element's visibility using an expression.

The **Show** section uses a code editor. The expression determines whether the element should be displayed.

### Example: Show a sale banner

Suppose the applicable data contains:

```js
({
  isSaleActive: true
})
```

Select the sale banner and configure **Show** with:

```js
isSaleActive
```

When `isSaleActive` evaluates to a truthy value, the banner is shown. When it evaluates to a falsy value, it is hidden.

### Example: Show a discount only for expensive products

```js
product.price > 100
```

This expression shows the element when the product price exceeds 100, assuming `product.price` is available in the expression's scope.

**When to use it:** Use Show when an element should remain part of the page structure but its visibility should depend on a condition.

## 6. Bind — `v-bind`

**Purpose:** Bind an HTML attribute to a dynamic expression.

Unlike directives that accept a single expression, **Bind** lets you select an attribute and provide its value.

### Example: Bind an image URL

1. Select an Image element.
2. Expand **Bind**.
3. Open the attribute selector.
4. Choose `src`.
5. Enter:

```js
product.imageUrl
```

The resulting attribute is equivalent to:

```html
<img v-bind:src="product.imageUrl">
```

The expression must resolve to the intended image URL.

### Example: Bind a link destination

1. Select a link element.
2. Expand **Bind**.
3. Choose `href`.
4. Enter:

```js
product.url
```

The link destination is now driven by the expression rather than a fixed URL.

### Example: Bind a CSS class

Select `class` as the attribute and enter an object expression:

```js
({
  "is-available": product.inStock,
  "is-unavailable": !product.inStock
})
```

This example illustrates conditional class values using an object expression. Check the resulting behavior in the preview and adjust the expression to match the binding format supported by your project.

### Managing bindings

- **Attribute selection:** Choose which attribute to bind.
- **Value:** Enter the expression for that attribute.
- **Add:** Add the configured binding.
- **Existing entries:** Review bindings already attached to the selected element.

If the attribute or value is incorrect, edit the relevant binding instead of adding another one unnecessarily.

## 7. On — `v-on`

**Purpose:** Run an expression when an element receives an event.

The **On** section provides an event selector, modifier controls, a value editor, and an **Add** button.

### Example: Increase a counter

Assume a `count` variable is available in the relevant scope.

1. Select a button.
2. Expand **On**.
3. Choose the `click` event.
4. Enter:

```js
count++
```

5. Click **Add**.

The resulting directive is equivalent to:

```html
<button v-on:click="count++">
  Increase
</button>
```

When the button is clicked, the expression increments `count`.

### Example: Show a confirmation message

Choose the `click` event and enter:

```js
alert("Your changes have been saved.");
```

Click **Add** to apply the event handler.

This is a simple demonstration; in a real project, use an appropriate confirmation flow for the action being performed.

### Example: Use an event modifier

The modifier selector provides supported event modifiers. For example, a supported `prevent` modifier can prevent the event's default browser action.

For a form submission, configure the submit event, select the relevant modifier, and enter the expression that should run.

The exact event and modifier choices depend on the options available in the panel.

### Managing event handlers

- **Suffix:** Select the event name, such as `click`.
- **Modifiers:** Select any supported modifiers and add them to the configuration.
- **Value:** Enter the expression to execute.
- **Add:** Apply the event configuration.
- **Existing entries:** Review the event handlers already attached to the element.

The panel requires an event name and a value for an event handler.

## 8. Text — `v-text`

**Purpose:** Set an element's text content using an expression.

The **Text** section provides a code editor.

### Example: Display a product name

1. Select a text element.
2. Expand **Text**.
3. Enter:

```js
product.name
```

If the expression resolves to `"Wireless Headphones"`, the element displays that text.

### Example: Display a calculated total

```js
product.price * quantity
```

This expression calculates a total from the product price and quantity, provided both values exist in the applicable scope.

### Example: Display a status

```js
product.inStock ? "Available" : "Out of stock"
```

The displayed text changes according to the expression's result.

**Important:** `v-text` sets text content. Use the HTML directive when you specifically need to supply HTML markup.

## 9. HTML — `v-html`

**Purpose:** Set an element's HTML content through an expression.

The **HTML** section provides an editor configured for HTML content.

### Example: Display formatted product information

Assume `product.descriptionHtml` contains the HTML you intend to display.

1. Select the element that should contain the description.
2. Expand **HTML**.
3. Enter:

```js
product.descriptionHtml
```

The expression should resolve to the intended HTML string.

### Example: Display a fixed HTML string

```js
"<strong>Limited offer</strong>"
```

This demonstrates supplying a string containing markup.

**Security warning:** Only use trusted or properly sanitized HTML. Rendering untrusted HTML can introduce cross-site scripting vulnerabilities.

**Choosing between Text and HTML**

- Use **Text** when the result should be displayed as text.
- Use **HTML** when the result should be interpreted as markup.

## 10. View — `v-view`

**Purpose:** Enable or disable the `v-view` directive on an element.

Unlike Text or On, the **View** control is a switch rather than a code editor.

### Example: Enable view-related behavior

1. Select the element.
2. Expand **View**.
3. Turn the switch on.
4. Preview the page and test the behavior that uses this directive.

Turning the switch on adds the directive with a true value. Turning it off removes it.

The View directive is also used by supported event configurations that require view-related behavior. Enabling it does not, by itself, configure a complete animation or define what should happen when an element enters the viewport.

## 11. Ref — `v-ref`

**Purpose:** Assign a reference identifier to an element.

The **Ref** section provides a text-oriented code input.

### Example: Identify a product card

1. Select the product card container.
2. Expand **Ref**.
3. Enter:

```text
productCard
```

This assigns a reference identifier to the element through the `v-ref` attribute.

### Example: Identify a menu element

Select the menu container and enter:

```text
mainMenu
```

Choose descriptive names that are easy to recognize when working with related elements.

**Important:** A reference identifier does not automatically create a variable or make the element accessible through an arbitrary JavaScript expression. The identifier is useful only where the relevant reference behavior is supported.

## 12. Auto Animate — `v-auto-animate`

**Purpose:** Configure the `v-auto-animate` directive on an element.

The **Auto Animate** section provides a code editor.

### Example: Configure the directive

1. Select the container whose behavior you want to configure.
2. Expand **Auto Animate**.
3. Enter the value or expression required by the intended configuration.

For animated lists, grids, cards, filters, notifications, or reordering, enter the boolean expression:

```js
true
```

`v-auto-animate="true"` belongs on the container whose **direct children** change, not on each child. It uses FormKit auto-animate defaults (250 ms, `ease-in-out`); `false` disables it. Object values such as `{ duration, easing, disrespectUserMotionPreference }` or `{ add, remove, remain, duration, easing }` are also accepted. The runtime is always loaded, but the directive requires petite-vue to be enabled.

**Important:** Adding this attribute is not the same as defining a custom animation. For named animations, keyframes, or motion sequences, use **Animation Builder** or **Motion Builder** as appropriate.

## 13. For — `v-for`

**Purpose:** Repeat an element for each item in a collection.

The **For** section has three fields:

- **Var:** The variable name for the current item.
- **Index:** The variable name for the current item's index.
- **Array:** The expression that provides the collection.

### Example: Render a list of products

Assume the available data includes a `products` array:

```js
[
  { name: "Keyboard", price: 35 },
  { name: "Mouse", price: 20 },
  { name: "Headphones", price: 50 }
]
```

Configure the selected repeated element as follows:

| Field | Value |
|---|---|
| Var | `product` |
| Index | `index` |
| Array | `products` |

The resulting directive is equivalent to:

```html
<div v-for="(product, index) in products">
  <h3 v-text="product.name"></h3>
  <p v-text="product.price"></p>
</div>
```

The element is repeated for each item in the array. Each iteration receives the configured item variable and index variable.

### Example: Display the item's position

Use the index variable in a child expression:

```js
index + 1
```

This calculates a one-based position for display, while the actual array index starts at zero.

### Important configuration rules

1. Select the element you want to repeat.
2. Enter a valid variable name in **Var**.
3. Enter a valid variable name in **Index**.
4. Enter the collection expression in **Array**.
5. Ensure both variable fields are filled before configuring the array expression.
6. Confirm that the collection exists and contains the expected items.

The Array editor can offer available data and REST API model suggestions.

For larger data-driven sections, see **Looper**, which provides additional controls for repeated content.

## 14. If — `v-if`

**Purpose:** Conditionally render an element based on an expression.

The **If** section provides a code editor.

### Example: Show a message when a product is available

Assume the data contains:

```js
({
  inStock: true
})
```

Select the message element and configure **If** with:

```js
inStock
```

The element is rendered when the condition evaluates to a truthy value.

### Example: Show a discount for expensive products

```js
product.price > 100
```

This condition is true when the product price exceeds 100.

### Example: Combine conditions

```js
product.inStock && product.price < 100
```

This expression is true when the product is in stock and costs less than 100.

### Example: Display different elements

You can configure different elements with different conditions:

- Available message: `product.inStock`
- Out-of-stock message: `!product.inStock`

This allows each element to be rendered according to the same underlying value.

**Important:** `v-if` controls whether an element is rendered. Use **Show** when you need visibility to depend on an expression instead.

## 15. Use the Commands Panel Efficiently

### Search for a directive

Type the directive's display name or identifier in the search field. Clear the search to restore the full directive list.

### Understand the input controls

| Control | How to use it |
|---|---|
| Code editor | Enter the expression or object value required by the directive. |
| Attribute selector | Choose the HTML attribute for a binding. |
| Event selector | Choose the event for an event handler. |
| Modifier selector | Add supported modifiers to an event handler. |
| Switch | Enable or disable a switch-based directive. |
| Var and Index fields | Name the current item and index in a loop. |
| Array field | Enter the collection expression for a loop. |
| Add button | Apply a binding or event configuration after completing its required fields. |

### Remove a directive

For supported directive controls, clearing the value removes the corresponding attribute. For bindings and event handlers, identify the specific entry you want to change before removing or replacing it.

### Work with Symbols

If the selected element belongs to a Symbol, changes to its directives can update the reusable Symbol. Review the Symbol's behavior when editing shared elements.

## 16. Troubleshooting

**The directive does not appear.**

Select the intended element and check whether the directive is available for that element type. Some directives are hidden for the page wrapper and its direct children.

**An expression returns an unexpected value.**

Check the variable names, data scope, expression syntax, and the type of value returned.

**A loop does not render items.**

Verify the Array expression and make sure it resolves to a collection. Also check that both the Var and Index fields are populated.

**A click handler does not run.**

Confirm that you selected the intended event, entered a valid expression, and clicked **Add** to apply the configuration.

**The HTML is not displayed as expected.**

Check whether the expression returns an HTML string and ensure the content is trusted. If you only want to display text, use the Text directive instead.

**The element is hidden unexpectedly.**

Inspect its Show and If directives. A false Show expression hides an element, while a false If condition prevents it from being rendered.

**A reference name does not work as a variable.**

The Ref directive assigns a reference identifier; it does not automatically declare a JavaScript variable. Use a reference only in a context that supports it.

## Related Features

- **Traits** — configure element properties and attributes.
- **Global Traits** — configure shared element behaviors.
- **WordPress Traits** — connect elements to WordPress data, queries, and conditions.
- **Looper** — build data-driven repeated content.
- **Animation Builder** — configure keyframe animations.
- **Motion Builder** — configure motion sequences.
- **Interactions** — configure interactive behaviors.