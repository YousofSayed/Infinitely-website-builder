# Header Toolbar

The **Header Toolbar** is the top toolbar in the Infinitely Studio editor. It combines responsive viewport controls, page selection, canvas operations, preview options, project actions, and shortcuts to other editing areas.

In WordPress mode, the toolbar also provides a **Publish** button when the current page requires publishing.

## 1. Device Views

The toolbar provides three main device buttons.

### Default Size

Select **Default size** to switch to the `desktop` device and clear the active media condition.

Use this when you want to return to the default desktop editing view.

### Tablet

Select **max-width 900px** to switch to the `tablet` device and activate the `max-width` media condition.

Use this view to work on responsive styles for narrower screens.

### Mobile

Select **max-width 360px** to switch to the `mobile` device and activate the `max-width` media condition.

Use this view to inspect and edit the page at a mobile-sized viewport.

### Additional media conditions

When the toolbar detects other responsive conditions in the selected component's styling rules, an additional options button can appear beside the device buttons.

Open it to see the detected conditions and select one to activate it. Selecting a condition updates the media condition and the custom viewport width.

The additional options button appears only when other conditions have been detected.

## 2. Media Selector

The **Media** selector lets you change the editor's active media condition independently of the main device buttons.

The selector supports `min-width` and `max-width` as search keywords.

For example, if you want to work with a `max-width` condition, select the appropriate condition through the Media selector.

Changing the selection updates the editor's media-condition configuration and stores the selected value in local storage.

The Media selector is not the same as selecting Desktop, Tablet, or Mobile. The device buttons select device presets, while the Media selector controls the active media condition.

## 3. Width, Height, and Zoom

The toolbar includes three inputs for adjusting the editing viewport.

### Width

The **Width** input changes the custom device's width.

For example, entering `768` creates or selects a custom device with a width of `768px`.

### Height

The **Height** input changes the custom device's height.

For example, entering `1024` sets the custom device height to `1024px`.

The custom device is created or updated using the width and height values. Its width also determines its `widthMedia` value when a width is provided.

If the width is cleared, the device manager switches back to the desktop device.

### Zoom

The **Zoom** input controls the CSS zoom applied to the editor container.

For example, entering `80` applies a zoom value of `0.8`, equivalent to 80%.

Zoom changes the editor's view; it does not directly change the selected element's CSS dimensions.

## 4. Page Selector

The page selector lets you switch between pages in a normal project or content items in a WordPress project.

### Normal projects

The selector gets the available pages from the current project and lets you choose which page to load.

When you select another page:

1. Infinitely Studio checks whether the editor is loading or saving.
2. If the current page has unsaved changes, a confirmation asks whether you want to switch and lose those changes.
3. If the switch proceeds, the selected page becomes the current page and the editor loads it.

If the editor is loading, the switch is prevented with a notification. If it is saving, the toolbar also displays a notification asking you to wait.

### WordPress projects

In WordPress mode, the selector uses the available WordPress content items, excluding the internal `inf_symbols` and `inf_blocks` types.

The displayed entry uses the content item's slug and can include its template type.

Selecting an item updates the active WordPress post configuration and loads that content into the editor.

## 5. Canvas Controls

The canvas controls provide actions for clearing, navigating, zooming, testing, and reloading the editing canvas.

### Clear Canvas

Clears the current canvas components, deselects the selected component, and refreshes the editor canvas.

**Warning:** This is a destructive action. It clears the canvas content; do not use it merely to refresh the page.

### Undo

Reverses the most recent applicable editing operation.

Infinitely Studio also checks whether another panel is handling Undo before using the editor's own undo manager.

### Redo

Reapplies an operation that was undone.

Like Undo, Redo accounts for the editor's panel-specific undo handling.

### Zoom In

Increases the editor container's zoom by `0.1` per click.

### Zoom Out

Decreases the editor container's zoom by `0.1` per click.

These buttons adjust the canvas view, not the selected element's CSS width or height.

### Run All Motions

Runs the saved motions associated with the current page.

Use this control to test the page's motion effects while editing.

### Kill All Motions

Stops the motions associated with the current page.

Use it when you need to stop motion playback during editing.

### Fast Preview

Runs the editor's `toggle-preview` command.

Use it to switch the editor's fast-preview state.

### Quick View

Toggles the canvas fast-preview state (`core:preview`) so you can see the page without the editor's helper visuals.

To inspect element outlines, use the **Outline Elements** command (Ctrl+O) or pick it from the commands list — it is a separate command from this button.

### Reload Canvas

Reloads the current editor content after triggering the storage loading-start event.

If the editor indicates that a reload is required, the button displays a notification indicator. Select it to reload the canvas.

## 6. Code Manager

Select **Code manager** to open the Code Manager modal.

Use this when you need to access the editor's code-management tools rather than working only through the visual canvas.

## 7. Preview Mode

Select **preview mode** to toggle the editor's preview state.

This is a toolbar-level preview toggle. It is separate from opening the page in the frontend.

## 8. Show in Frontend

Select **show in frontend** to open the current page in a separate browser window.

- **Normal project:** Opens the frontend URL for the current page.
- **WordPress project:** Opens the WordPress preview URL for the current content item, using its current preview state.

Use this to inspect the page outside the editing canvas.

## 9. Save

Select **save** to call the editor's storage operation.

The toolbar listens for the editor's storage start and end events. While saving is in progress, the related saving state is updated.

Saving the editor state and publishing WordPress content are separate operations.

## 10. Share

Select **share** to start the project-sharing workflow.

When the sharing process returns a successful response, Infinitely Studio copies a share URL to the clipboard and displays a notification.

Use the resulting URL when you want to share the project with someone else.

## 11. Export

Select **export** to run the project's export workflow.

Use Export when you need an exported project rather than simply saving the current editor state.

## 12. Deploy

Select **deploy** to open the deploy dialog for the current project.

The dialog publishes the project to GitHub Pages, Netlify, or Cloudflare Pages using the credentials saved in the desktop app. Deploy is a live action: a real publish always asks for explicit confirmation first.

### Deployed links reflect reality

The **Deployed website** card shows the address that was actually deployed for this builder project. There is no saved **Your &lt;host&gt; websites** list that exists independently of your projects. Every entry belongs to one builder project, and typing a subdomain into the form never fabricates a link for a site that was not deployed.

Opening a provider tab shows the newest deployed link for this project only. GitHub resolves that link automatically after every deploy, so GitHub has no saved-website card - the deploy result itself is the link.

### Subdomains belong to the project

The **Netlify subdomain** and **Pages subdomain / project name** field is empty by default: there are no hidden defaults, and the saved subdomain always comes from this project's own data. After a deploy, the provider's real address is saved back into the project (Cloudflare may normalize the project name), and the deploy tab then shows that project's own domain. A subdomain saved for one project never leaks into another project's tab.

### Branches &amp; commits

The GitHub tab lists branches of this project's saved repository - newest branches first - with the total branch and commit counts. Branches are not restored from saved credentials: they start at `main` until the repository is loaded.

## 13. Edit Component

Select **edit component** to navigate to the component-editing area at `/edite/styling`.

Use this when you want to edit the selected component through the relevant editing controls.

The toolbar can display a notification indicator when one of the associated editing-panel notification states is active.

## 14. Add Blocks

Select **add blocks** to navigate to `/add-blocks`.

Use this area to browse available blocks and add content to your project.

After adding a block, you can continue editing it through the canvas and the other editor tools.

## 15. WordPress Publish Button

The **Publish** button appears in WordPress mode.

Its enabled state depends on whether the current editing page requires publishing. It is disabled when publishing is not required or while the relevant saving/loading state prevents the action.

When you select Publish, Infinitely Studio starts the WordPress publishing workflow. The button displays a loading indicator and changes its label to **Process** while the operation is in progress.

The workflow can update:

- The current WordPress content's `inf_meta` metadata.
- The project's `inf_config` option.
- Symbol data used by the current page, when applicable.

When the required publishing steps complete, the page's publish-required state is cleared and its saved state is updated.

**Important:** Publish is not a replacement for Save. Save stores the editor state; Publish sends the pending WordPress changes through the publishing workflow.

## 16. Using the Header Efficiently

A typical editing workflow is:

1. Select the page you want to work on.
2. Choose the appropriate device view.
3. Adjust the Media condition when needed.
4. Set the viewport width, height, and zoom.
5. Edit the page using the canvas and editor panels.
6. Use Undo or Redo when necessary.
7. Run or stop motions to test motion effects.
8. Use Fast Preview or Show in Frontend to inspect the result.
9. Save your work.
10. Use Share or Export when needed.
11. In WordPress mode, use Publish when the current page has changes that need publishing.

## 17. Troubleshooting

### Switching pages is blocked

Wait for the editor to finish loading or saving. If the page has unsaved changes, confirm whether you want to discard them before switching.

### Responsive styles do not look correct

Check the selected device and active Media condition. The device preset and media condition are separate controls, so verify both.

### The viewport size is unexpected

Check the Width and Height inputs. Entering custom dimensions creates or updates the custom device used by the editor.

### Zoom changed but the element did not resize

Zoom changes the editor container's display scale. To change the element's actual dimensions, use its styling controls instead.

### Publish is disabled

Check whether the current WordPress page has changes that require publishing. The Publish button is controlled by the current page's publish-required state.

### Reload Canvas shows a notification

The editor has indicated that a reload is required. Select Reload Canvas to reload the current editor content.

## Related Guides

- [Pages](pages.md)
- [Responsive Design](responsive-design.md)
- [Styling](styling.md)
- [Code Editor](code-editor.md)
- [Project Settings](project-settings.md)
- [Motion Builder](motion-builder.md)