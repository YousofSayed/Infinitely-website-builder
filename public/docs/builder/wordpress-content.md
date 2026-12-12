# WordPress Content

Infinitely Studio lets you select existing WordPress posts and templates, create new ones, edit their designs, and use WordPress tokens to insert dynamic values into supported content fields.

## 1. How WordPress Content Works

Infinitely Studio provides two main screens for WordPress content:

- **Select** — choose an existing post or template to edit.
- **Create** — create a new WordPress post or template.

Posts and templates use separate workflows. A post can be associated with a template, while a template is managed as its own WordPress item.

## 2. Open the WordPress Content Screen

1. Open your WordPress project in Infinitely Studio.
2. When no WordPress item is currently selected for editing, Infinitely Studio opens the **Select Post To edite** screen.
3. Use the buttons at the top of the screen to switch between **Workspace**, **Create**, and the selection workflow.

The **Select** screen is where you choose an existing post or template. The **Create** screen is where you create a new post or template.

### Navigate between Select and Create

- On the **Select** screen, click **Create** to open the creation screen.
- On the **Create** screen, click **Select** to return to the selection screen.
- Click **Workspace** to return to the Workspace.

## 3. Create a WordPress Post

1. Open **Create**.
2. Choose **Create post**.
3. Under **Select post type**, choose the WordPress post type you want to create.
4. Under **Select template**, choose the template to associate with the new post.
5. Under **Enter new page name**, enter the post name.
6. Click **Create**.

The post is created in WordPress with its status set to `publish`. Its initial content is empty, and Infinitely Studio initializes its design metadata.

**Important:** Creating a post does not automatically open it in the visual editor. After creation, go to **Select**, choose its post type and slug, and click **Edite** to begin editing it.

### Example

Suppose you want to create a blog article:

- **Post type:** `post`
- **Template:** `single-post`
- **Name:** `welcome-to-our-blog`

Select those values and click **Create**. Then return to **Select**, choose the `post` type, select the new post's slug, and click **Edite**.

## 4. Select and Edit an Existing WordPress Post

1. Open **Select**.
2. Choose **post**.
3. Under **Select Post Type**, choose the required WordPress post type.
4. Under **Select post**, choose the post by its slug.
5. Click **Edite**.

Infinitely Studio loads the selected post and its available Infinitely design metadata, then opens the visual editor.

The post selector obtains its options from the selected post type. If you cannot find a post, first confirm that you selected the correct post type.

### Example

To edit an existing blog article:

1. Select the `post` post type.
2. Select the article's slug, such as `welcome-to-our-blog`.
3. Click **Edite**.
4. Make your design changes in the visual editor.

## 5. Create a WordPress Template

1. Open **Create**.
2. Choose **Create template**.
3. Under **Select template**, choose one of the suggested template names or type a custom name.
4. Click **Create**.

The template is created as an `inf_template` item in WordPress. Its initial content is empty, and its Infinitely metadata records the selected template name as its template type.

Creating the template does not automatically open it in the visual editor.

### Example

To create a template named `single-product`:

1. Open **Create template**.
2. Select or type `single-product`.
3. Click **Create**.
4. Open **Select**, choose **template**, select `single-product`, and click **Edite**.

## 6. Select and Edit an Existing Template

1. Open **Select**.
2. Choose **template**.
3. Under **Select Template**, choose the template by its slug.
4. Click **Edite**.

Infinitely Studio opens the selected template in the visual editor.

Templates are selected separately from posts. To edit a template, use the **template** selection screen rather than selecting a post type.

## 7. Write Dynamic Content with WordPress Tokens

WordPress tokens let you insert values supplied by the connected WordPress site into supported fields. Instead of typing a value directly, you can reference a token using double curly braces:

```text
{{token.path}}
```

The token path identifies the value you want to use. For example, these token paths are shown in Infinitely Studio's WordPress-related controls:

```text
{{post.meta._price}}
{{user.display_name}}
```

- `{{post.meta._price}}` references the post's `_price` metadata value.
- `{{user.display_name}}` references the user's display name.

These are examples of token paths, not a guarantee that every token is available in every editing context. Use the tokens provided by your connected WordPress site.

### How to insert a token

1. Open a WordPress post or template in the visual editor.
2. Select a content field that supports WordPress token insertion.
3. Type `{{` to open the token suggestions where the picker is supported.
4. Search the available tokens by their key, label, or type.
5. Select the token you need. Infinitely Studio inserts the token using the `{{...}}` format.
6. Add ordinary text before or after the token if needed.

You can also type the token manually when you know its exact key. Make sure the key is valid and that the token has the required opening and closing braces.

### Example 1: Combine text with a dynamic value

Suppose you want to display a user's name in a supported content field:

```text
Welcome, {{user.display_name}}!
```

The text is written normally, while the token identifies the value to insert.

### Example 2: Reference post metadata

To reference a product's price metadata, you can write:

```text
Price: {{post.meta._price}}
```

Here, `Price:` is ordinary text and `{{post.meta._price}}` references the metadata value.

The token does not create the metadata itself. The corresponding value must exist and be available from WordPress.

### Example 3: Use the token suggestions

When you type the opening braces in a supported code editor, Infinitely Studio can suggest matching WordPress tokens. Suggestions show information such as:

- **Key** — the token path to insert.
- **Type** — the value's reported type, such as a string, array, Boolean, number, or null.
- **Label** — a description of the token.
- **Live Value** — a preview of the value currently reported for the token.
- **Resolves** — whether the token is reported as resolving successfully.

Use these details to choose the correct token rather than guessing its path.

### Important notes about tokens

- **Use the exact token key.** Token paths are provided by the connected WordPress site and can vary depending on the available data.
- **Use dot notation for nested values.** For example, `post.meta._price` identifies a value nested under the post's metadata.
- **A token is a reference, not literal content.** The value it represents depends on the data available when the content is processed.
- **Check the token's type and live value.** A token may resolve to a number, string, array, Boolean, null, or another supported value type.
- **Do not assume every field supports tokens.** Use the token picker or suggestions in supported fields and editors.
- **A missing value may not produce the result you expect.** Check the token's availability and resolution status if the dynamic content is empty or incorrect.

## 8. Design the Selected Post or Template

After clicking **Edite**, work on the selected item in the visual editor.

The editor loads the item's available Infinitely design metadata. This metadata stores the Infinitely design state separately from the WordPress item's ordinary content fields.

Keep these concepts distinct:

- **Post content:** the WordPress content belonging to the selected post.
- **Template association:** the template selected when creating a post.
- **Infinitely design metadata:** the saved design information used by Infinitely Studio.
- **WordPress tokens:** references to values supplied by the connected WordPress site.

Selecting a template when creating a post does not mean that the new post's content is automatically populated with the template's content. Likewise, writing a token does not create the underlying WordPress data it references.

## 9. Manage WordPress Items in the Pages Manager

The editor's **Pages** manager provides a separate way to manage supported WordPress items. It is not the entry point for the **Create** and **Select** screens described above.

In WordPress mode, the manager lists supported items that have Infinitely metadata, excluding the `inf_symbols` and `inf_blocks` post types. Therefore, it should not be treated as a complete list of every post in WordPress.

Available actions include:

- **Search:** find listed items by name, ID, title, or slug.
- **Settings:** open the item's available settings.
- **Download page:** export the item as JSON.
- **Delete:** delete the selected item, except the item currently being edited.
- **Upload pages:** import page data from JSON files.

### Download and upload

**Download page** exports the selected item as a JSON file.

**Upload pages** accepts JSON files and creates WordPress items using the supplied item data, including its type, title, content, name, and metadata. Uploaded items are created with the WordPress status `publish`.

Use these actions when you need to transfer or manage supported items; use **Select** when your goal is to open an existing post or template in the visual editor.

## 10. Troubleshooting

### My post does not appear in the selector

- Confirm that you selected the correct post type.
- Check that the post exists in the connected WordPress site.
- Select the post by its slug in the **Select post** field.

### I created a post, but the editor did not open

This is expected. Creating a post and editing a post are separate steps. Open **Select**, choose the post type and the new post's slug, then click **Edite**.

### I created a template, but the editor did not open

Open **Select**, choose **template**, select the template's slug, and click **Edite**.

### A token is not suggested

- Confirm that you are editing a WordPress project.
- Type `{{` in a field or editor that supports token suggestions.
- Search using part of the token's key or label.
- Check whether the token is available in the current WordPress context.

### A token returns an empty or unexpected value

- Confirm that the token key is correct.
- Check the token's **Live Value** and **Resolves** information when available.
- Confirm that the referenced post metadata or user data exists.
- Check the token's reported type and make sure it is appropriate for the content field.

### The Pages manager does not show every WordPress post

The WordPress Pages manager lists supported items with Infinitely metadata and excludes `inf_symbols` and `inf_blocks`. Use the **Select** screen to choose an existing post by post type and slug.

## Related Guides

- **Pages** — manage supported page items and import or export page data.
- **Templates** — work with templates in Infinitely Studio.
- **Symbols** — reuse and manage symbols.
- **WordPress Traits** — configure WordPress-specific element settings.
- **WordPress Queries** — configure WordPress data queries. 