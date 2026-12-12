# Symbols

**Symbols** let you turn an existing element or component into reusable content that can be added to a project from the **Blocks** panel. They are useful for shared components such as headers, footers, navigation bars, call-to-action sections, and other page elements you want to reuse.

Infinitely Studio supports Symbols in both normal projects and WordPress projects.

## 1. Create a Symbol

1. Open the page containing the element you want to reuse.
2. Select the element on the canvas.
3. Open the element's toolbar.
4. Choose **Create Symbol (Global Component)**.
5. Enter a name for the Symbol.
6. Choose a category, or leave the default category.
7. Save the Symbol.

After saving, Infinitely Studio registers the Symbol as a reusable block so you can find it in the Blocks panel.

**Important:** You cannot create a new Symbol directly from an element that is already a Symbol. Select a regular element or component instead.

## 2. Name and category

When creating a Symbol, you can provide its name and category.

| Setting | Purpose |
|---|---|
| Name | Identifies the Symbol in the editor and Blocks panel. |
| Category | Determines the category under which the Symbol is organized. |
| Default category | `symbols`, when no category is specified. |

Use descriptive names such as `Main Header`, `Site Footer`, or `Pricing Card` so Symbols are easy to find and reuse.

## 3. Add a Symbol to a page

1. Open the **Blocks** panel.
2. Find the category containing your Symbol.
3. Locate the Symbol by its name.
4. Drag it onto the canvas.
5. Position it within your page layout.

You can reuse the same Symbol across pages in the project instead of rebuilding the same structure each time.

## 4. Global updates

Symbols are designed for reusable, globally managed content.

When a Symbol is updated through the Symbol's editing workflow, Infinitely Studio uses its Symbol identity to manage the shared component and its instances.

This is particularly useful for components that appear on multiple pages. For example, maintaining a shared header as a Symbol helps keep its structure consistent throughout the project.

**Tip:** Use Symbols for content that should remain consistent across its instances. If two sections need to evolve independently, keep them as separate elements or create separate Symbols.

## 5. Editing a Symbol

1. Select the Symbol on the canvas.
2. Use the available Symbol-specific toolbar controls.
3. Make the changes required for the shared component.
4. Save the project and verify the affected instances.

When a Symbol is selected, Infinitely Studio provides a code-editor toolbar action for Symbol-related editing. Use it when you need to work with the Symbol's underlying component representation rather than only its visual styling.

Avoid replacing a shared component with unrelated content unless you intend to change how that Symbol is used throughout the project.

## 6. Symbols in normal projects

In a normal project, Infinitely Studio saves the Symbol's content and styling as project resources and registers it in the project's reusable blocks.

The Symbol's saved information includes its name, category, identifier, content, and associated styling. This allows it to be offered as a block and reused in the project.

When creating a Symbol, Infinitely Studio also assigns it an internal identity and prepares its content for reuse.

## 7. Symbols in WordPress projects

Symbols are also supported in WordPress projects.

When you create a Symbol in a WordPress project, Infinitely Studio saves it as a WordPress Symbol resource and stores its component data and associated styling in its metadata. The Symbol is then made available through the editor's Symbols and blocks workflows.

WordPress Symbol data includes:

- A unique Symbol identifier.
- The Symbol's name and category.
- Its saved component structure.
- Its associated styling.
- Its media/icon information.

Infinitely Studio also refreshes the Symbol data used by the editor after saving, allowing the updated resource to be reflected in the editor's available Symbols.

The normal-project and WordPress storage mechanisms differ, but both support creating and reusing Symbols within the corresponding project.

## 8. Symbols and styling

A Symbol includes its component structure and associated styling. When using one:

- Use the **Styling panel** to adjust visual properties exposed by the selected element.
- Keep shared design decisions consistent when the same Symbol is reused.
- Verify spacing, sizing, and responsive behavior after making structural changes.
- Consider whether a change belongs in the shared Symbol or only in a particular page layout.

For reusable elements such as headers and footers, test the result on every relevant page and device size.

## 9. Troubleshooting

### The Symbol does not appear in the Blocks panel

Check that the Symbol was saved successfully. Then verify its name and category and refresh the available block resources if necessary.

### I cannot create a Symbol from the selected element

Infinitely Studio does not allow creating a Symbol directly from another Symbol. Select a regular element or component and create a Symbol from that selection.

### The Symbol appears under an unexpected category

Check the category chosen when creating it. If no category was provided, the default category is `symbols`.

### A change affects shared content unexpectedly

Remember that Symbols are intended for reuse. If the content needs to vary independently, use separate elements or create distinct Symbols for those variations.

### The Symbol does not reflect the expected saved content

Save the project and verify that the correct Symbol is selected. In WordPress projects, also verify that the Symbol resource has been saved successfully and that the editor has refreshed its available Symbol data.

## Related features

- **Blocks** — Browse and add reusable blocks to a page.
- **Templates** — Reuse saved page content through Templates.
- **Traits** — Configure element-specific properties.
- **Styling panel** — Adjust the appearance and layout of selected elements.