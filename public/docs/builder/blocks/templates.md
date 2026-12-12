# Templates

**Templates** let you save an existing element or component as reusable content and add it to other pages through the **Blocks** panel.

Use Templates for page sections and components you want to reuse without rebuilding them each time, such as hero sections, feature sections, pricing layouts, testimonials, and footers.

Infinitely Studio supports Templates in both normal projects and WordPress projects.

## 1. Create a Template

1. Open the page containing the element or component you want to reuse.
2. Select the element on the canvas.
3. Open the selected element's toolbar.
4. Choose **Create Template**.
5. Enter a name for the Template.
6. Click **Save**.

Infinitely Studio saves the selected content as a reusable Template and registers it for use in the editor.

**Important:** The Create Template action is unavailable when the selected element is already recognized as a Symbol. Use a regular element or component instead.

## 2. Name and saved content

The Template creation dialog provides a **Name** field.

Choose a descriptive name, such as:

- Hero Section
- Pricing Cards
- Testimonial Section
- Contact Section
- Main Footer

The saved Template includes the information required to reuse its content, including its component structure and associated styling.

## 3. Add a Template to a page

1. Open the **Blocks** panel.
2. Find the category containing your Template.
3. Locate the Template by its name.
4. Drag it onto the canvas.
5. Position it within your page layout.
6. Adjust its content and styling as needed.

Templates make it easier to maintain a collection of reusable page-building sections and components.

## 4. Manage Templates

Open **Symbols & Templates** and switch to the **Templates** view.

The manager provides tools for working with saved Templates.

### Search

Use the search field to find a Template by its name.

### Export an individual Template

Use the Template's export action to download its saved data as JSON.

This is useful for keeping a backup or transferring reusable content.

### Export all Templates

Use **Export All** to export the available Template collection as a JSON file.

### Delete a Template

Use the individual delete action to remove a Template you no longer need.

Review your project before deleting important Templates, particularly if you use them across multiple pages.

### Delete all Templates

Use **Delete All** to remove the Templates managed by the current view. This is a bulk operation, so check the selected view and resources before proceeding.

## 5. Import Templates

The **Symbols & Templates** manager includes an **Upload** area for importing reusable-resource JSON files.

To import Templates:

1. Open **Symbols & Templates**.
2. Select **Upload**.
3. Choose a compatible JSON export.
4. Review the resources presented by the uploader.
5. Complete the import workflow.
6. Check the Blocks panel or Templates manager to verify the imported resources.

Use compatible exports from Infinitely Studio to help preserve the expected resource structure.

## 6. Templates in normal projects

In a normal project, Infinitely Studio saves Templates as reusable project resources and makes them available through the editor's block workflows.

A saved Template includes its identifying information, content structure, styling, and associated media information where applicable.

This allows you to reuse saved content without recreating its original structure from scratch.

## 7. Templates in WordPress projects

Templates are also supported in WordPress projects.

When a Template is saved in a WordPress project, Infinitely Studio stores it as an `inf_blocks` WordPress resource and associates its saved data with the resource metadata.

The saved information includes:

- The Template's name.
- Its unique Template identifier.
- Its component structure and content.
- Its associated media or icon information.
- Its saved Template data.

WordPress Templates are retrieved from the project's available WordPress resources and made available to the editor.

Although the storage mechanisms differ between normal and WordPress projects, both support saving and reusing Templates.

## 8. Templates and Symbols

Templates and Symbols both support reusable content, but they serve different purposes.

**Templates** are primarily useful when you want to save a component or section and insert it into a page as reusable building content.

**Symbols** are designed for named reusable components that are managed as Symbols and can synchronize changes across linked instances.

Choose a Template when you want to save a designed section for later insertion. Choose a Symbol when you want a reusable component with Symbol-specific behavior.

## 9. Troubleshooting

### The Template does not appear in the Blocks panel

Verify that the Template was saved successfully. Then check its name, category, and availability in the Templates manager.

### The Create Template action is unavailable

Make sure the selected element is not already recognized as a Symbol. Select a regular element or component and try again.

### The Template is difficult to find

Use the search field in the Templates manager, and check the category in which the Template is registered.

### An imported Template does not appear

Verify that the JSON file is compatible with Infinitely Studio's reusable-resource format and that the import workflow completed successfully.

### The Template looks different after insertion

Inspect the inserted content and its styling in the context of the destination page. Differences in surrounding layout styles or responsive settings may affect its appearance.

## Related features

- **Blocks** — Browse and add reusable content to your pages.
- **Symbols** — Create reusable components with Symbol-specific behavior.
- **Traits** — Configure element-specific properties.
- **Styling panel** — Adjust the appearance and layout of selected elements.