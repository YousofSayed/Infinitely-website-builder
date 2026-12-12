# Code Editor

Infinitely Studio provides code-editing tools for working directly with page markup, styles, scripts, project-wide code, individual files, and reusable symbols.

The available editing options depend on what you want to change.

## 1. Code Editing Options

| Tool | Purpose |
|---|---|
| **Code Manager** | Edit the current page's HTML, CSS, and JavaScript, along with global CSS and JavaScript. |
| **File Editor** | Open and edit an individual project file. |
| **Symbol Code Editor** | Edit the HTML and CSS of a selected symbol. |

Use the Code Manager for page-level changes, the File Editor for a particular file, and the Symbol Code Editor when you need to modify a reusable symbol's source.

## 2. Open the Code Manager

1. Open your project in Infinitely Studio.
2. Open the editor's **Code Manager** using the code icon in the editor header.
3. Choose the code tab you want to edit.
4. Make your changes.
5. Click **Save** to save your changes.

The Code Manager provides five tabs:

| Tab | Purpose |
|---|---|
| **HTML** | Edit the current page's markup. |
| **local.css** | Edit styles associated with the current page. |
| **local.js** | Edit JavaScript associated with the current page. |
| **global.css** | Edit styles shared across the project. |
| **global.js** | Edit JavaScript shared across the project. |

The current page's code is loaded when the Code Manager opens. HTML and CSS are formatted for easier reading.

## 3. Edit HTML

The **HTML** tab lets you edit the current page's markup directly.

Use it when you need to adjust element structure, attributes, content, or markup that is difficult to change through visual editing.

For example, you might change a heading:

```html
<section class="hero">
  <h1>Build your next website</h1>
  <p>Create and customize your website with ease.</p>
</section>
```

You could update the heading text:

```html
<section class="hero">
  <h1>Create something amazing</h1>
  <p>Create and customize your website with ease.</p>
</section>
```

> ### ⚠ Important considerations 

- Keep the HTML structure valid.
- Avoid accidentally removing elements or attributes required by your design or interactive features.
- Saving HTML can update page metadata when the relevant metadata is included in the markup.
- If you edit the markup of a reusable symbol or other specially managed element, take care not to remove attributes required by that feature.

## 4. Edit Page CSS

The **local.css** tab is for CSS associated with the current page.

Use it to write custom styles, adjust layouts, or create effects that are more convenient to define directly in CSS.

For example:

```css
.hero {
  padding: 64px 24px;
  text-align: center;
}

.hero h1 {
  font-size: 48px;
  line-height: 1.15;
}

.hero p {
  max-width: 640px;
  margin: 16px auto 0;
}
```

This example styles a hero section, its heading, and its paragraph.

### When to use local CSS

Use page-level CSS when the styling should belong to one page rather than apply throughout the project.

If you want a style to be shared across pages, consider using **global.css** instead.

## 5. Edit Page JavaScript

The **local.js** tab lets you edit JavaScript associated with the current page.

Use it for custom page behavior, event handling, and functionality that requires JavaScript.

For example, the following code displays a message when a button is clicked:

```javascript
document.querySelector(".notice-button")?.addEventListener("click", () => {
  alert("Your button was clicked!");
});
```

Add a button with the matching class to your page:

```html
<button class="notice-button">Click me</button>
```

The selector in the script must match the element you want to target.

### Recommendations

- Use selectors that uniquely identify the intended elements.
- Check that the target element exists before accessing it.
- Avoid declaring duplicate event handlers when the same script can run more than once.
- Test custom scripts after saving to ensure they behave as expected.

## 6. Edit Global CSS and JavaScript

The Code Manager also provides **global.css** and **global.js**.

### Global CSS

Use global CSS for styles intended to be shared across the project.

For example:

```css
.site-button {
  padding: 12px 20px;
  border-radius: 8px;
  font-weight: 600;
}
```

Elements using the `site-button` class can share the same styling wherever the global stylesheet is applied.

### Global JavaScript

Use global JavaScript for functionality intended to be shared across pages.

For example:

```javascript
document.documentElement.classList.add("site-ready");
```

This adds a class to the document's root element, which can be used by your styles or other scripts.

**Important:** Global code can affect more than the page you are currently editing. Test global changes carefully before relying on them throughout your project.

## 7. Save Code Changes

After editing code in the Code Manager, click **Save**.

Infinitely Studio tracks changes to individual tabs and saves the relevant content through the appropriate workflow for the current project mode.

### Normal project mode

The Code Manager saves changed page files and global files. When HTML or CSS changes, Infinitely Studio also runs the related processing needed to maintain project data and reusable symbol styles.

### WordPress mode

The Code Manager saves the current page's code through the WordPress saving workflow and handles the associated global code files.

The saved page content includes HTML, CSS, JavaScript, and relevant page metadata.

### Saving recommendations

1. Make your changes in the appropriate tab.
2. Review the edited code for syntax errors.
3. Click **Save**.
4. Wait for the save operation to finish.
5. Preview the page and test the affected behavior.

A successful save does not guarantee that the code itself is free of errors. Always test custom code.

## 8. Use the File Editor

The **File Editor** lets you open an individual file and edit its contents.

Use this when you need to modify a specific project file rather than the current page's code through the Code Manager.

### Workflow

1. Open the relevant file through the available file-management workflow.
2. Open it in the **File Editor**.
3. Edit the file's content.
4. Click **Save**.
5. Wait for the save confirmation.

The editor identifies JavaScript and CSS files and uses the corresponding editing mode. Other file types can also be opened, but they may not receive language-specific editing assistance.

After saving, Infinitely Studio requests an editor reload when required by the file-editing workflow.

**Be careful:** Editing an individual file changes that file itself. Make sure you have selected the correct file before saving.

## 9. Use the Symbol Code Editor

The **Symbol Code Editor** lets you edit the HTML and CSS of a selected symbol.

To open it:

1. Select a symbol on the canvas.
2. Open the symbol's **Code Editor** action from its available toolbar options.
3. Edit the **HTML** or **CSS** tab.
4. Click **Save**.

This editor is intended for symbols. If the selected element is not recognized as a symbol, the editor closes rather than treating the element as a symbol.

### HTML requirements

A symbol's HTML must satisfy these requirements before it can be saved:

- It must contain exactly one top-level element.
- That element must include the symbol's required identifying attribute.

For example, a symbol cannot be saved with two separate top-level elements:

```html
<header>Site header</header>
<footer>Site footer</footer>
```

Instead, use a single parent element:

```html
<div>
  <header>Site header</header>
  <footer>Site footer</footer>
</div>
```

The actual symbol must also retain its required identifying attribute. Do not remove that attribute when editing the symbol's HTML.

### Save behavior

When a symbol is saved, Infinitely Studio updates its markup and styles and refreshes the symbol in the editor. In WordPress mode, the symbol update is also sent through the WordPress symbol-saving workflow.

Changes to a symbol can affect its linked instances. Review the result wherever the symbol is reused.

## 10. Troubleshooting

### My changes are not visible

- Confirm that you clicked **Save**.
- Wait for the save confirmation.
- Preview the page again.
- Check whether another stylesheet or script overrides your changes.

### My JavaScript does not work

- Check the browser console for errors.
- Confirm that your selectors match the page elements.
- Verify that the script runs when its target elements are available.
- Check for conflicting scripts or duplicate event handlers.

### My CSS does not apply

- Confirm that the selector matches the intended element.
- Check for conflicting rules or more specific selectors.
- Verify whether the style belongs in the page's CSS or global CSS.

### The Symbol Code Editor will not save

- Make sure the selected element is a symbol.
- Ensure the HTML has exactly one top-level element.
- Retain the required symbol-identifying attribute.
- Check the editor's save notification for errors.

### I edited the wrong file

Reopen the intended file and verify its name and path before making further changes. If you have already saved the wrong file, restore its previous content if you have a backup.

## Related Features

- **Pages** — Manage pages and their settings.
- **Styling** — Configure element styles visually.
- **Symbols** — Create and reuse shared elements.
- **Interactions** — Configure element behavior.
- **Commands** — Work with directives and dynamic behavior.
- **Files** — Manage project files and assets.