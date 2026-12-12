# WordPress Conditions

The **WordPress Conditions Builder** lets you create reusable conditions based on WordPress data. Each condition contains rules that compare a token path with a value using an operator. You can then select a saved condition through the **Inf If** trait to control conditional content.

For example, you can create conditions to show content when a product's price exceeds a specified value, when a user's role matches a value, or when a post's type matches a specified type.

## 1. Open Conditions Builder

1. Open your project in **WordPress mode**.
2. Open the **WordPress** panel.
3. Open **Conditions**.
4. If no conditions exist, enter a name in the **Condition name** field.
5. Click **Add Condition**.

The new condition appears in the conditions list. Select it to open its editor.

Each condition has a name, a unique ID, and a list of rules. The name identifies it in the interface, while the ID is used to reference it from other features.

## 2. Configure a condition

The condition editor contains three main areas:

- **Condition Name** — identifies the saved condition.
- **Logic Rules** — defines the comparisons that determine the condition.
- **Generated JSON** — previews the condition's rule structure.

### Name the condition

Enter a descriptive name, such as:

- `Expensive Products`
- `Featured Content`
- `Premium User`
- `Published Posts`

Use names that explain when the condition should match. These names appear in the **Inf If** condition selector.

### Add a rule

Click **+ Add Rule** to create a comparison.

Each rule contains three fields:

| Field | Purpose |
|---|---|
| Variable (Token Path) | The data path to evaluate. |
| Operator | How the variable is compared. |
| Value | The expected value for the comparison, except for empty-value operators. |

For example, a rule could compare `product.price` against `100`.

The token path uses dot notation to access nested data. Examples shown in the editor include `user.roles`, `post.type`, `product.price`, `{{post.meta._price}}`, and `{{user.display_name}}`.

Use a path that matches the actual data available in the context where the condition is evaluated.

## 3. Choose a comparison operator

The builder provides the following operators.

| Operator | Meaning | Example |
|---|---|---|
| Equals (`==`) | Checks equality. | `post.type` equals `post`. |
| Not Equals (`!=`) | Checks inequality. | `post.type` is not `page`. |
| Includes (Array) | Checks whether an array includes a value. | `user.roles` includes `editor`. |
| Not Includes | Checks whether an array does not include a value. | `user.roles` does not include `subscriber`. |
| Greater Than (`>`) | Checks whether a value is greater than another. | `product.price` is greater than `100`. |
| Less Than (`<`) | Checks whether a value is less than another. | `product.price` is less than `50`. |
| Greater or Equal (`>=`) | Checks whether a value is greater than or equal to another. | `product.price` is at least `100`. |
| Less or Equal (`<=`) | Checks whether a value is less than or equal to another. | `product.price` is at most `50`. |
| Contains (String) | Checks whether a string contains text. | A title contains `Sale`. |
| Not Contains | Checks whether a string does not contain text. | A title does not contain `Draft`. |
| Starts With | Checks the beginning of a string. | A slug starts with `product`. |
| Ends With | Checks the end of a string. | A slug ends with `sale`. |
| Is Empty | Checks whether a value is empty. | A custom field is empty. |
| Is Not Empty | Checks whether a value is not empty. | A custom field has a value. |

The **Value** field is hidden for `Is Empty` and `Is Not Empty`, because these operators do not require an expected value.

## 4. Combine rules with AND and OR

When you add multiple rules, the builder inserts a logic selector between them.

- **AND** — requires the connected rules to match together.
- **OR** — allows the condition to match when either connected rule matches.

### Example: Show expensive products

Create a condition named `Expensive Products`.

1. Click **+ Add Rule**.
2. Set the variable to `product.price`.
3. Set the operator to **Greater Than**.
4. Enter `100` as the value.
5. Save the condition.

This defines a price comparison for products whose price is greater than `100`.

### Example: Match either of two post types

Create a condition named `Articles or Pages`.

1. Add a rule for `post.type`.
2. Set the operator to **Equals** and the value to `post`.
3. Add another rule for `post.type`.
4. Set the operator to **Equals** and the value to `page`.
5. Change the logic selector between the rules to **OR**.
6. Save the condition.

The two comparisons are connected with OR logic.

### Example: Require multiple conditions

Create a condition named `Premium Products`.

1. Add a rule comparing `product.price` with `100` using **Greater Than**.
2. Add a second rule comparing the appropriate product-status token with `featured` using **Equals**.
3. Set the logic selector to **AND**.
4. Save the condition.

This combines both comparisons into one condition. Replace the example token paths and values with those available in your actual WordPress data.

## 5. Review the Generated JSON

The **Generated JSON** area displays the condition's rule structure as you edit it.

A single rule has this general structure:

```json
[
  {
    "var": "product.price",
    "operator": "greater",
    "value": "100"
  }
]
```

When you add multiple rules, the structure also includes the selected logic operators, such as `and` or `or`.

Use this preview to check that the variable path, operator, expected value, and rule order are configured as intended.

## 6. Save a condition

1. Finish editing the condition name and rules.
2. Click **Save** in the editor header.
3. Wait for the success notification.

The editor indicates unsaved changes and enables **Save** when changes are pending. Saving updates the project's conditions and synchronizes the project configuration with WordPress.

If you navigate away from the editor before saving, your latest changes may not be persisted.

## 7. Manage saved conditions

The conditions list provides these actions for each saved condition.

- **Open:** Select the condition to edit its name and rules.
- **Copy Condition ID:** Copy the condition's identifier for reference.
- **Export Condition:** Download the condition as a JSON file.
- **Delete Condition:** Confirm removal of the condition.

When no conditions exist, the empty state also provides an upload control for importing a condition JSON file.

Keep a backup of a condition before deleting it if you may need it again.

## 8. Use a condition with Inf If

The **Inf If** trait connects an element to a saved condition.

1. Create and save your condition in Conditions Builder.
2. Select the element whose display should depend on that condition.
3. Open its **Traits** panel.
4. Find **Inf If**.
5. Select your saved condition in the **Condition** field.
6. Save your page or project changes as appropriate.

### Example: Conditional product content

Suppose you created a condition named `Expensive Products` that checks whether `product.price` is greater than `100`.

1. Select the product content element you want to control.
2. Open **Inf If** in its Traits panel.
3. Select `Expensive Products`.
4. Save your changes.

The condition defines the comparison, and the **Inf If** trait associates that condition with the element. The result depends on the data context and how the condition is evaluated.

## 9. Troubleshooting

**My condition does not appear in Inf If.**

- Make sure the condition has been created and saved.
- Confirm that you are working in the correct project.
- Reopen the condition selector after saving.

**My condition does not match the expected data.**

- Check the token path and its capitalization.
- Verify that the value exists in the current data context.
- Confirm that the operator matches the kind of comparison you want.
- Review AND/OR logic between rules.

**My changes are not saved.**

- Check whether the editor indicates unsaved changes.
- Click **Save** and wait for the success notification.
- Check the WordPress connection if saving fails.

**My imported condition fails.**

- Confirm that the file contains valid JSON.
- Import a JSON file previously exported from Conditions Builder.
- If the file does not include a condition ID, the importer generates one.

**I cannot find Add Condition after creating a condition.**

The name field, the upload control, and the **Add Condition** button stay available above the list even after you create conditions — you can keep adding or importing more at any time. The list itself provides open, copy ID, export, and delete actions for each condition.

## Related Features

- **WordPress Traits** — Understand the Inf If trait and other WordPress-specific element controls.
- **Inf If** — Associate an element with a saved condition.
- **Query Builder** — Create saved WordPress queries.
- **Inf Query** — Connect elements to saved query results.