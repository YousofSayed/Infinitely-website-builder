# Traits

Traits let you configure a selected element in Infinitely Studio without manually editing its attributes or content. Depending on the element, you can change values, choose options, enable or disable features, select media, edit code, and run element-specific actions.

The available traits depend on the selected element. A Button, Image, Slider, and Looper will not have the same configuration options.

## 1. Open the Traits panel

1. Select an element on the canvas.
2. Open the **Traits** panel in the editor.
3. Expand the relevant section.
4. Change the settings you need.

The panel updates to show the configuration available for the currently selected element.

> **Important:** Not every element has the same traits. Some settings only appear when a particular feature is enabled or when the element meets a specific condition.

## 2. Types of Traits

Infinitely Studio provides different controls according to the setting being edited.

### Text

A text field lets you enter a value such as a name, URL, class name, or other text-based setting.

**How to use it:**

1. Find the text trait you want to change.
2. Enter the desired value.
3. Finish editing the field.

Some text traits update the element immediately, while others apply additional behavior when you finish editing.

### Number

A number trait accepts a numeric value.

Use it when a setting represents a count or another numerical value. The allowed value and its effect depend on the selected element.

### Select

A select trait lets you choose from available options. Some selections may also support suggestions or searchable values.

**How to use it:**

1. Open the select control.
2. Find the desired option.
3. Select it to apply the change.

For example, a trait may let you choose an element type or select an available configuration.

### Textarea and code editor

Some traits open a larger editing area for text or code. These are useful for settings that need more than a short value.

Depending on the trait, the editor may support contextual suggestions, including project-related values.

**How to use it:**

1. Open the relevant editing area.
2. Enter or modify the value.
3. Follow the control's available save or apply behavior.

Only enter code when the trait is intended to accept it. A code-oriented trait can affect how an element behaves, not just how it looks.

### Switch

A switch enables or disables a setting.

- **Enabled:** The associated feature or behavior is active.
- **Disabled:** The associated feature or behavior is inactive.

The exact effect depends on the trait. For example, a switch may enable looping or another element-specific feature.

### Media selector

A media trait lets you choose a media resource for an element.

1. Open the media selector.
2. Choose the appropriate resource.
3. Apply the selection.

Some media traits restrict the accepted file type or extension. Follow the options displayed by the selector.

### Add Properties

An **Add Properties** trait lets you manage a collection of named properties instead of editing one simple value.

Depending on the trait, you can:

1. Choose or enter a property name.
2. Add the property.
3. Edit its value.
4. Add more properties as needed.
5. Remove a property using its delete control.

Some Add Properties traits accept ordinary text values, while others support code values. Use the input format shown by the selected trait.

### Action buttons

Some traits appear as buttons rather than editable fields. These perform an action related to the selected element, such as running or revoking a feature.

Click the button to execute the action. A button's effect depends on the element and the action it represents.

### Custom controls

Certain elements may display specialized controls that do not fit the standard types above. Follow the label and available instructions for that control.

## 3. Conditional Traits

Some traits only appear when they are relevant to the current configuration.

For example, a trait may become visible only when a feature is enabled, a particular element is selected, or another setting has been configured.

If you cannot find a trait mentioned in a feature's documentation:

1. Confirm that you selected the correct element.
2. Check whether the feature requires another setting to be enabled.
3. Review the element's specific documentation for prerequisites.

A missing conditional trait does not necessarily indicate a problem.

## 4. Attributes

The **Attributes** section lets you add, edit, and remove ordinary HTML attributes on the selected element.

This section is separate from the element's predefined traits.

### Add an attribute

1. Expand **Attributes**.
2. Enter the attribute name in **Add Attribute**.
3. Click **Add**.
4. Enter a value for the new attribute.

For example, to add a custom data attribute, enter `data-category` as the name and then provide its value.

### Edit an attribute

Find the existing attribute in the list and edit its value.

### Remove an attribute

Click the delete control beside the attribute.

> **Important:** Attribute names must be valid. Infinitely Studio rejects invalid attribute names or values. Some internal attributes are also excluded from this list because they are managed by the editor.

Use predefined traits whenever possible for settings that an element already exposes. Add a custom attribute when you need an additional HTML attribute that is not available as a trait.

## 5. Type Content

The **Type Content** section provides a content editor for elements that support direct content editing.

It offers two content modes:

- **HTML:** Edit the element's HTML content.
- **Template content:** Edit content using the available template-oriented mode.

To edit content:

1. Select an element that supports content editing.
2. Expand **Type Content**.
3. Choose the appropriate mode.
4. Edit the content.
5. Use the editor's save action to apply the changes.

This is an advanced option. Changing the content directly can replace existing child elements, so use it carefully when the element already contains a complex structure.

## 6. Props (Advanced)

Some selected elements expose a **Props (Advanced)** section.

This section provides additional configuration flags for the selected element. The available options depend on the element.

Change these settings only when you understand their purpose. They can affect how the element is handled by the editor and how its behavior is initialized.

## 7. Recommended Workflow

For reliable results, use this order when configuring an element:

1. **Select the element** you want to configure.
2. **Review its available traits** before changing anything.
3. **Use the predefined traits** for supported settings.
4. **Add custom attributes** only when necessary.
5. **Edit Type Content** only when you need direct content control.
6. **Preview the result** to verify the element behaves as expected.

## 8. Troubleshooting

### A trait is missing

The trait may belong to another element or may only appear when a prerequisite is satisfied. Select the correct element and check its feature-specific documentation.

### A changed value does not have the expected effect

Some traits configure an element's behavior rather than its visual appearance. Check whether the feature requires additional setup or whether the selected value is valid for the element.

### A custom attribute is rejected

Check the attribute name and value for invalid characters. Prefer a predefined trait when the element already provides a setting for the same purpose.

### Direct content editing changes the element structure

Editing content through **Type Content** can replace existing children. If the original structure is important, make a copy or preserve the original content before applying changes.

## Related Features

- **Blocks** — Add elements to the canvas.
- **Styling** — Change appearance, layout, spacing, and other visual properties.
- **Global Traits** — Learn about shared trait behavior across supported elements.
- **Looper** — Configure looping content and its related controls.
- **Slider** — Configure slides and slider behavior.
- **Media** — Choose and configure media elements.