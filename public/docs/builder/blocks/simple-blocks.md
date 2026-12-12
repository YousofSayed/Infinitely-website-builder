# Simple Blocks

This reference covers the standard blocks in Infinitely Studio that can be used without configuring complex data or interaction logic.

For specialized blocks with more advanced traits and behavior, see their individual documentation files.

## Contents

- [Text](#text)
- [Heading](#heading)
- [Link](#link)
- [Button](#button)
- [Image](#image)
- [Media](#media)
- [SVG](#svg)
- [Input](#input)
- [Table](#table)
- [Section](#section)
- [Container](#container)
- [Block](#block)

## Text

**Purpose:** Add editable text content to a page.

### How to use

1. Find **Text** in the Blocks panel.
2. Drag it onto the canvas.
3. Select the element and edit its text.
4. Use the available styling controls to adjust its appearance.

### Example

Use a text element for a paragraph:

```html
<p>Build your website with Infinitely Studio.</p>
```

This is an illustrative HTML example, not a required block configuration.

### Traits

Text is intended for direct text editing. Use the styling controls to change its visual appearance. The available controls depend on the selected element.

## Heading

**Purpose:** Add a heading to establish the hierarchy of a page.

### How to use

1. Drag **Heading** onto the canvas.
2. Edit the default heading text.
3. Select the heading level using the **Heading level** trait.
4. Style its typography, spacing, and alignment.

### Heading level trait

The `level` trait lets you select the heading tag. Changing the selection updates the element's HTML tag.

Available values come from the heading tags supported by Infinitely Studio.

### Example

```html
<h1>Build Something Great</h1>
<h2>Explore Our Features</h2>
<h3>Designed for Your Workflow</h3>
```

Use a logical heading hierarchy rather than choosing a level only for its default visual size.

## Link

**Purpose:** Add a clickable link.

### How to use

1. Drag **Link** onto the canvas.
2. Edit the default text, `Insert your link here`.
3. Configure the link destination using the available element controls.
4. Adjust its appearance.

### Example

```html
<a href="/about">About Us</a>
```

### Traits

Configure the link destination and other supported link attributes through the selected element's controls. The example illustrates the resulting HTML; it does not automatically configure a destination in the editor.

## Button

**Purpose:** Add an interactive button.

### How to use

1. Drag **Button** onto the canvas.
2. Change the default `Click me` label.
3. Configure its intended destination or action.
4. Customize its appearance.

### Example

```html
<button type="button">Get Started</button>
```

### Traits

Use the available element controls to configure supported attributes and behavior. A button's appearance and label do not automatically create a form submission, navigation destination, or custom action.

## Image

**Purpose:** Display an image.

### How to use

1. Drag **Image** onto the canvas.
2. Select the image using the **Select image** control.
3. Adjust its dimensions and positioning.
4. Configure additional supported image attributes.

### Select image trait

The image component exposes a media-selection trait associated with the `src` attribute. Use it to choose the image source.

### Example

```html
<img src="/images/example.jpg" alt="Example image">
```

Replace the example source with an actual image available to your project.

## Media

**Purpose:** Insert a media component.

### How to use

1. Drag **Media** onto the canvas.
2. Select the inserted element.
3. Configure the available media properties.
4. Adjust its size and position.

### Example

A media element can be used in a page section to present visual media. Its exact configuration depends on the selected component and the available controls.

## SVG

**Purpose:** Add scalable vector graphics.

### How to use

1. Drag **SVG** onto the canvas.
2. Configure the SVG content or supported properties.
3. Adjust its dimensions and placement.
4. Check its appearance at different viewport sizes.

### Example

```html
<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
  <circle cx="12" cy="12" r="10" fill="currentColor" />
</svg>
```

This is an illustrative SVG example. Use valid SVG content when configuring a graphic.

## Input

**Purpose:** Add an HTML input element.

### How to use

1. Drag **Input** onto the canvas.
2. Select the element.
3. Choose its input type.
4. Configure its name, placeholder, and other supported attributes.

### Input type trait

The Input component uses a selection trait for the input type. The chosen value determines the input's HTML `type` attribute.

For example, a text input can use:

```html
<input type="text" name="username" placeholder="Enter your username">
```

A different input type can be selected when the desired field requires it.

**Important:** An input element does not automatically provide a complete form submission workflow. Configure the surrounding form and its behavior separately.

## Table

**Purpose:** Present structured information in rows and columns.

### How to use

1. Drag **Table** onto the canvas.
2. Add content to the empty cells.
3. Adjust the rows and columns to fit your information.
4. Style the table and check its readability on mobile screens.

### Initial structure

The built-in Table block starts with a table containing:

- A header section with three empty cells.
- A body section with two rows of three empty cells each.
- A footer section with three empty cells.

### Example

```html
<table>
  <thead>
    <tr>
      <th>Feature</th>
      <th>Details</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Editing</td>
      <td>Visual editing</td>
    </tr>
  </tbody>
</table>
```

This example illustrates a possible table layout; the built-in block starts with its own predefined empty structure.

## Section

**Purpose:** Create a section that groups related content.

### How to use

1. Drag **Section** onto the canvas.
2. Add headings, text, images, buttons, or other suitable elements inside it.
3. Adjust its dimensions and spacing.
4. Style its background and other available properties.

### Tag trait

Section provides a tag-selection trait through the editor's tag controls. Use the available selection to change the element's tag when appropriate.

### Example

```html
<section>
  <h2>Our Services</h2>
  <p>Explore what we offer.</p>
</section>
```

## Container

**Purpose:** Group related elements inside a container.

### How to use

1. Drag **Container** onto the canvas.
2. Add the elements you want to group.
3. Adjust its dimensions and spacing.
4. Customize its styling.

### Tag trait

Container exposes the tag-selection trait. The available tag choices are supplied by Infinitely Studio.

### Example

```html
<section class="inf-container">
  <h2>Featured Content</h2>
  <p>Keep related elements together.</p>
</section>
```

The example shows the general structure; the block's default styling and attributes are controlled by the editor.

## Block

**Purpose:** Create a general-purpose wrapper for other elements.

### How to use

1. Drag **Block** onto the canvas.
2. Place other elements inside it.
3. Configure its size, spacing, and appearance.
4. Use it to organize nested page content.

### Tag trait

Block provides a tag-selection trait that lets you change its HTML tag using the available choices.

### Default structure

The built-in Block component starts with a `div` element and the classes `inf-block p-10 drop`. It is configured to support nesting and resizing.

### Example

```html
<div class="inf-block">
  <h2>Feature Title</h2>
  <p>Feature description.</p>
</div>
```

## Choosing a block

| If you need to… | Use |
|---|---|
| Add paragraph content | Text |
| Create a page or section heading | Heading |
| Link to another destination | Link |
| Add an interactive button | Button |
| Display a picture | Image |
| Insert media content | Media |
| Display vector artwork | SVG |
| Collect a value through an input | Input |
| Present tabular information | Table |
| Group a major page area | Section |
| Group related elements | Container |
| Build a general-purpose nested layout | Block |

## Related documentation

- [Blocks Panel](blocks.md)
- [Building Pages](../getting-started.md)
- [Styling](../styling.md)
- [Responsive Design](../responsive-design.md)
- [WordPress Blocks](../wordpress-content.md)
- [Looper](./looper.md)
- [Slider](./slider.md)

