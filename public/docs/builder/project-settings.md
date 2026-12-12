# Project Settings

**Project Settings** lets you configure how Infinitely Studio behaves while you edit, how animations and scripts are handled, and which resources are included when exporting your project.

The available settings are displayed as switches. You can search for a setting by name, change its value, and use the maintenance actions at the bottom of the panel.

## 1. Open Project Settings

1. Open your project in Infinitely Studio.
2. Open **Settings** from the editor's navigation.
3. The Settings modal opens with a search field, a grid of settings, and action buttons at the bottom.

## 2. Find a Setting

Use the **Search** field at the top to find a setting without browsing the entire list.

For example, search for `auto save` to locate the automatic-saving setting, or search for `tailwind` to locate the related option.

Clear the search field to display the complete settings list again.

Setting names are displayed with underscores replaced by spaces. For example, `enable_auto_save` appears as **enable auto save**.

## 3. Change a Setting

Each setting has a switch beside its name.

1. Find the setting you want to change.
2. Click its switch to enable or disable it.
3. Allow the change to finish processing before making another change that depends on it.

Settings are saved through Infinitely Studio's settings workflow. Some changes also trigger additional work, such as updating editor behavior or refreshing generated resources.

**Example:** To enable automatic saving, search for `auto save` and turn on the corresponding switch.

## 4. Understand the Available Settings

Settings are presented as individual switches. The following descriptions explain the purpose of the options represented in the project's settings configuration.

### Saving and editing

| Setting | Purpose |
|---|---|
| `enable_auto_save` | Enables automatic saving in the editor. |
| `navigate_to_style_when_Select` | Controls whether selecting an element navigates to its styling controls. |
| `enable_editor_lazy_loading` | Enables the editor's lazy-loading option. |
| `enable_prettier_for_file_editor` | Enables code formatting in the File Editor.  |

### Styling and resources

| Setting | Purpose |
|---|---|
| `enable_tailwind` | Enables the project's Tailwind-related styling support. |
| `include_canvas_styles_in_build_file` | Controls whether canvas styles are included in the build output. |
| `minify_Css` | Controls CSS minification. |
| `minify_Js` | Controls JavaScript minification. |

### Animations and motion

| Setting | Purpose |
|---|---|
| `stop_all_animation_on_page` | Stops animations across the page when enabled. |
| `disable_gsap_core` | Disables GSAP Core. |
| `disable_gsap_scrollTrigger` | Disables ScrollTrigger support. |
| `disable_gsap_splitText` | Disables SplitText support. |
| `remove_gsap_markers_on_build` | Removes GSAP markers from the generated build output when enabled. |
| `optimize_outlines` | Enables the editor's outline optimization option. |

### Optional integrations

| Setting | Purpose |
|---|---|
| `enable_spline_viewer` | Enables Spline Viewer support. |
| `enable_swiperjs` | Enables Swiper support. |
| `disable_petite_vue` | Disables Petite Vue support. |

### Export options

| Setting | Purpose |
|---|---|
| `include_symbols_in_export` | Controls whether symbols are included in exported projects. |
| `include_blocks_templates_in_export` | Controls whether blocks and templates are included in exported projects. |

### WordPress and script execution

| Setting | Purpose |
|---|---|
| `excute_commands_after_page_load` | Controls whether commands execute after the page loads. |
| `delete_symbols_after_delete_from_page` | Controls whether symbols are deleted when removed from a page. |
| `grap_all_header_scripts_in_single_file` | Controls whether header scripts are gathered into one file. |
| `grap_all_footer_scripts_in_single_file` | Controls whether footer scripts are gathered into one file. |
| `grap_all_css_libs_in_single_file` | Controls whether CSS libraries are gathered into one file. |
| `is_async_graped_header_script` | Controls asynchronous loading for gathered header scripts. |
| `is_async_graped_footer_script` | Controls asynchronous loading for gathered footer scripts. |
| `is_defer_graped_header_script` | Controls deferred loading for gathered header scripts. |
| `is_defer_graped_footer_script` | Controls deferred loading for gathered footer scripts. |

These settings affect different parts of the editing and build workflow. Change them according to the behavior you need, and verify the resulting page after changing settings that affect scripts, styling, or animations.

## 5. Clean Unused Motions

The **Clean unused motions** button removes motion definitions that are no longer referenced by pages.

To use it:

1. Open **Settings**.
2. Click **Clean unused motions** at the bottom.
3. Wait for the operation to finish.
4. Check the confirmation message.

This is useful after removing elements or animations from your pages when you want to clean up motion definitions that are no longer needed.

## 6. Clean Unused Interactions

The **Clean unused interactions** button cleans up interaction definitions that are no longer referenced.

To use it:

1. Open **Settings**.
2. Click **Clean unused interactions**.
3. Wait for the operation to finish.
4. Check the confirmation message.

Use this after removing interactive elements or changing your interaction setup.

## 7. Take a Screenshot

The **Take Screenshot** button captures a screenshot through the editor's screenshot action.

To use it:

1. Arrange the page or editor view you want to capture.
2. Open **Settings**.
3. Click **Take Screenshot**.

The screenshot action is separate from the project settings switches.

## 8. Update WordPress Scripts

In WordPress mode, Settings includes an **Update Wordpress Scripts** button.

Use it when you need to update the WordPress scripts associated with the project configuration.

1. Open the project in WordPress mode.
2. Open **Settings**.
3. Click **Update Wordpress Scripts**.
4. Wait for the operation to finish and check the resulting notification.

This action is specific to WordPress mode and is not displayed in the normal project interface.

## 9. Recommended Workflow

When changing project settings:

1. Search for the setting instead of browsing the full list.
2. Change only the options relevant to your project.
3. Test the affected page after changing settings that influence animations, styles, or script execution.
4. Use the cleanup actions when you need to remove unused motion or interaction definitions.
5. In WordPress mode, use **Update Wordpress Scripts** when an update to the project's WordPress scripts is needed.

## Troubleshooting

**I cannot find a setting.**

Clear the search field and try a shorter search term, such as `animation`, `export`, or `script`.

**A setting changes the editor's behavior.**

Some switches trigger additional processing after they change. Allow that processing to finish, then test the relevant editor feature.

**The cleanup action reports an error.**

Read the notification displayed by Infinitely Studio. The cleanup operation may fail if the project data cannot be processed successfully.

**I cannot see Update Wordpress Scripts.**

That button is available only in WordPress mode.

## Related Features

- **Animation Builder** — Create and manage CSS keyframe animations.
- **Motion Builder** — Configure motion effects.
- **Interactions** — Configure interactive behavior.
- **Styling** — Customize element appearance.
- **Code Editor** — Edit project code and related files.