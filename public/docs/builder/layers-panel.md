# Layers Panel

The **Layers** panel displays the structure of the current page as a hierarchy of elements. It lets you select elements, expand and collapse nested content, rename elements, access element actions, and rearrange elements by dragging them within the hierarchy.

The panel is useful when elements overlap on the page, when a nested element is difficult to select visually, or when you need to reorganize a complex layout.

## 1. Open the Layers Panel

1. Open your project in Infinitely Studio.
2. Open the **Layers** panel in the editor.
3. Browse the current page's element hierarchy.
4. Select an element in the list to select the corresponding element in the editor.

The panel reflects the structure of the currently selected page. When you add or remove elements, change pages, or finish loading project content, the layer list updates accordingly.

## 2. Understand the Layer Hierarchy

Each layer represents an element in the page structure. Elements that contain other elements can be expanded to show their children.

For example, a page might have this structure:

```text
Wrapper
├── Header
│   ├── Logo
│   └── Navigation
├── Main
│   ├── Hero Section
│   │   ├── Heading
│   │   └── Button
│   └── Features Section
│       ├── Feature Card
│       └── Feature Card
└── Footer
```

The names in this example are illustrative. Your actual layers use the names of your elements.

The hierarchy helps you understand which elements are nested inside others. This is important because moving an element within its parent is different from moving it to another parent.

The panel displays elements that are marked as layerable. Elements named `Box` are excluded from the displayed child list.

## 3. Select an Element

Click a layer to select its corresponding element.

The selected layer is highlighted in the panel, and the editor selects the corresponding element.

For example, if you click **Hero Section**, you can work with that section in the editor without having to click its exact position on the page.

Selecting a layer also helps when:

- An element is behind another element.
- A small element is difficult to click.
- Several elements overlap.
- You need to select a deeply nested element.

When a selected element is inside a collapsed parent, the panel automatically expands its ancestors so that the selected layer can be located in the hierarchy.

Clicking the currently selected layer toggles its selection state through the editor's layer-selection behavior.

## 4. Expand and Collapse Nested Elements

Elements that contain visible, layerable children have an arrow control beside their names.

- Click the arrow to expand the element and display its children.
- Click it again to collapse the children.

For example:

```text
▶ Hero Section
```

After expanding:

```text
▼ Hero Section
  ├── Heading
  ├── Description
  └── Button
```

Expanding and collapsing layers changes how the hierarchy is displayed; it does not remove or modify the elements themselves.

Use this feature to navigate complex page structures without displaying every nested element at once.

## 5. Rename a Layer

You can change an element's displayed name directly in the Layers panel.

1. Locate the layer you want to rename.
2. Double-click its name.
3. Edit the text in the input field.
4. Press **Enter** or move focus away from the input to finish editing.

For example, rename a generic element to `Primary CTA` to make it easier to identify.

Renaming a layer changes the element's name in the project. It does not automatically change the element's HTML tag, CSS class, or visible text content.

Choose descriptive names, especially for sections and containers that hold many children.

## 6. Open the Layer Actions Menu

Most layers have an options control on the right side of the row. The root wrapper does not display this menu.

1. Locate the element.
2. Select its options control.
3. Choose an available action from the menu.

The menu is built from the selected element's available toolbar actions. The available options therefore depend on the element and the commands provided by the editor.

For example, an element may offer actions for operations such as cloning or deleting it, depending on the toolbar configuration.

The menu excludes the toolbar's move command because moving elements is handled through the Layers panel's drag-and-drop controls.

**Important:** The menu's exact actions are contextual. Do not assume that every element has the same set of options.

## 7. Reorder Elements by Dragging

You can drag a layer to change its position in the page hierarchy.

1. Locate the layer you want to move.
2. Drag its row using the drag handle.
3. Move it over the destination layer.
4. Drop it at the intended position.

The panel provides drop zones for placing an element before or after another layer.

For example, suppose the hierarchy is:

```text
Main
├── Heading
├── Image
└── Button
```

You can move the `Button` above the `Image` to change the order of the children:

```text
Main
├── Heading
├── Button
└── Image
```

The resulting order affects the structure of the page. Its visual appearance may also change depending on the layout and styling of the parent.

### Move before or after a layer

The top and bottom areas of a layer act as drop zones.

- Drop on the upper area to insert the element before the target.
- Drop on the lower area to insert the element after the target.

The destination's position determines where the moved element appears among its siblings.

## 8. Move an Element Inside Another Element

You can also drop an element into another element to make it a child of that element.

For example, move a button into a container:

Before:

```text
Section
├── Container
└── Button
```

After:

```text
Section
└── Container
    └── Button
```

To do this:

1. Drag the layer you want to move.
2. Hover over the intended parent layer's inside drop zone.
3. Drop the element when the destination accepts it.

This is useful when building nested layouts, grouping content inside sections, or reorganizing containers.

### Drop restrictions

Not every element accepts every child.

The destination's drop behavior depends on its `droppable` setting:

- A destination with `droppable` set to `false` rejects children.
- A destination with `droppable` set to `true` accepts drops without the additional tag-name restriction.
- A destination with a string value for `droppable` applies a compatibility check against the permitted element type and tag name.

The panel also prevents invalid moves, such as moving an element into itself or into one of its own descendants. Such a move would create an invalid hierarchy.

If a drop is rejected, check the destination element's settings and try a compatible parent.

## 9. Drag Blocks into the Page Structure

The Layers panel can also receive content dragged from the Blocks panel.

When you drag a block over a layer, you can place the block before or after that layer, or inside it when the destination allows it.

For example, you can:

1. Open the Blocks panel.
2. Drag a button block toward the Layers panel.
3. Drop it inside a compatible container.
4. Select the new element and customize it.

This lets you build and organize content through the hierarchy rather than relying entirely on the page canvas.

The available drop positions and restrictions depend on the destination layer.

## 10. Understand the Hidden Indicator

A layer displays a hidden indicator when its element has the attribute:

```html
hide="true"
```

This indicator helps you identify elements marked with that attribute while browsing the hierarchy.

The indicator itself does not toggle visibility. It reflects the attribute already present on the element.

If an element appears unexpectedly, inspect its attributes and styling to determine how its visibility is controlled.

## 11. Work with Large Page Structures

For pages containing many nested elements, the Layers panel can make navigation and organization easier.

Recommended practices:

- Use meaningful element names.
- Collapse sections you are not currently editing.
- Expand only the branch you need.
- Select deeply nested elements through the hierarchy.
- Move elements carefully and verify their parent after dropping.
- Check the destination's drop restrictions when a move is rejected.

If a layer seems to be missing, check whether it is nested inside a collapsed parent or is not marked as layerable.

## 12. Troubleshooting

**I cannot find an element in the Layers panel.**

Expand its parent elements and inspect the surrounding hierarchy. The panel filters out elements that are not layerable and excludes child elements named `Box`.

**Clicking a layer does not select the expected element.**

Check that you clicked the layer row rather than one of its controls, such as the expand arrow, options menu, or drag handle.

**I cannot move an element into a container.**

The container may reject drops through its `droppable` setting, or the element may not satisfy the destination's compatibility requirements. Try another valid destination.

**The element moved, but the layout looks different.**

Moving an element can change its parent or sibling order. Check the hierarchy and inspect the destination's layout and styling.

**I cannot rename a layer.**

Double-click the layer name to enter editing mode. Press **Enter** or leave the input to finish editing.

**The options menu is missing.**

The root wrapper does not show the normal layer options menu. Other layers display actions according to their available toolbar configuration.

## 13. Related Features

- **Styling** — customize the selected element's appearance.
- **Traits** — configure element-specific settings and attributes.
- **Pages** — switch between pages in the project.
- **Interactions** — configure event-driven behavior for elements.
- **Symbols** — reuse and manage shared elements across a project.