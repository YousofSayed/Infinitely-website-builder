# Symbols & Templates Manager

The **Symbols & Templates Manager** lets you manage reusable Symbols and Templates in Infinitely Studio. You can search for existing items, export individual items or the entire collection, import items from JSON files, and delete items you no longer need.

The manager has two main purposes:

- **Symbols** — manage reusable components whose linked instances can share updates.
- **Templates** — manage reusable sections and components that you can insert into pages and customize independently.

Both are available in normal projects and WordPress mode, although their storage and deletion behavior differ.

## 1. Open the Manager

1. Open your project in Infinitely Studio.
2. Open the **Symbols & Templates Manager** using the editor command that launches it.
3. Choose the Symbols or Templates view, depending on which items you want to manage.

The manager opens in a dedicated modal. Its contents depend on the selected view and the items available in the current project or WordPress installation.

## 2. Understand the Manager

Each item appears as a row or card containing its preview icon and name. Available actions can include exporting or deleting the item.

The manager also provides a search field and collection-level actions when items are available.

| Control | Purpose |
|---|---|
| Search | Filter the displayed items by name or slug, depending on the active mode. |
| Export individual item | Download the selected Symbol or Template as a JSON file. |
| Export All | Download the collection as a JSON file. |
| Delete individual item | Remove an item from the collection. |
| Delete All | Remove all items in the current collection. |
| Upload | Import items from a JSON file, where provided by the active manager view. |

The controls available can differ between Symbols and Templates and between normal projects and WordPress mode.

## 3. Manage Symbols

Symbols are reusable components that can appear on multiple pages. When an element is a linked Symbol instance, changes to the shared Symbol can be reflected in its linked instances.

Use the Symbols view to find and manage existing Symbols.

### Search for a Symbol

1. Open the Symbols view.
2. Enter the Symbol's name or slug in the search field.
3. Select the matching result from the filtered collection.

For example, searching for `site-header` helps you locate a reusable header without browsing the entire collection.

Clear the search field to display the full collection again.

### Export a Symbol

1. Find the Symbol you want to export.
2. Click its individual export control.
3. Save the generated JSON file.

The exported Symbol includes its content and styles in the export data. In normal projects, the export process also processes embedded file references before downloading the JSON.

Use this when you want to keep a backup or transfer a Symbol to another project.

### Export All Symbols

1. Open the Symbols view.
2. Click **Export All**.
3. Save the generated JSON file.

The export contains the Symbols in the current collection. In normal projects, the export includes their content and styles; in WordPress mode, the collection is exported as JSON from the retrieved Symbol records.

Keep the file somewhere safe if you need a portable copy of your reusable components.

### Delete a Symbol

1. Find the Symbol.
2. Click its delete control.
3. Review the confirmation prompt, where shown.
4. Confirm the deletion.

Deleting a Symbol is different from simply removing one instance from a page. The manager's deletion workflow can unlink instances across pages. The project setting **Delete Symbols After Delete From Page** also affects Symbol deletion behavior elsewhere in the editor.

In WordPress mode, deleting a Symbol also involves its WordPress record and the linked Symbol references.

**Important:** Export a Symbol before deleting it if you may need to restore or reuse it later.

### Delete All Symbols

1. Open the Symbols view.
2. Click **Delete All**.
3. Read the confirmation prompt.
4. Confirm only if you intend to remove the entire collection.

This is a bulk operation. It can unlink Symbol instances across pages, so use it carefully.

## 4. Manage Templates

Templates provide reusable building content that you can insert into pages and customize independently. Unlike linked Symbol instances, inserted Template content is not intended to behave as one shared component whose edits automatically update every other insertion.

Use the Templates view to organize and transfer your reusable building sections and components.

### Search for a Template

1. Open the Templates view.
2. Enter the Template's name or slug in the search field.
3. Browse the filtered results.

For example, search for `pricing-section` to find a saved pricing layout.

Clear the search field to restore the full collection.

### Export a Template

1. Find the Template you want to export.
2. Click its individual export control.
3. Save the generated JSON file.

In normal projects, the exported data includes the Template's content and styles. In WordPress mode, the item is exported from the retrieved Template record.

### Export All Templates

1. Open the Templates view.
2. Click **Export All**.
3. Save the resulting JSON file.

This produces a JSON export of the current Template collection. Use it as a backup or to transfer Templates between compatible projects.

### Delete a Template

1. Find the Template.
2. Click its delete control.
3. Confirm the deletion if prompted.

Deleting a Template removes it from the collection. Content that has already been inserted into a page should be treated separately from the saved Template definition.

In WordPress mode, deletion also removes the associated WordPress Template record.

### Delete All Templates

1. Open the Templates view.
2. Click **Delete All**.
3. Review the confirmation prompt, if displayed.
4. Confirm the operation.

This removes the collection of saved Templates. Export the collection first if you may need it later.

## 5. Import Items with Upload

The manager's **Upload** control can import Symbols or Templates from a JSON file where that control is available.

1. Open the appropriate Symbols or Templates view.
2. Click **Upload**.
3. Choose the JSON file you want to import.
4. Allow the import process to finish.
5. Check the collection for the imported items.

For example, if you previously exported a set of Templates, select its JSON file to bring that data into the manager.

### Before importing

- Use a JSON file exported from a compatible Infinitely Studio collection.
- Keep a backup of your current items before making significant changes.
- Check the collection after importing to verify the expected items are present.
- Do not assume an arbitrary JSON file is a valid Symbol or Template export.

Import behavior can depend on the active manager view and project mode. Follow any validation or error feedback displayed by the editor.

## 6. Normal Projects and WordPress Mode

The manager is available in both modes, but the underlying records and deletion workflows differ.

| Operation | Normal project | WordPress mode |
|---|---|---|
| Load items | Reads the current project's saved collection. | Retrieves the corresponding WordPress records. |
| Search | Filters the loaded collection by the item's slug. | Filters the retrieved collection by the item's name or slug. |
| Export individual item | Exports the item's content and styles with its metadata. | Exports the selected WordPress record as JSON. |
| Export All | Exports the collection, including item content and styles. | Exports the retrieved collection as JSON. |
| Delete | Removes saved project data and processes associated references. | Removes the relevant WordPress records; Symbol deletion also handles linked Symbol references. |

WordPress uses different record types for the two collections:

- **Symbols:** `inf_symbols`
- **Templates:** `inf_blocks`

These record types are implementation identifiers. In the editor, use the Symbols and Templates views to manage the corresponding content.

## 7. Symbols vs. Templates

Choose the appropriate type based on how you want to reuse content.

| Requirement | Use |
|---|---|
| Reuse a component with linked instances that can share updates | Symbol |
| Save a section or component to insert into another page | Template |
| Manage linked reusable components | Symbols view |
| Manage reusable building content | Templates view |
| Export a reusable component collection | Export All in the relevant view |
| Remove a saved item from the collection | Delete the item in the relevant view |

For example, a site-wide header that should remain consistent across linked instances is a good candidate for a Symbol. A hero section that you want to insert into several pages and customize separately is better suited to a Template.

## 8. Troubleshooting

**I cannot find an item.**

Check that you are in the correct view—Symbols or Templates—and clear the search field to show the complete collection.

**The manager appears empty.**

The current collection may not contain any saved items. In WordPress mode, the collection also depends on the records returned for the relevant WordPress content type.

**The exported file does not contain what I expected.**

Make sure you exported from the correct view. Symbols and Templates are separate collections, and their export data is prepared differently in normal projects and WordPress mode.

**I deleted a Symbol and its instances were affected.**

Symbol deletion can unlink instances across pages. Export important Symbols before deleting them, and review the deletion confirmation carefully.

**I cannot find Upload or another action.**

Available controls can vary with the active view, project mode, and whether the collection contains items. Check the controls displayed in the current manager.

## 9. Recommended Workflow

For a safer and more organized workflow:

1. Create reusable content using the appropriate Symbol or Template workflow.
2. Give each item a descriptive name.
3. Use the manager's search field to locate existing items.
4. Export individual items or the entire collection before major cleanup.
5. Import compatible JSON exports when transferring reusable content.
6. Use **Delete All** only when you intentionally want to clear the relevant collection.

This keeps reusable content organized while reducing the risk of losing important Symbols or Templates.