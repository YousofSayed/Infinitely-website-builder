# Media

The **Media** block lets you add and configure media content inside your page. You can choose the media type, select a file, and configure the media through the block's Traits panel.

Unlike a normal media element, this block uses a wrapper so you can select and configure the media without directly interacting with the media player in the editor.

## 1. Add a Media block

1. Open the **Blocks** panel.
2. Find **Media** and drag it onto the page.
3. Select the block.
4. Open the **Traits** panel.
5. Choose a media type and select the file you want to display.

The block initially displays a placeholder asking you to select media.

## 2. Available traits

The Media block defines two active traits.

### Media type

| Property | Details |
|---|---|
| Trait name | `type` |
| Label | Media type |
| Control | Select |
| Purpose | Chooses the media element type |

Choose the media type from the available options in the dropdown.

Changing this trait replaces the block's internal media element with the selected type. The internal element is locked against direct selection, dragging, removal, resizing, and editing in the editor.

**Important:** Choose the media type before selecting your file. Changing the type replaces the internal element, so check the file source afterward.

### Choose file

| Property | Details |
|---|---|
| Trait name | `src` |
| Label | Choose file |
| Control | Media selector |
| Purpose | Selects the media file |

Use **Choose file** to select the file for your media element. The selected source is applied to the block's media configuration.

For the best result, choose a media type that matches the file you intend to use.

## 3. How the block behaves

The Media block has a few important behaviors:

- **The wrapper is the editable element.** Select the outer Media block to access its traits and styling.
- **The internal media element is locked.** You cannot independently drag, resize, or remove it through the editor.
- **Wrapper attributes are synchronized.** The editor synchronizes applicable attributes between the wrapper and its internal media element.
- **The selected source is managed through the wrapper.** Use the Choose file trait instead of trying to select the internal element.

These behaviors help keep media configuration manageable while editing the page.

## 4. Example: Add media to a section

To add a media element to a page section:

1. Drag a **Media** block into the section.
2. Select the block.
3. Set **Media type** to the appropriate option.
4. Click **Choose file** and select your media.
5. Adjust the block's size, spacing, alignment, and other visual styles.
6. Preview the page to verify the media displays as expected.

You can place the block inside a larger layout and style its wrapper to control its position and dimensions.

## 5. Styling the Media block

Select the outer Media block to adjust its appearance.

Common styling tasks include:

- Setting width and height.
- Adding margin and padding.
- Controlling alignment and positioning.
- Applying borders, rounded corners, backgrounds, or other visual styles.
- Placing the block inside a container or section.

The internal media element is managed by the block, so use the wrapper for your layout and styling work.

## 6. Troubleshooting

### The media does not appear

- Confirm that you selected a media type.
- Use **Choose file** to select a valid source.
- Verify that the chosen file is supported by the selected media type.
- Preview the page to check the rendered result.

### Changing the media type changes the existing element

This is expected. The Media type trait replaces the internal media element when its value changes. Recheck the source after switching types.

### I cannot select or edit the internal media element

This is intentional. Select the outer Media block and use its Traits panel instead.

### The media dimensions or placement look wrong

Adjust the wrapper's width, height, spacing, and alignment. Preview the page to confirm the final layout.

## Related features

- **Traits** — Learn how to configure a selected block.
- **Simple Blocks** — Learn about the other available blocks.
- **Slider** — Build a slide-based media or content layout.
- **Spline** — Add an interactive 3D scene.