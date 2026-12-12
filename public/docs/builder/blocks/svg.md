# SVG

The **SVG** block lets you add scalable vector graphics to your page. Use it for icons, illustrations, decorative shapes, logos, and other vector artwork.

SVG graphics can scale to different sizes without the pixelation associated with raster images. Infinitely Studio also processes imported SVG content to help preserve its internal references and appearance.

## 1. Add an SVG block

1. Open the **Blocks** panel.
2. Under **Basic**, find **Svg**.
3. Drag the block onto your page.
4. Select the SVG block.
5. In the **Traits** panel, use **Choose svg** to select an SVG file.

The block starts with a placeholder SVG graphic. Choosing a file replaces that placeholder with the selected SVG content.

## 2. Available traits

### Choose svg

| Property | Details |
|---|---|
| Trait name | `choose-svg` |
| Label | Choose svg |
| Control | Media selector |
| Media type | SVG |
| Purpose | Imports SVG content into the block |

Use **Choose svg** to select an SVG asset.

When a file is selected, Infinitely Studio reads its SVG content and inserts it into the block. In a normal project, the content is read from the selected file. In a WordPress project, the SVG content is obtained from the selected WordPress media asset.

The imported SVG's internal elements are managed by the editor rather than treated as independent page blocks.

## 3. How SVG content is handled

Infinitely Studio processes imported SVG markup before inserting it.

This processing includes:

- Preserving SVG markup and its nested elements.
- Ensuring the SVG namespace declarations are present.
- Renaming IDs inside SVG definitions to reduce collisions between graphics.
- Updating references to renamed IDs, including references used by fills, filters, clipping paths, and linked elements.
- Cleaning editor-specific attributes and temporary inline styling.
- Adding a default aspect-ratio behavior to SVG image elements when one is not specified.

These adjustments help complex SVG graphics retain their appearance when inserted into a page.

## 4. Example: Add an icon or logo

1. Drag an **Svg** block onto the page.
2. Select the block.
3. Open **Choose svg**.
4. Select your SVG icon or logo.
5. Position it where needed.
6. Use the Styling panel to adjust its appearance and layout.

For a logo in a header, place the SVG inside your header layout and style it to match the other header elements.

## 5. Styling and editing

Select the outer SVG block to control its appearance and layout using the **Styling panel**.

The imported SVG's internal markup is managed as nested content. The block does not expose a dedicated trait for editing individual paths, fills, or SVG source code. If you need a different graphic, select another file through **Choose svg**.

## 6. Troubleshooting

### The placeholder graphic is still visible

Select the SVG block and use **Choose svg** to import your desired SVG file.

### The graphic looks different after importing

Complex SVG files may depend on internal IDs, filters, clipping paths, or linked resources. Infinitely Studio attempts to preserve and update common internal references, but unusual SVG features may still render differently. Try a simplified or re-exported SVG file if needed.

### The graphic looks stretched

Check the SVG file's dimensions and aspect-ratio behavior, and review its sizing styles in the Styling panel.

### The SVG is difficult to select

Select the outer **Svg** block in the editor rather than trying to select one of the imported SVG's internal elements.

## Related features

- **Traits** — Learn how to configure a selected block.
- **Simple Blocks** — Learn about the other blocks in the Basic category.
- **Media** — Add other types of media content.
- **Symbols** — Reuse shared content across a project.