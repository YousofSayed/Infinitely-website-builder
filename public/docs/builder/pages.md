# Pages

The **Pages** manager lets you manage pages in a normal Infinitely Studio project or manage supported WordPress entries in WordPress mode.

It provides controls for searching, creating, configuring, downloading, uploading, and deleting entries. The available controls and settings depend on the active mode and the type of entry you select.

## 1. Open Pages

1. Open your project in Infinitely Studio.
2. Open the **Pages** manager from the editor.
3. Browse the available pages or WordPress entries.
4. Use the search field to find an entry.
5. Use the actions displayed on an entry to manage it.

In normal mode, the manager lists pages belonging to the project.

In WordPress mode, it lists supported WordPress entries and displays each entry's content type beside its name.

Each entry provides three main actions:

- **Delete:** Remove the entry, subject to deletion restrictions.
- **Settings:** Open the entry's metadata and related settings.
- **Download page:** Download the entry as a JSON file.

The manager also provides an upload control for importing JSON files. Normal mode additionally provides a page creation field and button.

## 2. Create a page

The **Page Name** field is available in normal mode.

1. Open **Pages**.
2. Enter a name in the **Page Name** field.
3. Click the create button, identified by the **Create page** tooltip, or press Enter while the field is focused.
4. Wait for the success notification.

Infinitely Studio converts the name to lowercase, creates the page's initial data, and prepares its associated HTML, CSS, and JavaScript files.

### Example: Create an About page

Enter:

```text
about
```

Create the page. It will appear in the project as `about`.

You can then select and build its content in the editor.

### Naming pages

Use short, descriptive names that are easy to recognize.

Examples:

- `about`
- `contact`
- `services`
- `pricing`
- `blog`

The entered name is trimmed and converted to lowercase when creating a normal-mode page. Keep names consistent to make pages easier to find and manage.

### Create WordPress content

In WordPress mode, the same creation control opens the WordPress creation workflow rather than creating a normal local page.

Use that workflow to create the appropriate WordPress entry.

## 3. Find entries with Search

The Pages manager includes a search field.

### Normal mode

Search uses page names.

For example, searching for `about` helps locate a page named `about`.

### WordPress mode

Search can match these entry fields:

- Name
- ID
- Title
- Slug

Use search to find a specific WordPress entry when the project contains many posts, pages, or templates.

## 4. Open entry Settings

Each entry has a **Settings** action.

1. Find the entry in the Pages manager.
2. Click its settings icon.
3. Review the settings available for that entry.
4. Change the required fields.
5. Click **Save Helmet** to save your changes.

The settings panel adapts to normal and WordPress modes. In WordPress mode, some controls also depend on whether the selected entry is a regular entry or a template.

The following sections explain every field and conditional option present in the settings panel.

## 5. Page and Post Title

The title field is labeled **Page Title** in normal mode and **Post Title** in WordPress mode.

It updates the title stored in the entry's settings.

Example:

```text
About Us | Infinitely Studio
```

Use a clear title that describes the page or content.

## 6. Author

The **Author** field stores the author metadata associated with the entry's settings.

Example:

```text
Infinitely Studio
```

Enter the author value you want associated with the page or post metadata.

## 7. Site Icon and Featured Image

The image control changes according to the active mode.

### Normal mode: Site Icon

The panel displays **Site Icon**.

1. Click the image preview.
2. Select an image file.
3. Wait for the preview to update.
4. Save the settings.

The selected image is stored in the page's helmet settings as its icon. The current implementation also writes the selected image to the project's `logo.png` file, so treat this control carefully if your project uses a shared logo.

### WordPress mode: Featured Image

The panel displays **Featured Image** instead.

1. Click the image preview.
2. Select an image file.
3. Review the updated preview.
4. Save the settings.

In WordPress mode, the selected image is saved through the WordPress entry's helmet update workflow as its logo/image value.

**Important:** The labels differ by mode: **Site Icon** in normal mode and **Featured Image** in WordPress mode.

## 8. Description

The **Description** field accepts text describing the page or post.

Example:

```text
Learn about Infinitely Studio and our approach to website building.
```

Enter the description you want stored in the entry's metadata, then save the settings.

## 9. Keywords

The **Keywords** field accepts a text value containing keywords.

Example:

```text
website builder, visual editor, web design
```

Enter the desired value and save it with the other settings.

## 10. WordPress Template option

The **Template** selector is available in WordPress mode when the selected entry is **not itself a template**.

This option lets you select a template for the current WordPress entry.

### How to assign a template

1. Open **Pages** in WordPress mode.
2. Find the WordPress entry you want to configure.
3. Open its **Settings**.
4. Locate the **Template** selector.
5. Choose a template from the available options.
6. Click **Save Helmet**.

The selector's options are loaded from WordPress entries of the `inf_template` content type. The choices are presented using their slugs.

For example, if your available template slugs include:

```text
default
single-product
landing-page
```

you can select the appropriate available template for the current entry.

The exact choices depend on the templates available in your connected WordPress project.

### When the Template selector is hidden

The selector is hidden when the selected WordPress entry is itself recognized as a template.

In that case, the settings panel shows **Post for template preview** instead.

## 11. WordPress: Post for template preview

When the selected WordPress entry is a template, the settings panel displays **Post for template preview**.

This option lets you choose a compatible WordPress entry to preview with the template.

### How to select a preview post

1. Open **Pages** in WordPress mode.
2. Find the template entry.
3. Open its **Settings**.
4. Locate **Post for template preview**.
5. Choose an available post from the selector.
6. Click **Save Helmet**.

The selector displays matching post slugs. The available posts are filtered using the template association stored in their metadata: the post must not itself be a template and its `inf_template_type` metadata must match the current template's name, ignoring letter case.

If no posts match that association, the selector may have no available choices.

### Template assignment versus template preview

These options serve different purposes:

| Option | Appears when | Purpose |
|---|---|---|
| **Template** | The selected WordPress entry is not a template | Assign a template to the entry |
| **Post for template preview** | The selected WordPress entry is a template | Choose a compatible post to preview with that template |

Do not confuse selecting a template for a post with selecting a post for a template preview.

## 12. Custom Meta Tags

The **Custom Meta Tags** field provides an HTML code editor for entering custom meta-tag markup.

Example:

```html
<meta name="theme-color" content="#020617">
<meta name="author" content="Infinitely Studio">
```

Enter valid HTML markup appropriate for your project.

This editor is available in both normal and WordPress modes.

### Adding a robots meta tag

The current settings panel does not display a separate **Robots** input, even though a `robots` property exists in the page metadata types.

If you need to specify a robots meta tag, you can add it through **Custom Meta Tags**, for example:

```html
<meta name="robots" content="noindex, nofollow">
```

Use the appropriate directive for your intended indexing behavior, and avoid adding conflicting duplicate meta tags.

## 13. Save settings

After editing the settings:

1. Review your changes.
2. Click **Save Helmet**.
3. Wait for the success notification.

The save button is disabled when there are no unsaved changes. In WordPress mode, it is also disabled while the relevant entry settings are loading, refetching, or being saved.

The save operation differs by mode:

- **Normal mode:** Saves the entry's helmet metadata to the project and updates the relevant page preview.
- **WordPress mode:** Sends the updated helmet settings through the WordPress integration for the selected entry.

A successful save displays a confirmation notification.

## 14. Download a page or WordPress entry

Each entry has a **Download page** action.

### Normal mode

Downloading a page creates a JSON file containing the page data and its associated HTML, CSS, and JavaScript content.

To download a page:

1. Open **Pages**.
2. Find the page.
3. Click **Download page**.
4. Save the generated JSON file.

The file is named after the page, for example:

```text
about.json
```

This format is useful for backing up a page or transferring it to another compatible Infinitely Studio project.

### WordPress mode

Downloading a WordPress entry creates a JSON file containing the selected entry's data.

The filename is based on the entry's name.

A downloaded WordPress entry is not the same as a full project export.

## 15. Upload pages and WordPress entries

The **Upload pages** control accepts multiple JSON files.

The import process differs by mode.

### Upload in normal mode

Normal-mode imports expect files in Infinitely Studio's downloaded-page format.

1. Download a page from a compatible project, or use an existing compatible page JSON file.
2. Open the destination project's **Pages** manager.
3. Click **Upload pages**.
4. Select one or more `.json` files.
5. If an existing page is eligible for replacement, review the overwrite confirmation.
6. Wait for the completion notification.

The importer checks for required data, including the download marker, page name, and page paths. It restores the page's associated HTML, CSS, and JavaScript content.

If an imported page already exists and its paths match the expected page-file naming pattern, Infinitely Studio asks whether you want to overwrite it.

**Important:** Use files produced by the compatible page-download workflow. A JSON file containing arbitrary data is not necessarily a valid page import.

### Upload in WordPress mode

In WordPress mode, selected JSON files are converted into WordPress entry data.

The import workflow uses these values from each file:

- `type` as the WordPress post type
- `title` as the post title
- `content` as the post content
- `name` as the post slug
- `meta` as the associated metadata

The import operation sets the new entry's post status to `publish`.

To upload:

1. Open **Pages** in WordPress mode.
2. Click **Upload pages**.
3. Select the JSON files.
4. Wait for the import result.

Use JSON files containing the expected entry structure. Unlike normal-mode page imports, WordPress-mode uploads use the entry's fields to construct WordPress post data.

## 16. Delete a page or WordPress entry

Each entry has a delete action.

1. Open **Pages**.
2. Locate the entry.
3. Click its delete icon.
4. Review the confirmation prompt.
5. Confirm only if you want to proceed.

### Normal-mode restriction

The `index` page cannot be deleted through the Pages manager. The check is case-insensitive, so names such as `Index` are also protected.

For other pages, deletion removes the page data and its associated HTML, CSS, and JavaScript files.

### WordPress-mode restriction

The currently edited WordPress entry cannot be deleted through this manager.

If you attempt to delete it, Infinitely Studio displays an error notification. Select another entry for editing before trying to delete the original one.

Other WordPress entries are deleted through the WordPress integration.

**Important:** Download important entries before deleting them if you need a backup. Review the confirmation prompt before proceeding.

## 17. Normal mode and WordPress mode

| Capability | Normal mode | WordPress mode |
|---|---|---|
| List entries | Project pages | Supported WordPress entries, including their content types |
| Search | Page names | Name, ID, title, and slug |
| Create | Creates a local project page | Opens the WordPress creation workflow |
| Title | Page Title | Post Title |
| Author | Available | Available |
| Image control | Site Icon | Featured Image |
| Description | Available | Available |
| Keywords | Available | Available |
| Template selector | Not displayed | Displayed for non-template entries |
| Template preview selector | Not displayed | Displayed for template entries |
| Custom Meta Tags | Available | Available |
| Download | JSON containing page data and HTML, CSS, and JavaScript | JSON containing the selected entry's data |
| Upload | Imports compatible Infinitely Studio page JSON | Converts JSON fields into WordPress entry data |
| Delete restriction | Cannot delete `index` | Cannot delete the currently edited entry |

## 18. Troubleshooting

**I cannot create a normal-mode page.**

Make sure the Page Name field is not empty. Wait for the operation to finish and check for a success or error notification.

**The WordPress Template selector is missing.**

The Template selector is shown only for WordPress entries that are not themselves templates. If the selected entry is a template, the panel displays **Post for template preview** instead.

**The Post for template preview selector has no choices.**

The available posts are filtered by their `inf_template_type` metadata and the current template's name. Check that compatible entries exist and have the expected association.

**My WordPress entry does not use the template I selected.**

Reopen the entry's settings, check the Template selection, save the settings, and verify that the connected WordPress workflow has applied the intended configuration.

**An uploaded normal-mode page is rejected.**

Confirm that the file was exported through the compatible page-download workflow and includes the required page name, download marker, and paths.

**A page already exists during import.**

Review the overwrite prompt carefully. Cancel if you want to keep the existing page unchanged.

**I cannot delete the index page.**

This is intentional protection for the normal project's `index` page.

**I cannot delete a WordPress entry.**

The manager prevents deletion of the currently edited WordPress entry. Switch to another entry before deleting it.

**My metadata changes are not saved.**

Make sure the settings have unsaved changes, click **Save Helmet**, and wait for the success notification. In WordPress mode, also check that the entry has finished loading and the save operation has completed.

## Recommended workflow

For a normal project:

1. Create the required pages.
2. Build each page in the editor.
3. Configure its title, author, icon, description, keywords, and custom meta tags.
4. Download important pages as backups.
5. Upload compatible page JSON files when transferring content.
6. Review the confirmation prompt before deleting a page.

For WordPress projects:

1. Use the Pages manager to find the relevant entry.
2. Open its settings and review the metadata.
3. Assign a template to a regular entry when the Template selector is available.
4. Open a template entry's settings and select a compatible preview post when needed.
5. Save the settings and verify the result.
6. Download important entries before replacing or deleting them.

## Related features

- **Workspace:** Open and manage projects.
- **Styling:** Configure page and element appearance.
- **Responsive Design:** Adjust layouts for different viewport sizes.
- **Media:** Add images and other media to pages.
- **Templates:** Manage reusable page and layout designs.
- **Symbols:** Reuse shared components across pages.
- **Export and Publish:** Export project output or publish the website.