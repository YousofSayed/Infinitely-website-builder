# WordPress Tokens

WordPress tokens let you reference values provided by your connected WordPress site using the `{{...}}` syntax. Infinitely Studio provides a token picker and code-editor suggestions to help you find available token paths and insert them into supported fields.

## 1. Token Syntax

A WordPress token uses double curly braces around its key:

```text
{{token.path}}
```

For example:

```text
{{post.meta._price}}
{{user.display_name}}
```

These examples demonstrate the token syntax and dot notation. The available token keys depend on the data exposed by your connected WordPress site and the context in which you are editing.

A token is a reference to a value; it is not the value itself and does not create the underlying WordPress data.

## 2. Understand Token Paths

A token key can identify a value nested inside a data object. Dot notation separates the parts of that path.

For example:

```text
{{post.meta._price}}
```

The path is `post.meta._price`. It references the `_price` metadata value associated with the post data exposed to the token system.

Another example:

```text
{{user.display_name}}
```

The path is `user.display_name`, which references the user's display name when that token is available in the current context.

**Important:** These are example paths shown in Infinitely Studio's WordPress-related controls. Do not assume that every possible path exists or is available for every post, template, or field. Use the token list supplied by your connected WordPress site.

## 3. Insert Tokens with the Token Picker

Infinitely Studio provides a WordPress token picker for supported text inputs and text areas.

1. Open your WordPress project.
2. Focus a supported field that accepts token insertion.
3. Type `{{` to open the WordPress token suggestions.
4. Search for the token you need.
5. Select the matching result to insert its key surrounded by `{{` and `}}`.

The picker can search by token key, label, or type. It also provides a refresh action when you need to refresh the available token list.

### Example

Suppose you are editing a supported field and want to reference the current user's display name.

1. Type `{{`.
2. Search for `user.display_name` or part of its label.
3. Choose the matching token if it is available.
4. The field receives:

```text
{{user.display_name}}
```

You can then combine the token with ordinary text, provided the field supports the resulting content.

### Where the picker works

The picker is designed for supported text inputs and text areas. It does not open for every type of control: disabled fields, read-only fields, certain special input types, and fields explicitly excluded from token insertion are not supported.

If typing `{{` does not open the picker, confirm that the field supports token insertion. You can also use the code-editor suggestions described below where available.

## 4. Use Tokens in Code Editors

Infinitely Studio also provides token suggestions in supported code-editor contexts.

When editing a supported code field, type the opening braces and begin entering a token key. The suggestions can match the key as you type, including paths that use dot notation, hyphens, or bracket notation.

For example, start with:

```text
{{post.
```

Then continue typing to narrow the available suggestions.

When a matching token is available, the suggestion provides information about it before you insert it.

The token suggestions are registered for the JavaScript, TypeScript, and HTML code-editor languages. This does not mean that every editor or every field automatically supports token insertion; the editor must use the relevant token suggestions.

## 5. Understand Token Suggestions

A token suggestion can show the following information:

| Information | Meaning |
|---|---|
| Key | The token path that you insert into your content. |
| Label | A description of what the token represents. |
| Type | The value type reported for the token. |
| Live Value | A preview of the current value, when available. |
| Resolves | Whether the token is reported as resolving successfully. |
| Items | An item count when the token provides this information. |

### Token types

The suggestions distinguish several value types:

- **String** — text data.
- **Number** — integer or floating-point data.
- **Boolean** — a true-or-false value.
- **Array** — a collection of values.
- **Null** — a value that is currently null.

These types describe the values reported by the token source. They do not guarantee that every content field can display every type in the same way.

### Live Value and Resolves

Use **Live Value** to inspect the value currently reported for a token. Use **Resolves** to check whether the token is reported as resolving.

For example, a token may be listed but show a null live value. This does not necessarily mean the token syntax is invalid; the referenced data may be empty or unavailable in the current context.

## 6. Write Content with Tokens

You can combine ordinary text and token references in a supported content field.

### Example 1: User greeting

```text
Welcome, {{user.display_name}}!
```

The sentence contains ordinary text and a token reference for the user's display name.

### Example 2: Post metadata

```text
Price: {{post.meta._price}}
```

The `Price:` label is literal text. The token references the post metadata value.

### Example 3: Use multiple references

You can include multiple tokens in one field when the field and its content-processing context support them:

```text
Author: {{user.display_name}}
Price: {{post.meta._price}}
```

This example illustrates the syntax. Whether both references resolve depends on the token data available to the current WordPress context.

**Do not assume that inserting a token automatically fetches or creates missing data.** The token must be available and its referenced value must be supplied by the WordPress token source.

## 7. Tokens Depend on WordPress Context

Infinitely Studio requests WordPress tokens for the current project and the currently configured WordPress item. The returned token list can therefore depend on the active context.

Keep the following in mind:

- Different WordPress items or contexts may expose different token values.
- A token that is available in one context may not be available in another.
- Post metadata references require the corresponding metadata to be available.
- User-related references require the relevant user data to be exposed.
- Array tokens represent collections, so their use may differ from a token that represents a single text value.

When changing the selected WordPress item, verify that the tokens you use are available for that item's context.

## 8. Troubleshooting

### The token picker does not open

- Confirm that you are working in a WordPress project.
- Focus a supported text input or text area.
- Type `{{` without spaces inside the opening delimiter.
- Check whether the field is disabled, read-only, or excluded from token insertion.
- In a supported code editor, try typing `{{` to trigger suggestions.

### I cannot find the token I need

- Search by part of the token key or label.
- Check the available token list rather than guessing the path.
- Refresh the token picker if the available list may have changed.
- Confirm that the relevant data is available in the current WordPress context.

### A token is listed but has an empty value

- Inspect its **Live Value** when available.
- Check the **Resolves** status.
- Verify that the referenced WordPress data or metadata exists.
- Confirm that you are editing the intended post or template context.

### The token appears as literal text

The `{{...}}` syntax identifies a token, but its evaluation depends on the field and content-processing context. Not every field automatically evaluates tokens. Confirm that the field supports WordPress token processing instead of assuming that the braces will be interpreted everywhere.

### An array token does not display as expected

Check the token's reported type. An array represents a collection, not necessarily a single text value. Use it only in a context that supports the way you intend to consume that collection.

## Related Guides

- **WordPress Content** — create and edit WordPress posts and templates.
- **WordPress Queries** — configure WordPress data queries.
- **WordPress Conditions** — configure conditions using WordPress data.
- **WordPress Traits** — configure WordPress-specific element settings.
- **Code Editor** — work with supported code-editing features.