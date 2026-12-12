# Themes

The **Themes** builder lets you create reusable design systems using themes, modes, categories, and variables. You can define different visual styles for a website and switch between them using **Interactions**.

For example, you can create a light and dark mode, define brand colors as variables, and let visitors switch between modes with a button. Infinitely Studio can remember their selection so it remains active when they revisit the page.

## 1. Open Themes

1. Open your project in Infinitely Studio.
2. Open the **Themes** panel.
3. Browse the existing themes or select **Root** to manage shared variables.
4. Select a theme to edit its modes, categories, and variables.

The Themes builder contains two main areas:

- **Root** — defines shared variables and the starting structure for your design system.
- **Themes** — defines named themes, their modes, and the values used by each mode.

Changes remain drafts until you select **Save**.

## 2. Understand the Theme Structure

A theme is organized into four levels:

```text
Themes
├── Root
│   └── Categories
│       └── Variables
└── Theme
    ├── Modes
    │   └── Categories
    │       └── Variables
    └── Root Categories
        └── Variables
```

Each level has a different purpose.

| Level | Purpose | Example |
|---|---|---|
| Root | Defines shared design variables and structure | Shared spacing or typography values |
| Theme | Represents a named design system | `Ocean` |
| Mode | Defines a variation of a theme | `Light`, `Dark` |
| Category | Groups related variables | `Colors`, `Surfaces` |
| Variable | Stores a CSS value | `primary: #2563EB` |

A theme is not restricted to light and dark modes. You can create any mode names that make sense for your design.

For example, an `Ocean` theme could contain `Light`, `Dark`, and `High Contrast` modes.

## 3. Create a Theme

1. Open the Themes panel.
2. Enter a name in the **Theme name** field.
3. Select **Create theme**.
4. Open the new theme to configure its modes, categories, and variables.
5. Select **Save** when your changes are ready.

Example:

```text
Theme name: Ocean
```

Theme names must be unique, ignoring capitalization.

When a new theme is created, Infinitely Studio copies an existing structure as a starting point when possible. This gives you categories and modes to work with instead of requiring you to rebuild the entire structure manually.

Creating a theme does not automatically make it the default theme.

## 4. Configure Root

**Root** defines shared variables and the structure used by themes.

Select **Root** to manage its categories and variables.

For example, create a category called `Colors` and add these variables:

| Variable | Value |
|---|---|
| `primary` | `#2563EB` |
| `text` | `#111827` |
| `surface` | `#FFFFFF` |

Root variables are useful for defining shared values before customizing individual themes.

### How Root changes affect themes

Root is connected to the theme structure:

- Adding a Root category adds the corresponding category to each existing theme's Root categories.
- Deleting a Root category removes that category from the themes.
- Adding a Root variable adds the corresponding variable to existing themes with an initially empty value.
- Deleting a Root variable removes the corresponding variable from the themes' Root categories.

This makes Root useful for maintaining a consistent set of design variables across your themes.

## 5. Add and Manage Modes

A **mode** represents a variation of a theme. Common examples include `Light` and `Dark`, but you can use custom names.

To add a mode:

1. Open the theme you want to edit.
2. Use the mode controls to add a mode.
3. Enter a unique mode name.
4. Configure its categories and variables.
5. Select **Save**.

For example:

```text
Theme: Ocean

Modes:
- Light
- Dark
```

Mode names must be unique within the theme, ignoring capitalization.

When you create a mode, Infinitely Studio can copy categories from an existing mode as a starting point.

### Configure each mode independently

Suppose your `Ocean` theme has a `Light` mode:

| Variable | Light |
|---|---|
| `primary` | `#2563EB` |
| `surface` | `#FFFFFF` |
| `text` | `#111827` |

You can create a `Dark` mode with different values:

| Variable | Dark |
|---|---|
| `primary` | `#60A5FA` |
| `surface` | `#0F172A` |
| `text` | `#F8FAFC` |

The variable names can stay the same while their values change between modes.

This allows components to use the same CSS variables without needing separate styles for every mode.

## 6. Add Categories

Categories group related variables together.

Examples include:

- `Colors`
- `Surfaces`
- `Typography`
- `Spacing`
- `Borders`

To add a category:

1. Open Root or the relevant theme.
2. Open the appropriate mode when working inside a theme.
3. Use the category controls to create a category.
4. Enter its name.
5. Add variables to the category.
6. Save your changes.

For example:

```text
Category: Colors

primary: #2563EB
secondary: #64748B
accent: #F59E0B
```

### Category behavior

- Adding a category to a theme makes that category available across the theme's modes.
- Deleting a theme category removes it from the theme's modes.
- Root categories are shared with the corresponding Root categories in themes.

Use descriptive category names so your design system remains easy to maintain.

## 7. Add and Edit Variables

A variable has a key and a value. The key identifies the variable, while the value defines the CSS value it provides.

For example:

```text
Category: Colors

Key: primary
Value: #2563EB
```

Another category might contain:

```text
Category: Surfaces

Key: page-background
Value: #FFFFFF
```

Variable values can be CSS values appropriate to the property you intend to use, such as colors, lengths, or other valid CSS values.

### Adding a variable

1. Open the category where you want the variable.
2. Use the variable form to enter its key and value.
3. Add the variable.
4. Save the theme when you finish editing.

When adding a variable to a theme category, the supplied value is assigned to the selected mode. The corresponding variable is created with an empty value in the other modes.

An empty value is omitted from the generated theme CSS. If you want a variable to work in every mode, provide a value for each mode where it is needed.

### Editing or deleting a variable

Use the controls associated with the variable to change its key or value, or delete it.

Deleting a variable from a theme category removes it from all modes in that theme. Deleting a Root variable also removes its corresponding entry from the themes' Root categories.

## 8. Understand Generated CSS Variables

Infinitely Studio converts category and variable names into CSS custom properties.

For example:

```text
Category: Colors
Variable key: primary
Value: #2563EB
```

Produces:

```css
--colors-primary: #2563EB;
```

The category and variable names are converted into lowercase, hyphen-separated slugs. Characters that are not allowed by the slug conversion are removed.

These variables can then be used in CSS:

```css
.button {
  background-color: var(--colors-primary);
}
```

For a variable in another category:

```text
Category: Surfaces
Variable key: page-background
Value: #FFFFFF
```

The generated property is:

```css
--surfaces-page-background: #FFFFFF;
```

Use the generated property name when referencing the variable in your CSS.

## 9. How Theme and Mode Switching Works

Defining themes and modes is only part of the workflow. To let visitors change the active theme or mode, use the theme actions available in **Interactions**.

These actions update attributes on the document's root HTML element. The generated CSS uses those attributes to select the correct variable values.

The relevant HTML attributes are:

```html
<html data-theme="ocean" data-mode="dark">
```

- `data-theme` identifies the active theme.
- `data-mode` identifies the active mode.

The attribute values are slugs, not necessarily the exact names displayed in the Themes panel. For example, `Ocean Blue` becomes `ocean-blue`.

### The available theme actions

| Interaction action | Purpose |
|---|---|
| **Init Theme** | Restores a previously saved theme and mode selection |
| **Set User Theme** | Changes the active theme and saves the selection |
| **Set User Mode** | Changes the active mode and saves the selection |
| **Clear User Mode** | Removes the saved mode preference and the `data-mode` attribute |

These actions are intended to be used from Interactions. They do not replace configuring and saving your themes in the Themes builder.

## 10. Initialize a Saved Theme with Init Theme

**Init Theme** restores the visitor's previously saved theme and mode.

The action checks these browser storage keys:

```text
inf_user_theme
inf_user_mode
```

If a saved theme exists, it applies that value to the document's `data-theme` attribute. If a saved mode exists, it applies that value to `data-mode`.

### Example: Restore a visitor's selection

Suppose a visitor previously selected the `Ocean` theme and its `Dark` mode.

The saved values are conceptually:

```text
inf_user_theme = ocean
inf_user_mode = dark
```

When **Init Theme** runs, the document receives the corresponding attributes:

```html
<html data-theme="ocean" data-mode="dark">
```

The generated CSS can then apply the appropriate theme and mode variables.

### Configure initialization through Interactions

1. Select the element that should trigger initialization, or the page-level element appropriate for your interaction setup.
2. Open **Interactions**.
3. Add an interaction that runs when the page is initialized or loaded, using the event options available in your project.
4. Add the **Init Theme** action.
5. Save and test the interaction.

The key requirement is that **Init Theme runs early enough for the saved selection to be applied when the page is displayed**.

**Important:** `Init Theme` restores saved choices; it does not itself save a new choice or set a new default. If there is no saved value for a setting, it leaves that attribute unchanged.

## 11. Switch Themes with Set User Theme

Use **Set User Theme** when a visitor should be able to switch between named themes.

The action has one parameter:

| Parameter | Description |
|---|---|
| `themeSlug` | The theme to activate |

The theme selection provides the available theme names from the project's theme configuration.

When the action runs, it:

1. Sets the document's `data-theme` attribute.
2. Saves the selected slug under `inf_user_theme`.

### Example: Add a theme-switch button

Suppose your project contains these themes:

```text
Ocean
Forest
```

You want a button to switch to `Forest`.

1. Add a button to your page.
2. Select the button.
3. Open **Interactions**.
4. Add a **Click** interaction.
5. Add the **Set User Theme** action.
6. Select or enter the `Forest` theme through the `themeSlug` parameter.
7. Save and test the page.

When the visitor clicks the button, the active theme changes and the choice is stored.

Conceptually, the action applies:

```html
<html data-theme="forest">
```

The actual value is the theme's slug.

**Note:** `Set User Theme` does not automatically change the current mode. If the new theme needs a particular mode, configure a corresponding **Set User Mode** action as well.

## 12. Switch Modes with Set User Mode

Use **Set User Mode** to change the active mode within the theme system.

The action has one parameter:

| Parameter | Description |
|---|---|
| `modeSlug` | The mode to activate |

When the action runs, it:

1. Sets the document's `data-mode` attribute.
2. Saves the selected slug under `inf_user_mode`.

### Example: Add a dark-mode button

Suppose your `Ocean` theme contains a `Light` mode and a `Dark` mode.

To let visitors switch to `Dark`:

1. Add a button labelled **Dark mode**.
2. Select the button.
3. Open **Interactions**.
4. Add a **Click** interaction.
5. Add the **Set User Mode** action.
6. Set `modeSlug` to the slug of the `Dark` mode.
7. Save and test the page.

When clicked, the action applies the mode attribute and persists the choice:

```html
<html data-theme="ocean" data-mode="dark">
```

The theme's generated CSS then supplies the values defined for that mode.

### Example: Return to light mode

Create another button labelled **Light mode** and configure its Click interaction with **Set User Mode**, using the `Light` mode's slug.

This switches the mode without requiring a separate theme.

**Important:** Use a mode that exists in the active theme. Theme and mode names are converted to slugs, so check the generated names if a selector does not match the expected mode.

## 13. Clear a Saved Mode with Clear User Mode

**Clear User Mode** removes the saved mode preference and removes the `data-mode` attribute from the document root.

It does two things:

- Removes `inf_user_mode` from browser storage.
- Removes `data-mode` from the root HTML element.

This action has no parameters.

### Example: Reset the mode preference

1. Add a button labelled **Reset mode**.
2. Select the button and open **Interactions**.
3. Add a **Click** interaction.
4. Add **Clear User Mode**.
5. Save and test the page.

After the action runs, the document no longer has an explicit `data-mode` attribute.

**Important:** Clearing the mode is not the same as selecting the `Light` mode. It removes the explicit mode selection, so CSS selectors that require `data-mode` will no longer match. Use **Set User Mode** when you want to select a specific mode.

## 14. Example: Build a Theme Switcher

Suppose you have an `Ocean` theme with `Light` and `Dark` modes, and a `Forest` theme with its own `Light` and `Dark` modes.

Your page can have three buttons:

- **Ocean**
- **Forest**
- **Toggle to Dark** or **Toggle to Light**, depending on the current mode

Configure the interactions like this:

| Element | Event | Action | Parameter |
|---|---|---|---|
| Ocean button | Click | Set User Theme | `themeSlug: ocean` |
| Forest button | Click | Set User Theme | `themeSlug: forest` |
| Dark mode button | Click | Set User Mode | `modeSlug: dark` |
| Light mode button | Click | Set User Mode | `modeSlug: light` |
| Page initialization trigger | Appropriate page-load event | Init Theme | No parameters |

This is a simple example; you can build a different interface around the same actions.

For example, a single toggle button can use additional interaction logic to choose between light and dark. The four theme actions above provide the operations needed to persist and apply the selection.

## 15. Set the Default Theme and Mode

Themes can also have defaults. These are configured in the Themes builder and are distinct from a visitor's saved preference.

- Setting a theme as the default marks it as the default theme.
- If the selected default theme has no default mode, the builder selects its first mode as the default.
- Setting a mode as the default also makes its theme the default and clears conflicting default selections.

The default theme and mode are used when the project initializes its document and when its theme configuration is generated.

A visitor's saved selection is separate from these defaults. **Init Theme** restores the saved preference when one exists; it does not overwrite the theme configuration's defaults.

## 16. Save Themes

After creating or editing themes, modes, categories, and variables:

1. Return to the Themes builder's main view if necessary.
2. Review the **Unsaved changes** indicator.
3. Select **Save**.
4. Wait for the save operation to complete.

The save operation generates the theme CSS and persists the updated configuration.

In a normal project, the generated stylesheet is stored as `css/infinitely-themes.css` in the project's storage.

In WordPress mode, the stylesheet is uploaded and the theme configuration is updated through the project's WordPress integration.

If saving fails, check the error notification and verify the project's storage or WordPress connection as appropriate.

## 17. Troubleshooting

**The theme does not change when I click a button.**

- Confirm that the button has a Click interaction.
- Confirm that the interaction contains **Set User Theme**.
- Check that `themeSlug` matches the intended theme's slug.
- Save your theme configuration and test again.

**The theme changes, but its colors do not.**

- Confirm that the theme contains the relevant categories and variables.
- Check that the variable has a non-empty value.
- Verify that your CSS references the generated custom property name.
- Check that the active theme slug matches the generated CSS selector.

**The dark-mode button does not change the appearance.**

- Confirm that the active theme contains the selected mode.
- Check the `modeSlug` value.
- Make sure the relevant mode has non-empty variable values.
- Verify that the CSS is generated and saved.

**The visitor's selection does not persist.**

- Make sure the relevant selection action runs. **Set User Theme** saves the theme preference, and **Set User Mode** saves the mode preference.
- Ensure **Init Theme** runs when the page loads.
- Remember that these preferences use browser storage, so they are not automatically shared across different browsers or devices.

**Clearing the mode produces unexpected styling.**

**Clear User Mode** removes the `data-mode` attribute rather than selecting a named default mode. Use **Set User Mode** if you want to activate a specific mode.

## 18. Related Features

- **Interactions** — connect buttons and other events to theme-switching actions.
- **Styling** — apply CSS properties and use the generated theme variables.
- **Animation Builder** — configure CSS animations for theme-switching controls.
- **Project Settings** — manage other project-level configuration.

