This file is a merged representation of the entire codebase, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of the entire repository's contents.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
blocks/
  blocks-ref.md
  blocks.md
  filter-button.md
  filter-input.md
  load-more-button.md
  looper.md
  media.md
  next-and-previous-button.md
  simple-blocks.md
  slider.md
  spline.md
  splitter.md
  svg.md
  symbols.md
  templates.md
ai-builder.md
animation-builder.md
code-editor.md
commands.md
dropbox-integration.md
file-manager.md
fonts-installer.md
getting-started.md
global-traits.md
header-toolbar.md
interactions.md
layers-panel.md
library-installer.md
motion-builder.md
overview.md
pages.md
project-settings.md
responsive-design.md
rest-api-models.md
styling.md
symbols-templates-manager.md
themes.md
traits.md
wordpress-conditions.md
wordpress-content.md
wordpress-query-builder.md
wordpress-settings.md
wordpress-tokens.md
wordpress-traits.md
workspace.md
````

# Files

## File: blocks/blocks-ref.md
````markdown
# Infinitely Studio Blocks Reference

This guide explains the built-in blocks available in Infinitely Studio, what each block does, and how to use them when building a website.

Blocks are the building elements of a page. Add a block to the canvas, arrange it within your layout, and customize its content, appearance, and behavior to match your design.

## Table of Contents

- [Basic Blocks](#basic-blocks)
  - [Text](#text)
  - [Heading](#heading)
  - [Link](#link)
  - [Button](#button)
  - [Image](#image)
  - [Media](#media)
  - [SVG](#svg)
  - [Input](#input)
  - [Table](#table)
- [Layout Blocks](#layout-blocks)
  - [Section](#section)
  - [Container](#container)
  - [Block](#block)
- [Fancy Blocks](#fancy-blocks)
  - [Splitter](#splitter)
  - [Spline Viewer](#spline-viewer)
  - [Slider](#slider)
  - [Slide](#slide)
- [Logic Blocks](#logic-blocks)
  - [Looper](#looper)
  - [Load More Button](#load-more-button)
  - [Next & Previous Button](#next--previous-button)
  - [Filter Button](#filter-button)
  - [Filter Input](#filter-input)
- [WordPress Blocks](#wordpress-blocks)
- [Reusable Blocks](#reusable-blocks)
- [Working with Blocks](#working-with-blocks)

---

## Basic Blocks

Basic blocks provide the essential elements used to build page content, including text, headings, links, images, buttons, media, and structured information.

### Text

**Purpose:** Add text content to a page.

Use the Text block for paragraphs, descriptions, supporting copy, introductory text, and other written content.

**How to use it:**

1. Find **Text** in the Blocks panel.
2. Drag it onto the page canvas.
3. Replace or edit the text content.
4. Adjust its appearance using the available editing and styling controls.

**Common uses:**
- Paragraphs and descriptions.
- Product and service information.
- About sections.
- Supporting content beneath headings.

**Tip:** Use separate text elements when different parts of your content need different styles or positioning.

### Heading

**Purpose:** Add a heading to establish the structure and hierarchy of a page.

The Heading block starts with a heading element containing the text `Heading`.

**How to use it:**

1. Add the **Heading** block to the canvas.
2. Replace the default text with your heading.
3. Choose the appropriate heading level when the relevant controls are available.
4. Customize its typography, spacing, color, and alignment.

**Common uses:**
- Page titles.
- Section headings.
- Feature titles.
- Product and service headings.

**Tip:** Organize headings logically so visitors can scan the page and understand its content.

### Link

**Purpose:** Add a clickable text link.

The Link block starts with the placeholder text `Insert your link here`.

**How to use it:**

1. Drag the **Link** block onto the canvas.
2. Replace the placeholder with your link text.
3. Set its destination using the available link controls.
4. Customize its appearance.

**Common uses:**
- Navigation links.
- Links to other pages.
- Links to external websites.
- Links to specific sections or resources.

**Tip:** Use descriptive link text that tells visitors where the link leads.

### Button

**Purpose:** Add a button-style interactive element.

The Button block starts with the text `Click me`.

**How to use it:**

1. Add the **Button** block to the canvas.
2. Change its label.
3. Configure its destination or action using the available controls.
4. Style its background, text, spacing, borders, and other available properties.

**Common uses:**
- Call-to-action buttons.
- Contact and inquiry actions.
- Links to important pages.
- Product and service actions.

**Tip:** Give each button a clear purpose and use concise labels such as *Get Started*, *Contact Us*, or *Learn More*.

### Image

**Purpose:** Add an image to a page.

Use the Image block to display photographs, illustrations, product images, banners, and other visual content.

**How to use it:**

1. Drag the **Image** block onto the canvas.
2. Choose or configure the image using the available image controls.
3. Adjust its dimensions and placement.
4. Customize its appearance and responsive behavior.

**Common uses:**
- Hero images.
- Product photography.
- Team member portraits.
- Portfolio projects.
- Supporting illustrations.

**Tip:** Choose appropriately sized images and provide meaningful alternative text when the relevant image settings are available.

### Media

**Purpose:** Add media content to a page.

The Media block is intended for media elements and is associated with Infinitely Studio's media component.

**How to use it:**

1. Add the **Media** block to the canvas.
2. Configure the media source and available settings.
3. Adjust its dimensions and placement.
4. Check its appearance at different screen sizes.

**Common uses:**
- Media sections.
- Embedded visual content.
- Video-oriented layouts.

**Tip:** The available media options depend on the selected component and its supported settings.

### SVG

**Purpose:** Add scalable vector graphic content.

Use the SVG block when you need vector artwork, icons, diagrams, or other graphics that should remain sharp when resized.

**How to use it:**

1. Drag the **SVG** block onto the canvas.
2. Configure the graphic using the available controls.
3. Adjust its dimensions and placement.
4. Style or position it as needed.

**Common uses:**
- Decorative graphics.
- Icons and illustrations.
- Brand artwork.
- Interface graphics.

**Tip:** Use vector graphics when sharp edges and flexible scaling are important.

### Input

**Purpose:** Add an input element to a page.

The Input block provides an input component that can be configured through the available editing controls.

**How to use it:**

1. Add the **Input** block to the canvas.
2. Configure its input type and available attributes.
3. Adjust its appearance and dimensions.
4. Place it within the appropriate page layout.

**Common uses:**
- Search fields.
- Form fields.
- Data-entry interfaces.
- Input-based controls.

**Important:** Adding an input element does not, by itself, configure a complete form submission workflow. Set up the necessary form behavior separately.

### Table

**Purpose:** Display information in rows and columns.

The Table block starts with a table structure containing a header, body, and footer, with three cells in each initial row.

**How to use it:**

1. Drag the **Table** block onto the canvas.
2. Replace the empty cells with your information.
3. Add, remove, or adjust rows and columns as required by the available editing controls.
4. Style the table and check its readability on smaller screens.

**Common uses:**
- Pricing comparisons.
- Feature comparisons.
- Schedules.
- Specifications.
- Tabular business information.

**Tip:** Keep tables easy to scan, and consider how wide tables will behave on mobile screens.

---

## Layout Blocks

Layout blocks help organize content and create the overall structure of a page. They can contain other elements and provide a foundation for arranging sections and nested content.

### Section

**Purpose:** Create a page section that groups related content.

The Section block uses a section element and is designed to hold other page elements.

**How to use it:**

1. Add a **Section** block to the canvas.
2. Drag other blocks inside it.
3. Configure its spacing, dimensions, background, and other available styling properties.
4. Arrange the section's contents to create the desired layout.

**Common uses:**
- Hero sections.
- Features sections.
- About sections.
- Testimonials.
- Pricing areas.
- Footer content.

**Tip:** Use separate sections to divide a page into clear, meaningful areas.

### Container

**Purpose:** Group and organize elements within a layout.

The Container block provides a section-based container with default spacing and supports nested content.

**How to use it:**

1. Add the **Container** block.
2. Place the elements you want to group inside it.
3. Configure its dimensions, spacing, and visual properties.
4. Use nested containers when your layout requires additional grouping.

**Common uses:**
- Grouping a heading, paragraph, and button.
- Organizing content within a section.
- Creating nested layout structures.
- Keeping related elements together.

**Tip:** Use containers to manage groups of elements without treating every element as an independent layout section.

### Block

**Purpose:** Create a general-purpose content block that can contain other elements.

The Block component starts as a `div` element with the default class `inf-block p-10 drop`. It is draggable, accepts nested content, and supports resizing.

**How to use it:**

1. Add the **Block** element to the canvas.
2. Place other elements inside it.
3. Customize its dimensions, spacing, and styling.
4. Change its HTML tag using the available tag-selection control when needed.

**Common uses:**
- Grouping related elements.
- Building custom layouts.
- Creating wrappers for nested content.
- Organizing complex page sections.

**Tip:** Choose between Section, Container, and Block according to the structure you want to create. Their defaults differ, so inspect the available properties when deciding which to use.

---

## Fancy Blocks

Fancy blocks provide more specialized visual or interactive elements for designs that require advanced presentation or movement.

### Splitter

**Purpose:** Add a splitter element to a page.

The Splitter block provides a dedicated component for splitter-style layouts or visual separation.

**How to use it:**

1. Add the **Splitter** block to the canvas.
2. Inspect the component's available editing controls.
3. Configure its appearance and dimensions.
4. Position it within the surrounding layout.

**Common uses:**
- Visual separation.
- Specialized layout arrangements.
- Designs that require a splitter element.

**Tip:** The precise behavior and configuration depend on the available Splitter component settings.

### Spline Viewer

**Purpose:** Add a Spline Viewer element.

The Spline Viewer block is intended for displaying Spline-based visual content within a page.

**How to use it:**

1. Drag **Spline Viewer** onto the canvas.
2. Configure the viewer using its available settings.
3. Provide the required scene or content information if requested by the component.
4. Adjust its size and placement.
5. Check the result in the editor and on the published page.

**Common uses:**
- Interactive 3D presentations.
- Product showcases.
- Immersive hero areas.
- Three-dimensional visual experiences.

**Important:** The block itself does not guarantee that a scene is configured. The viewer needs an appropriate source and any required external resources to display the intended content.

### Slider

**Purpose:** Add a slider component to a page.

The Slider block provides the main slider element for creating content arranged into slides.

**How to use it:**

1. Add the **Slider** block to the canvas.
2. Place Slide elements inside it where appropriate.
3. Configure the available slider settings.
4. Customize the slide content and layout.
5. Test the resulting interaction at different viewport sizes.

**Common uses:**
- Image carousels.
- Product showcases.
- Featured content.
- Testimonials.
- Promotional slides.

**Tip:** Keep the content of each slide focused and verify that visitors can navigate the slider as expected.

### Slide

**Purpose:** Add an individual slide element.

The Slide block is intended to be used as part of a slider-based layout.

**How to use it:**

1. Add a **Slider** block to your page.
2. Insert a **Slide** element within the slider.
3. Add the content for that slide.
4. Repeat for additional slides.
5. Check the result using the slider's available controls.

**Common uses:**
- Individual carousel items.
- Product slides.
- Image slides.
- Featured-content panels.

**Important:** A Slide is a content item, not a replacement for the main Slider component. Use the two together when creating a slider layout.

---

## Logic Blocks

Logic blocks provide elements intended for data-driven content and interactive content navigation or filtering. Their behavior depends on the relevant configuration and the data available to the page.

### Looper

**Purpose:** Add the main Looper component for repeated or data-driven content.

The Looper block belongs to the Logic category and is designed for use with Infinitely Studio's looping functionality.

**How to use it:**

1. Add the **Looper** block to the canvas.
2. Configure the available looping and data settings.
3. Place and arrange the content intended to be repeated.
4. Configure any related controls required by your layout.
5. Test the result using the actual data source and page configuration.

**Common uses:**
- Repeated content layouts.
- Lists of data-driven items.
- Repeating content cards.
- Dynamic collections.

**Important:** The block alone does not guarantee that content will appear. Its result depends on the configured data and the supported looping behavior.

### Load More Button

**Purpose:** Add a button associated with loading more content in a Looper-based layout.

This block is intended to work with the relevant looping and content-loading functionality.

**How to use it:**

1. Add a **Looper** and configure the content it displays.
2. Insert the **Load More Button** where visitors should request additional content.
3. Configure the relevant settings, if available.
4. Test the interaction with the configured data source.

**Common uses:**
- Loading additional items in a list.
- Extending a collection beyond its initial content.
- Showing more results without placing all content in the initial view.

**Important:** A working load-more interaction depends on the surrounding Looper configuration and supported data behavior.

### Next & Previous Button

**Purpose:** Add navigation controls associated with Looper content.

The block provides a combined Next and Previous control element.

**How to use it:**

1. Configure the relevant Looper content.
2. Add **Next & Previous Button** to the appropriate location.
3. Check its available settings and relationship to the Looper.
4. Test both navigation directions.

**Common uses:**
- Navigating between sets of content.
- Moving through paginated or sequential results.
- Providing previous and next controls for data-driven layouts.

**Important:** The controls require the appropriate surrounding content configuration to perform their intended navigation.

### Filter Button

**Purpose:** Add a button associated with filtering Looper content.

The Filter Button block starts with the label `Filter`.

**How to use it:**

1. Configure the relevant Looper and its data.
2. Add a **Filter Button** to the page.
3. Set up the appropriate filter behavior using the available controls.
4. Test the button against the configured content.

**Common uses:**
- Applying a content filter.
- Filtering items by a selected condition.
- Providing filter actions within a data-driven interface.

**Important:** The block's presence alone does not define the filter conditions. Configure the associated behavior as required.

### Filter Input

**Purpose:** Add an input element associated with filtering Looper content.

The Filter Input block is intended for input-driven filtering workflows.

**How to use it:**

1. Configure the relevant Looper and its data.
2. Add the **Filter Input** to the page.
3. Configure its available settings and filtering behavior.
4. Test the input using realistic search or filter values.

**Common uses:**
- Filtering a collection by entered text.
- Providing an input-based content filter.
- Helping visitors narrow down displayed results.

**Important:** A functioning filter depends on the supported filtering behavior and the surrounding content configuration.

---

## WordPress Blocks

When Infinitely Studio is connected to WordPress, the editor can provide WordPress-related blocks and reusable content from the connected site.

The available blocks depend on the WordPress content and configuration accessible to the project. They should not be treated as a fixed list that is identical for every connected site.

### Working with WordPress Blocks

1. Connect and configure WordPress for the project.
2. Open the Blocks panel.
3. Find the relevant WordPress block.
4. Drag it onto the canvas where supported.
5. Configure and style it using the available editor controls.
6. Reload the WordPress blocks when the panel indicates that refreshed content is needed.

Infinitely Studio provides a reload action for WordPress blocks. Reloading requests updated block data; it does not automatically configure every block or resolve unrelated connection and configuration problems.

For connection and configuration instructions, see [WordPress Integration](wordpress-integration.md).

---

## Reusable Blocks

Infinitely Studio also supports reusable content workflows. Depending on the current project and editor mode, reusable content may be managed separately from the built-in blocks described above.

Reusable content is useful when you want to retain a designed element for use again rather than rebuilding it from scratch.

**Typical uses:**
- Reusing a designed content group.
- Maintaining consistent page elements.
- Saving frequently used layouts for later use.

The exact available actions depend on the reusable-content interface and the current project configuration. For detailed instructions, see the relevant reusable-content documentation.

---

## Working with Blocks

### Adding a block

1. Open the Blocks panel.
2. Expand the category containing the block you need.
3. Drag the block onto the desired position on the canvas.
4. Configure its content and appearance.

### Finding a block

Use the search field in the Blocks panel to find blocks by their available names, labels, identifiers, or categories.

If you cannot find a block, check the relevant category and whether it depends on WordPress integration or a particular project configuration.

### Nesting blocks

Many layout elements can contain other elements. For example, you can place a heading, text, and button inside a Section or Container.

Use the canvas to arrange nested elements and verify that the selected parent accepts the type of content you are adding.

### Styling blocks

After adding a block, select it on the canvas and use the available editing controls to customize its appearance.

Depending on the selected element, these controls may allow you to adjust dimensions, spacing, typography, colors, borders, positioning, and responsive properties.

Not every block exposes the same options.

### Choosing the right block

| Goal | Recommended block |
|---|---|
| Add paragraph text | Text |
| Create a page or section title | Heading |
| Add a clickable text link | Link |
| Create a call-to-action | Button |
| Display an image | Image |
| Add media content | Media |
| Display vector artwork | SVG |
| Add an input element | Input |
| Present information in rows and columns | Table |
| Group a major page area | Section |
| Group related content | Container |
| Create a general-purpose wrapper | Block |
| Add a specialized splitter element | Splitter |
| Display Spline content | Spline Viewer |
| Build a slide-based presentation | Slider and Slide |
| Repeat data-driven content | Looper |
| Request more content | Load More Button |
| Navigate between content | Next & Previous Button |
| Apply a filter using a button | Filter Button |
| Filter using an input | Filter Input |

---

## Related Documentation

- [Blocks Panel](Blocks.md)
- [Editor Overview](editor-overview.md)
- [Building Pages](building-pages.md)
- [Styling](styling.md)
- [Responsive Design](responsive-design.md)
- [WordPress Integration](wordpress-integration.md)
````

## File: blocks/blocks.md
````markdown
# Blocks

The **Blocks** panel in Infinitely Studio provides ready-to-use website elements and layouts that you can add to your page. Instead of building every section from scratch, you can choose a block and place it directly into your design.

## 1. Understanding the Blocks Panel

The Blocks panel organizes available blocks into categories, making it easier to find the type of content you need.

Depending on your project and available integrations, blocks may include different elements, components, and prebuilt layouts.

To get started:

1. Open a project in the editor.
2. Navigate to the **Blocks** panel.
3. Browse the available categories.
4. Find a block that fits your page.
5. Add it to your design.

## 2. Browsing Block Categories

Blocks are grouped into expandable categories.

Select a category to view its available blocks. Expand or collapse categories as needed to navigate the collection more easily.

Each block is presented visually so you can identify the content or layout it represents before adding it to your page.

## 3. Searching for Blocks

Use the search field at the top of the Blocks panel to find a specific block without browsing every category.

Search matches can include a block's:

- Name
- Label
- Identifier
- Category

For example, if you're looking for a navigation section, try searching for `navigation`. For a page footer, search for `footer`.

To return to the full collection, clear your search.

## 4. Adding Blocks to a Page

Blocks are designed to help you build pages visually.

To add a block:

1. Find the block you want in the Blocks panel.
2. Drag it onto the page canvas.
3. Place it where you want the content to appear.
4. Select the inserted elements to customize their content, appearance, and layout.

The available editing options depend on the elements included in the block.

After adding a block, you can continue building your page by combining it with other blocks and customizing the resulting design.

## 5. Customizing Added Blocks

A block is a starting point for your design, not necessarily the finished result.

After placing one on your page, you can customize its elements to match your website.

Depending on the selected element, you can work with:

- Text and content
- Images and other visual assets
- Colors and backgrounds
- Spacing and dimensions
- Layout and alignment
- Responsive appearance
- Other available element settings

For more information, see [Building Pages](building-pages.md) and [Styling](styling.md).

## 6. WordPress Blocks

When working with a WordPress-connected project, the Blocks panel can include blocks provided by your WordPress integration.

These blocks may be associated with your connected website's available content and reusable elements.

### Searching WordPress Blocks

Use the Blocks panel search field to locate available blocks by their names, labels, identifiers, or categories.

### Reloading WordPress Blocks

The Blocks panel provides a reload action for WordPress-related blocks.

Use it when you need to refresh the available blocks from the connected WordPress project.

If reloading fails, verify that your WordPress connection is working and try again.

The available blocks depend on the connected website and its configuration.

## 7. Tips for Working with Blocks

- **Start with the closest match.** Choose a block that resembles the layout you want, then customize it.
- **Search before browsing.** Searching is often faster when you know what you're looking for.
- **Build in sections.** Add blocks progressively to create a complete page layout.
- **Customize after inserting.** Adjust the content and appearance to fit your website.
- **Check the final layout.** Review the page at different screen sizes after assembling your sections.

## Next Steps

- [Editor Overview](editor-overview.md) — understand the editor and its panels.
- [Building Pages](building-pages.md) — create and organize page layouts.
- [Styling](styling.md) — customize the appearance of your elements.
- [Responsive Design](responsive-design.md) — adapt your pages to different screen sizes.
- [WordPress Integration](wordpress-integration.md) — learn about working with connected WordPress websites.
````

## File: blocks/filter-button.md
````markdown
# Filter Button

The **Filter Button** lets visitors filter content displayed by a **Looper**. When clicked, it updates a named filter value used by the loop.

Use it for category buttons, product filters, status filters, or other options where visitors choose a value by clicking.

## How to Add a Filter Button

1. Add a **Looper** and configure its data source.
2. Add the **Filter Button** from the Logic category.
3. Select the button and configure its **Filter Name** and **Filter Value** traits.
4. Add more buttons using the same filter name but different values when visitors need multiple choices.

The filter traits appear when loop editing is active.

## Traits

### Filter Name

Identifies the filter that the button updates.

- Enter a name that identifies the filter.
- Use the same name on buttons that control the same filter.
- The name must match the property or filter name expected by your loop configuration.

Example:

`category`

### Filter Value

Specifies the value applied when the visitor clicks the button.

- Enter the value you want to apply.
- Use different values on buttons that control the same filter.
- The value is associated with the selected Filter Name.

Example:

`electronics`

The button updates its click binding using the configured filter name and value.

## Example: Product Category Buttons

Suppose your Looper displays products and you want visitors to filter by category.

Create these buttons:

| Button text | Filter Name | Filter Value |
|---|---|---|
| All | `category` | `_` |
| Electronics | `category` | `electronics` |
| Clothing | `category` | `clothing` |
| Books | `category` | `books` |

Use the same Filter Name for every category button so they control the same filter.

**Important:** The `_` value is handled specially by the Filter Button and is converted to `null` in the generated click expression when a filter name is configured. Use it when you want to represent an empty or cleared filter value. Ensure your loop logic treats that value as intended.

The values must correspond to the data and filtering logic used by your Looper. Configuring the button alone does not guarantee that your data will be filtered correctly if the loop does not use the filter.

## Styling

The Filter Button extends the standard Button, so you can style it like a normal button.

You can customize:

- Text and typography
- Background and text colors
- Padding and dimensions
- Borders and rounded corners
- Hover and active states

For a category selector, use consistent styling across all buttons and visually distinguish the currently selected category if your design supports that state.

## Troubleshooting

### The filter traits are not visible

The Filter Name and Filter Value traits are shown only when loop editing is active. Select or activate the relevant Looper context.

### Clicking the button does not filter the content

Check that:

- The Filter Name matches the name expected by your loop.
- The Filter Value matches a value in your data.
- Your Looper's filtering logic actually uses that filter.
- The loop is configured correctly and its data is available.

### Multiple buttons affect the wrong filter

Make sure buttons intended to control the same filter use exactly the same Filter Name.

### The empty or default option behaves unexpectedly

Check how your loop handles the special `_` value and the resulting `null` value. The Filter Button sets the filter value; the loop's filtering logic determines what that value means.

## Related Features

- **Looper** — displays and manages repeated data.
- **Filter Input** — lets visitors enter filter values through an input.
- **Load More Button** — controls a loop counter for loading more displayed items.
- **Next & Previous Button** — lets visitors move through looped items or pages.
````

## File: blocks/filter-input.md
````markdown
# Filter Input

The **Filter Input** lets visitors filter content displayed by a **Looper** by entering a value into an input field.

Use it for search fields, product-name filters, keyword filters, or other text-based filtering controls.

## How to Add a Filter Input

1. Add a **Looper** and configure its data source.
2. Add **Filter Input** from the Logic category.
3. Select the input and configure its **Filter Name**.
4. Configure your loop to use that filter name when filtering its data.

The filter-specific trait appears when loop editing is active.

## Traits

### Select Type

Controls the input's HTML type. The Filter Input inherits the standard Input block's input-type selection.

Choose a type appropriate for the value visitors will enter, such as `text` for a keyword or name.

### Filter Name

Identifies the filter variable that the input controls.

- Enter a name that your Looper's filtering logic expects.
- Use the same name in the loop's filter configuration.
- Changing the name updates the input's `v-model` binding.
- Clearing the name removes the `v-model` attribute.

Example:

`searchTerm`

When configured, the input binds its value to the specified filter name. Your loop must use that value for filtering to occur.

## Example: Product Search

Suppose your Looper displays products and you want visitors to search by product name.

1. Add a Filter Input above the product list.
2. Set **Filter Name** to `searchTerm`.
3. Configure the Looper's filtering logic to use `searchTerm` when matching product names.
4. Test the input with several search terms.

Example configuration:

| Setting | Value |
|---|---|
| Input type | `text` |
| Filter Name | `searchTerm` |
| Filtered property | Product name |

The filtered property is an example of your data configuration, not an additional Filter Input trait.

## Example: Multiple Filters

You can use multiple Filter Inputs for different filter criteria.

| Input purpose | Filter Name |
|---|---|
| Search by product name | `searchTerm` |
| Filter by brand | `brand` |
| Filter by location | `location` |

Each name must match the corresponding filter variable used by the Looper. Configure the loop to combine these criteria as needed.

## Styling

Filter Input extends the standard Input block. You can customize its appearance using the normal input styling controls:

- Width and height
- Padding and spacing
- Text size and color
- Background and border
- Border radius
- Placeholder text, where supported by the standard input attributes

For a search field, consider adding a descriptive placeholder and enough width for visitors to enter their query.

## Troubleshooting

### Filter Name is not visible

The Filter Name trait is displayed only when loop editing is active. Activate or select the relevant Looper context.

### Typing does not filter the content

Check that:

- The Filter Name is configured.
- The Looper uses the same filter name.
- The loop's filtering logic reads the input value.
- The data property being filtered exists and contains comparable values.

The Filter Input provides the value binding; it does not independently define which data property should be searched.

### The input is not connected to the expected filter

Check the spelling and capitalization of the Filter Name. If you change or clear the name, verify the corresponding filter configuration in the Looper.

### The input displays the wrong kind of keyboard or accepts the wrong value

Review **Select Type** and choose an appropriate input type.

## Related Features

- **Looper** — displays and manages repeated data.
- **Filter Button** — applies a filter value when visitors click a button.
- **Load More Button** — controls a loop counter for loading more displayed items.
- **Next & Previous Button** — lets visitors move through looped items or pages.
````

## File: blocks/load-more-button.md
````markdown
# Load More Button

The **Load More Button** is a logic block designed to work with a **Looper**. It lets visitors reveal additional items from a loop progressively instead of displaying the entire collection at once.

Use it when building post listings, product collections, galleries, or other repeated content where visitors should be able to load more items.

## 1. Requirements

Before configuring the button:

1. Add a **Looper** to the page.
2. Configure the Looper's data source and loop name.
3. Add a child element inside the Looper to represent each repeated item.
4. Configure the child's loop settings, including its loop value and count settings.
5. Add a **Load More Button** inside the Looper or its surrounding content.

The button depends on the Looper's configuration. Its settings are available when Infinitely Studio recognizes an active loop.

## 2. Traits

The Load More Button defines two traits.

### Event Target

- **Trait name:** `event-target`
- **Type:** Select
- **Default value:** `click`
- **Purpose:** Selects the event that triggers the load-more action.
- **Visibility:** Available when a loop is active.

The selected event determines when the button updates the loop counter. The available choices come from Infinitely Studio's supported event names.

For a conventional Load More Button, keep the default `click` event.

### Count Name

- **Trait name:** `count-name`
- **Type:** Text
- **Purpose:** Identifies the counter used by the button to reveal additional loop items.
- **Visibility:** Available when a loop is active.

The count name must match the `Loop Count Name` configured on the relevant child element inside the Looper.

The button uses that counter to control how many items are displayed. It also configures a disabled condition based on the length of the loop's array value.

**Important:** Use the same counter name in the Looper's child configuration and the button. A mismatch prevents the button from finding the corresponding loop item configuration.

## 3. How It Works

When configured correctly, the button:

1. Responds to its selected event.
2. Updates the associated loop counter.
3. Allows the Looper's repeated content to display additional items as the counter changes.
4. Applies a disabled condition when the counter reaches the length of the loop's array value.

The button does not independently fetch another page of data. Its behavior is tied to the Looper's existing data and counter configuration.

## 4. Example: Load More Posts

Suppose a Looper displays posts from a data source and each repeated item represents one post.

### Setup

1. Add a Looper and configure its data source.
2. Set the Looper's loop name.
3. Add a child element for the post content.
4. Configure the child element's loop value and loop count settings.
5. Add a Load More Button.
6. Set the button's **Event Target** to `click`.
7. Set the button's **Count Name** to the same name used by the child's **Loop Count Name**.
8. Style the button and position it below the repeated content.

Example button text:

```html
Load More Posts
```

The text is editable content; it does not change the button's underlying behavior.

## 5. Styling and Content

The Load More Button extends the standard button element, so you can customize its content and appearance like a normal button.

For example, you can change:

- The button label.
- Typography and text alignment.
- Background and text colors.
- Padding, borders, and corner radius.
- Width, spacing, and positioning.
- Hover and other visual states supported by the editor.

Keep the button's loop-related traits configured while changing its visual styling.

## 6. Troubleshooting

### The Load More Button does nothing

Check that a Looper is configured and the button is being used in an active loop context. Then verify that the selected event and counter configuration are correct.

### The button cannot find the counter

Ensure the button's **Count Name** exactly matches the child's **Loop Count Name**. Check spelling and capitalization.

### Additional items do not appear

Verify that the child element is configured to repeat from the intended loop value and that its loop count settings use the same counter as the button.

### The button becomes disabled unexpectedly

The button uses the length of the configured array value to determine when the counter reaches its limit. Check that the loop value evaluates to the expected array and that the counter is configured correctly.

### The traits are not visible

The block's two traits are conditional on an active loop. Select or configure the button in the context of a Looper.

## 7. Related Documentation

- [`looper`](looper.md) — Configure the data source, loop name, and repeated items.
- [`next-and-previous-button`](next-and-previous-button.md) — Navigate through loop items.
- [`filter-button`](filter-button.md) — Filter loop content using a button.
- [`filter-input`](filter-input.md) — Filter loop content using an input.
````

## File: blocks/looper.md
````markdown
# Looper

The **Looper** block lets you fetch data from a URL and use that data to generate repeated elements. It can be used for API-driven content such as product cards, articles, user lists, and other collections.

A Looper contains the elements that belong to the repeated layout. Configure the data source on the Looper, then configure the child elements to display the returned data.

## When to use Looper

Use Looper when you need to:

- Fetch data from a URL.
- Display a collection of items using a repeated layout.
- Bind element content or attributes to values from the current item.
- Add filtering controls for looped content.
- Add load-more or previous/next controls where appropriate.

## 1. Add and configure a Looper

1. Open the **Blocks** panel.
2. Add a **Looper** block to the page.
3. Select the Looper.
4. Configure its URL and optional request headers.
5. Give the loop a name.
6. Use **Run** to activate the loop in the editor.
7. Add and configure the elements that should repeat inside it.

The Looper starts as a section with a `Load more...` text placeholder. You can replace that content with your intended layout.

## 2. Looper traits

The Looper defines the following traits.

### Loop URL

- **Trait name:** `loop-url`
- **Label:** Loop Url
- **Type:** Text

Enter the URL from which the Looper should fetch data.

The URL is used for a GET request. The response is expected to be JSON.

Example:

```text
https://example.com/api/products
```

The example URL is illustrative; use an endpoint that actually exists and returns the data your page needs.

### Loop Headers

- **Trait name:** `loop-headers`
- **Label:** Loop Headers
- **Type:** Add Props
- **Default value:** `{}`

Use this trait to configure request headers when the endpoint requires them.

Example:

```json
{
  "Authorization": "Bearer YOUR_TOKEN",
  "Accept": "application/json"
}
```

Replace the example token with a valid credential when authentication is required. Do not publish private credentials in a public page.

Leave the headers empty if the endpoint does not require custom headers.

### Loop Name

- **Trait name:** `loop-name`
- **Label:** Loop Name
- **Type:** Text

Set the name used to reference the fetched data inside the loop.

Example:

```text
products
```

The name is used when configuring child elements to iterate over the collection. Choose a clear name and use it consistently.

When the name changes, Infinitely Studio also updates the associated request configuration stored with the project.

### Run

- **Trait name:** `run-loop`
- **Label:** Run
- **Type:** Button

Use **Run** to activate the selected Looper in the editor.

The action requires a selected Looper and an online connection. It activates the loop through the editor's loop-mounting process.

### Revoke

- **Trait name:** `revoke-loop`
- **Label:** Revoke
- **Type:** Button

Use **Revoke** to remove the active loop behavior from the selected Looper through the editor's loop-unmounting process.

This is different from deleting the Looper block itself.

## 3. Understand the returned data

The endpoint must return valid JSON in a shape that matches how the child elements are configured.

For example, an endpoint might return:

```json
[
  {
    "id": 1,
    "name": "Product One",
    "price": 29.99
  },
  {
    "id": 2,
    "name": "Product Two",
    "price": 49.99
  }
]
```

This is an illustrative response, not a built-in data source.

If the response is an array, child elements can iterate over that array. If the endpoint returns an object containing an array, configure the loop to use the relevant property of that object.

For example, if the response is:

```json
{
  "products": [
    {
      "id": 1,
      "name": "Product One"
    },
    {
      "id": 2,
      "name": "Product Two"
    }
  ]
}
```

the repeated elements must use the `products` collection rather than the whole response object.

## 4. Configure elements inside the Looper

The elements inside a Looper can be configured to repeat over a data collection.

Select the element you want to repeat and configure its loop-related traits. These traits are available in the loop context.

### Enable Loop

- **Trait name:** `enable-loop`
- **Label:** Enable Loop
- **Type:** Switch

Enables or disables repetition on the selected element.

When enabled, the element receives a loop expression based on the configured item, optional index, and collection.

Disabling it prompts for confirmation before removing the loop expression.

### Loop Item

- **Trait name:** `loop-item`
- **Label:** Loop Item
- **Type:** Text

Defines the variable representing the current item in the collection.

Example:

```text
product
```

Inside the repeated element, this variable represents one item at a time.

### Loop Index

- **Trait name:** `loop-index`
- **Label:** Loop Index
- **Type:** Text

Defines an optional variable for the current item's index.

Example:

```text
index
```

Use it when the layout needs to refer to the position of an item in the collection.

### Loop Value

- **Trait name:** `loop-value`
- **Label:** Loop Value
- **Type:** Textarea

Defines the collection to iterate over. The trait supports JavaScript-style expressions.

If the Looper is named `products` and the response is an array, the collection can be:

```javascript
products
```

If the response contains a nested collection, use the appropriate expression, such as:

```javascript
data.products
```

Use an expression that matches the actual response shape and the variable available in the current loop context.

### Example configuration

For a collection named `products`, a repeated card can use:

| Trait | Example value |
|---|---|
| Enable Loop | Enabled |
| Loop Item | `product` |
| Loop Index | `index` |
| Loop Value | `products` |

The resulting loop iterates over the collection, making the current item available to the repeated element.

## 5. Loop count and pagination

The loop-related traits also include settings for controlling how many items are displayed and coordinating navigation.

### Loop Count Name

- **Trait name:** `loop-count-name`
- **Label:** Loop Count Name
- **Type:** Text

Defines the name used for the loop's count or pagination state.

Example:

```text
page
```

The count name is also used by the previous/next controls to coordinate their state with the repeated content.

### Loop Count Value

- **Trait name:** `loop-count-value`
- **Label:** Loop Count Value
- **Type:** Number

Defines the count increment used by the loop controls.

Enter a number appropriate for the intended navigation behavior. The editor uses this value when updating the loop's count state and related controls.

### Loop Filter Prop

- **Trait name:** `loop-filter-prop`
- **Label:** Loop Filter Prop
- **Type:** Textarea

Defines the expression used for the loop's filter property.

Use an expression that matches the data and filtering behavior you want. This field supports JavaScript-style expressions.

### Loop Filter Name

- **Trait name:** `loop-filter-name`
- **Label:** Loop Filter Name
- **Type:** Text

Defines the name of the filter state associated with the loop.

The editor uses this name when updating the loop's filter state.

### Loop Attributes

- **Trait name:** `loop-attributes`
- **Label:** Loop Attributes
- **Type:** Add Props

Provides a way to configure additional attributes for loop-related bindings. Its input supports code for JavaScript-style expressions.

Use this when the repeated element needs additional data bindings beyond the standard loop settings.

## 6. Related loop controls

Infinitely Studio includes additional blocks designed to work with a Looper. Their loop-specific traits are available when the editor recognizes the loop context.

### Filter Button

The Filter Button extends the regular Button block and provides two loop-related traits:

| Trait | Purpose |
|---|---|
| `filter-name` | Identifies the filter state to update. |
| `filter-value` | Specifies the value applied by the filter action. |

Both traits are shown in the loop context.

Configure the filter name and value to match the filter state used by the Looper. Changing these values updates the button's click behavior.

### Filter Input

The Filter Input extends the Input block and adds:

| Trait | Purpose |
|---|---|
| `input-filter-name` | Names the filter value controlled by the input. |

When configured, the input receives a `v-model` binding for that name. Clearing the trait removes that binding.

The input type can also be configured using the inherited input-type trait.

### Load More Button

The Load More Button extends the regular Button block and provides:

| Trait | Purpose |
|---|---|
| `event-target` | Selects the event used to update the loop count. |
| `count-name` | Identifies the count state to update. |

These traits appear in the loop context. The selected event determines which event binding the editor updates. The count name must correspond to a compatible loop count configuration.

### Next & Previous Button

The Next & Previous Button contains two buttons, **Prev** and **Next**, and provides a `count-name` trait.

Set the count name to match the corresponding loop count name. The editor updates the two buttons' click behavior and disabled-state expressions to coordinate navigation with the collection.

These controls rely on the expected loop count and collection configuration. They are not a replacement for configuring the data source itself.

## 7. Recommended workflow

For a data-driven collection, follow this order:

1. Add a Looper.
2. Set **Loop URL** to the endpoint.
3. Configure **Loop Headers** if needed.
4. Set **Loop Name**.
5. Add the intended repeated layout inside the Looper.
6. Configure **Enable Loop**, **Loop Item**, and **Loop Value** on the element that should repeat.
7. Bind the element's content and attributes to the current item.
8. Use **Run** to activate the loop in the editor.
9. Add filter or navigation controls only when the layout requires them.
10. Verify the result against the actual endpoint response.

## 8. Troubleshooting

| Problem | What to check |
|---|---|
| No items appear | Verify the URL and confirm that the endpoint returns valid JSON. |
| The request fails | Check the endpoint, required headers, authentication, and whether the endpoint permits requests from the page's origin. |
| The repeated content is empty | Make sure **Loop Value** points to the correct array or nested collection. |
| The repeated item fields are unavailable | Verify **Loop Item** and the expressions used by the child elements. |
| The loop does not activate | Select the Looper, confirm that the editor is online, and use **Run**. |
| A filter does not update the results | Check that the filter name and value match the configured loop filter state. |
| Previous/next controls behave incorrectly | Verify that the count name and count value match the loop configuration. |
| Loop-specific traits are missing | Select the relevant element and confirm that it is in the Looper context. |

## Important notes

- The Looper fetches data from the configured URL; it does not automatically create an API endpoint.
- The examples in this guide illustrate configuration patterns. Actual expressions depend on the response returned by your endpoint.
- Loop-specific controls depend on a compatible Looper and matching state names.
- This guide covers the Looper block and its directly related loop controls. General trait behavior will be documented separately in `traits.md` and `global-traits.md`.
````

## File: blocks/media.md
````markdown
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
````

## File: blocks/next-and-previous-button.md
````markdown
# Next & Previous Button

The **Next & Previous Button** is a logic block designed to navigate through items displayed by a Looper. It contains two buttons:

- **Prev** — moves backward through the loop.
- **Next** — moves forward through the loop.

Use it when visitors need to browse a collection in smaller groups, such as product listings, post collections, or other repeated content.

## 1. Requirements

Before configuring the block:

1. Add a Looper and configure its data source.
2. Add a child element that represents each repeated item.
3. Configure the child's loop value and loop count settings.
4. Add the **Next & Previous Button** in the Looper's content.
5. Configure its counter to match the relevant child element.

The navigation block depends on the Looper's existing configuration.

## 2. Block Structure

The block contains two nested buttons:

| Button | Default text | Purpose |
|---|---|---|
| Previous | `Prev` | Moves the loop counter backward. |
| Next | `Next` | Moves the loop counter forward. |

You can edit the button text and style each button independently.

## 3. Traits

The block defines one trait.

### Count Name

- **Trait name:** `count-name`
- **Type:** Text
- **Purpose:** Connects the navigation buttons to the counter configured on a child element inside the Looper.
- **Visibility:** Available when a loop is active.

Set **Count Name** to the same value used by the child's **Loop Count Name**.

When the counter is configured, Infinitely Studio sets up the navigation behavior for both buttons.

## 4. How Navigation Works

The block uses the configured counter and the loop's array value to navigate between items.

### Previous

The Previous button decreases the counter by the configured loop count value.

It also receives a disabled condition when the starting counter reaches or falls below zero.

### Next

The Next button increases the counter by the configured loop count value.

It receives a disabled condition when the counter reaches the length of the loop's array value.

### Counter configuration

The counter must correspond to a child element with a configured loop value. The block uses that element's **Loop Count Value** when setting up navigation.

Make sure the loop value evaluates to the array you want to navigate.

## 5. Example: Browse Products

Suppose a Looper displays a collection of products.

1. Add the Looper and configure its data source.
2. Add the product layout inside it.
3. Configure the product element's loop value.
4. Set its **Loop Count Name**.
5. Set its **Loop Count Value** to the number of items you want to navigate through per step.
6. Add the **Next & Previous Button**.
7. Set the block's **Count Name** to match the child's **Loop Count Name**.
8. Customize the Prev and Next labels and style both buttons.

The navigation buttons will use the configured counter to move through the collection.

## 6. Styling and Content

You can customize the navigation block to fit your design:

- Change `Prev` and `Next` to other labels.
- Replace or style the button text as needed.
- Adjust typography, colors, backgrounds, borders, and corner radius.
- Customize padding, spacing, and alignment.
- Position the controls above or below the repeated content.
- Style the two nested buttons independently.

Keep the counter configuration intact when changing the appearance.

## 7. Troubleshooting

### The buttons do nothing

Verify that a Looper is configured, the loop is active, and the navigation block's **Count Name** matches the child's **Loop Count Name**.

### The counter is not found

Check the spelling and capitalization of the counter name. Ensure the matching child element exists inside the Looper and has a configured loop value.

### Previous is disabled

The Previous button is disabled when the starting counter is zero or less. Check the current counter and the configured loop count value.

### Next is disabled

The Next button is disabled when the counter reaches the length of the configured array. Verify that the loop value returns the expected array and that the counter is correct.

### The trait is not visible

The **Count Name** trait is conditional on an active loop. Configure the block within a Looper context.

## 8. Related Features

- **Looper** — configures the data source and repeated content.
- **Load More Button** — reveals additional items using the loop counter.
- **Filter Button** — filters loop content using a button.
- **Filter Input** — filters loop content using an input.
````

## File: blocks/simple-blocks.md
````markdown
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

- [Blocks Panel](../blocks.md)
- [Building Pages](../building-pages.md)
- [Styling](../styling.md)
- [Responsive Design](../responsive-design.md)
- [WordPress Blocks](./wordpress-blocks.md)
- [Looper](./looper.md)
- [Slider](./slider.md)
````

## File: blocks/slider.md
````markdown
# Slider

The **Slider** block displays content as a sequence of slides. Visitors can navigate between slides, swipe through content, and view different amounts of content depending on the screen size.

Use it for image galleries, product carousels, testimonials, featured content, and other horizontally or vertically navigable layouts.

## How to Add a Slider

1. Add **Slider** to your page.
2. Select the Slider and configure the number of slides.
3. Add or edit content inside each slide.
4. Configure navigation, pagination, animation, and other available settings.
5. Adjust the responsive settings for desktop, tablet, and mobile.

The Slider contains individual **Slide** elements. Each slide is a container for the content you want to display together.

## Slider Traits

### Slides

Controls how many slides the Slider contains.

- Enter the desired number.
- Increasing the number creates additional empty slides.
- Decreasing the number removes slides from the end.
- The displayed value updates when slides are added or removed.

**Important:** Reducing the slide count can remove existing slide content from the end of the Slider. Check your content before decreasing this value.

### General Settings

The Slider provides configurable attributes for its behavior. Available controls include the following.

| Trait | Purpose |
|---|---|
| `direction` | Chooses horizontal or vertical movement. |
| `initial-slide` | Sets the initial slide index, starting at `0`. |
| `speed` | Controls the transition duration in milliseconds. |
| `loop` | Enables or disables continuous looping. |
| `rewind` | Allows navigation to return to the beginning or end when reaching a boundary. |
| `effect` | Selects the transition effect. |
| `autoplay` | Controls automatic slide advancement. |
| `navigation` | Controls navigation arrows. |
| `pagination` | Controls slide-position indicators. |

The available settings and their defaults are represented by the Slider's traits and initial attributes. Some settings may depend on the project's slider configuration.

### Additional Behavior Settings

Other available traits let you configure interaction and movement, including:

- Whether visitors can move to the previous or next slide.
- Whether touch movement is enabled.
- Transition speed and swipe sensitivity.
- Slide grouping and spacing.
- Slide offsets and dimensions.
- Automatic height adjustment.
- Whether clicking a slide navigates to it.
- Whether slide movement follows the visitor's finger.
- Resistance when dragging beyond the normal movement limits.

You do not need to configure every setting. Start with the defaults and change only what your design requires.

## Responsive Breakpoints

The Slider provides a dedicated **Breakpoints** section with responsive controls.

### Slides Per View

Controls how many slides are visible at the same time at a particular screen-size breakpoint.

Examples:

- `1` — display one slide at a time.
- `2` — display two slides together.
- `3` — display three slides together.

### Space Between

Controls the spacing between slides at a particular breakpoint.

Use a larger value for separated cards or a smaller value for a compact carousel.

### Configure Responsive Slides

1. Select the Slider.
2. Open the **Breakpoints** section.
3. Select the desired device or responsive breakpoint in the editor.
4. Set **slidesPerView** and **spaceBetween**.
5. Switch to another breakpoint and configure its values independently.
6. Preview the result at each screen size.

The breakpoint controls save their values against the selected responsive breakpoint. Test the published page as well as the editor preview.

## Working with Slides

Each Slide is an individual child element inside the Slider.

You can:

- Add content to a slide.
- Edit the content of an existing slide.
- Reorder slides to change their sequence.
- Remove slides you no longer need.
- Style the content inside each slide.

### Example: Product Carousel

Create a product carousel with four slides:

1. Add a Slider.
2. Set **Slides** to `4`.
3. Place a product image, title, description, and price inside each Slide.
4. Enable navigation and pagination if desired.
5. Set **slidesPerView** to `1` on mobile and `3` on desktop.
6. Adjust **spaceBetween** for the desired card spacing.

This creates a carousel that shows one product at a time on mobile and three products together on larger screens.

### Example: Testimonial Slider

1. Add a Slider.
2. Create one Slide for each testimonial.
3. Add the testimonial text and customer information to each slide.
4. Choose a transition effect.
5. Configure the visible slide count and spacing.
6. Enable navigation or pagination to help visitors move between testimonials.

## Styling Recommendations

For a polished slider:

- Keep slide layouts consistent.
- Use images with consistent proportions.
- Avoid overly long transitions.
- Ensure navigation controls remain visible against the surrounding content.
- Check spacing and text wrapping at smaller screen sizes.
- Avoid placing essential information only in slides visitors may never reach.

## Troubleshooting

### The Slider does not move

Check that the project's slider functionality is enabled and that the Slider is configured correctly. Also check whether movement or touch interaction has been disabled.

### The number of slides is incorrect

Review the **Slides** trait. It reflects the number of child slides and can add or remove them when changed.

### The layout looks wrong on mobile

Open **Breakpoints** and configure **slidesPerView** and **spaceBetween** for the mobile breakpoint. Check the content width and spacing inside each slide as well.

### The wrong slide appears first

Check **initial-slide**. Its value starts at `0`, so the first slide uses index `0`.

### The transition behaves unexpectedly

Review **effect**, **speed**, **loop**, and **rewind**. These settings affect the transition and navigation behavior.

### Changes do not appear in the preview

Confirm that the project's slider functionality is enabled. Then check the selected Slider's attributes and refresh the preview if necessary.

## Related Features

- **Image** — adds images to individual slides.
- **Container** — helps organize content inside a slide.
- **Video** — adds video content to a slide.
- **Section** — lets you organize the slider within your page layout.
````

## File: blocks/spline.md
````markdown
# Spline

The **Spline** block lets you embed an interactive 3D scene created with Spline into your page.

Use it for interactive 3D objects, animated product presentations, immersive hero sections, and other web experiences built with Spline.

## How to Add a Spline Scene

1. Create and export your scene from Spline as a `.splinecode` file.
2. Add the **Spline** block to your page.
3. Select the block and configure its **Url** trait.
4. Provide the URL or select the appropriate `.splinecode` asset using the media picker.
5. Preview the page to verify that the scene loads correctly.

## Trait

### Url

Specifies the source of the Spline scene.

- The trait uses a media picker.
- The expected file extension is `.splinecode`.
- Choose the scene file you want to display.

Make sure the scene URL is valid and accessible wherever the published page will run. If the file is hosted externally, verify that its hosting configuration allows it to be loaded by your site.

## Editing and Structure

The Spline block uses a wrapper around the embedded scene.

The embedded viewer is managed internally and is not intended to be edited as an ordinary child element. Select the outer **Spline** block to configure its URL and manage its placement on the page.

You can position and style the block as part of your page layout.

## Example: Interactive Hero Section

To add a 3D scene to a landing page:

1. Add a Section for your hero layout.
2. Add the Spline block inside the section.
3. Set **Url** to your exported scene.
4. Add your heading, description, and call-to-action alongside the scene.
5. Adjust the section layout and dimensions for desktop and mobile.
6. Preview the page and test scene interaction.

## Requirements and Troubleshooting

### The scene does not appear

Check that:

- The URL points to a valid `.splinecode` file.
- The file is publicly accessible or otherwise accessible to the page.
- The project has Spline viewer functionality enabled.
- The browser can load the scene without network or security errors.

### The scene works in the editor but not on the published page

Verify the published page's URL, asset access, and hosting configuration. A scene that depends on a local development path may not be accessible after publishing.

### The scene is not interactive

Check that the scene has loaded successfully and that another element is not covering it or intercepting pointer input.

### The scene does not load in the editor

Check the project's Spline viewer setting. When Spline viewer functionality is disabled, the editor applies a special class to the block and removes its drop behavior; the scene may therefore not display normally in the editing canvas.

## Related Features

- **Section** — organizes the Spline scene within your page layout.
- **Container** — helps position the scene alongside other content.
- **Image** — adds static visuals alongside interactive 3D content.
- **Video** — adds video content to your page.
````

## File: blocks/splitter.md
````markdown
# Splitter

The **Splitter** block lets you split text into individual characters and words wrapped in separate elements. This is useful when preparing text for character-based animations, staggered effects, and custom styling.

## 1. Add a Splitter block

1. Open the **Blocks** panel.
2. Find **Splitter** under **Fancy**.
3. Drag it onto your page.
4. Select the block.
5. In the **Traits** panel, edit the text using the **splitter** trait.

The block starts with the placeholder text `Insert your splitted text here`. Infinitely Studio separates the text into nested elements so you can target individual characters and words.

## 2. Available traits

### Char class name

| Property | Details |
|---|---|
| Trait name | `char-class-name` |
| Label | char class name |
| Control | Text input |
| Default value | `char` |
| Purpose | Sets the CSS class used for character elements |

Use **char class name** to change the class assigned to individual characters.

For example, setting it to `letter` changes the character class from `char` to `letter`. The editor updates the existing character elements when this trait changes.

Choose a class name that you can target in your CSS or animation scripts.

### Splitter

| Property | Details |
|---|---|
| Trait name | `splitter` |
| Label | splitter |
| Control | Text/code editor |
| Purpose | Defines the text to split into characters and words |

Enter the text you want to display in the **splitter** trait. Infinitely Studio rebuilds the nested content from that text.

The block separates text into words and wraps each character in a span using the configured character class. Words are wrapped in additional elements to keep the text grouped.

## 3. Example: Prepare text for animation

Suppose you want to animate the heading:

`Create something amazing`

1. Add a **Splitter** block.
2. Select it and open **Traits**.
3. Enter `Create something amazing` in **splitter**.
4. Keep **char class name** set to `char`, or choose a custom class.
5. Use the **Styling panel** to adjust the heading's appearance.
6. Target the generated character or word elements in your animation workflow.

Each character can now be targeted individually, making staggered animations possible.

## 4. Styling and animation

The Splitter block provides the text structure; you control its visual appearance and animations separately.

- **Styling panel:** Adjust the selected block's typography, spacing, and layout.
- **Char class name:** Choose the class used to target individual characters.
- **Animation workflow:** Target the generated character or word elements with your animation rules.
- **Responsive design:** Check the resulting text at different viewport sizes to ensure words wrap as intended.

For character animations, animate the generated character elements rather than treating the entire heading as one text node.

## 5. Important behavior

- The **splitter** trait rebuilds the block's nested content when its text changes.
- Character segmentation uses grapheme boundaries, helping keep many combined characters together rather than splitting every Unicode code point separately.
- Spaces separate words, and the generated structure includes additional wrappers around words and characters.
- Changing **char class name** updates the class used by the existing character elements.
- The block is configured as a paragraph element by default and does not accept dropped child blocks.

## 6. Troubleshooting

### The text does not split as expected

Select the Splitter block and re-enter the desired text in the **splitter** trait. Check that the text is not being replaced by another editor action.

### My animation cannot find the characters

Check the **char class name** trait and ensure your animation targets use the same class. The default class is `char`.

### The spaces or word wrapping look wrong

The Splitter creates separate wrappers for words and characters. Review the generated text's styling and layout, and test the result at different viewport widths.

### The text changes but the nested elements look outdated

Re-enter the text through the **splitter** trait so the block can rebuild its character and word structure.

## Related features

- **Traits** — Configure the Splitter's text and character class.
- **Styling panel** — Adjust typography and layout.
- **GSAP Animations** — Create animations that target individual characters or words.
- **Simple Blocks** — Learn about the other available blocks.
````

## File: blocks/svg.md
````markdown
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
````

## File: blocks/symbols.md
````markdown
# Symbols

**Symbols** let you turn an existing element or component into reusable content that can be added to a project from the **Blocks** panel. They are useful for shared components such as headers, footers, navigation bars, call-to-action sections, and other page elements you want to reuse.

Infinitely Studio supports Symbols in both normal projects and WordPress projects.

## 1. Create a Symbol

1. Open the page containing the element you want to reuse.
2. Select the element on the canvas.
3. Open the element's toolbar.
4. Choose **Create Symbol (Global Component)**.
5. Enter a name for the Symbol.
6. Choose a category, or leave the default category.
7. Save the Symbol.

After saving, Infinitely Studio registers the Symbol as a reusable block so you can find it in the Blocks panel.

**Important:** You cannot create a new Symbol directly from an element that is already a Symbol. Select a regular element or component instead.

## 2. Name and category

When creating a Symbol, you can provide its name and category.

| Setting | Purpose |
|---|---|
| Name | Identifies the Symbol in the editor and Blocks panel. |
| Category | Determines the category under which the Symbol is organized. |
| Default category | `symbols`, when no category is specified. |

Use descriptive names such as `Main Header`, `Site Footer`, or `Pricing Card` so Symbols are easy to find and reuse.

## 3. Add a Symbol to a page

1. Open the **Blocks** panel.
2. Find the category containing your Symbol.
3. Locate the Symbol by its name.
4. Drag it onto the canvas.
5. Position it within your page layout.

You can reuse the same Symbol across pages in the project instead of rebuilding the same structure each time.

## 4. Global updates

Symbols are designed for reusable, globally managed content.

When a Symbol is updated through the Symbol's editing workflow, Infinitely Studio uses its Symbol identity to manage the shared component and its instances.

This is particularly useful for components that appear on multiple pages. For example, maintaining a shared header as a Symbol helps keep its structure consistent throughout the project.

**Tip:** Use Symbols for content that should remain consistent across its instances. If two sections need to evolve independently, keep them as separate elements or create separate Symbols.

## 5. Editing a Symbol

1. Select the Symbol on the canvas.
2. Use the available Symbol-specific toolbar controls.
3. Make the changes required for the shared component.
4. Save the project and verify the affected instances.

When a Symbol is selected, Infinitely Studio provides a code-editor toolbar action for Symbol-related editing. Use it when you need to work with the Symbol's underlying component representation rather than only its visual styling.

Avoid replacing a shared component with unrelated content unless you intend to change how that Symbol is used throughout the project.

## 6. Symbols in normal projects

In a normal project, Infinitely Studio saves the Symbol's content and styling as project resources and registers it in the project's reusable blocks.

The Symbol's saved information includes its name, category, identifier, content, and associated styling. This allows it to be offered as a block and reused in the project.

When creating a Symbol, Infinitely Studio also assigns it an internal identity and prepares its content for reuse.

## 7. Symbols in WordPress projects

Symbols are also supported in WordPress projects.

When you create a Symbol in a WordPress project, Infinitely Studio saves it as a WordPress Symbol resource and stores its component data and associated styling in its metadata. The Symbol is then made available through the editor's Symbols and blocks workflows.

WordPress Symbol data includes:

- A unique Symbol identifier.
- The Symbol's name and category.
- Its saved component structure.
- Its associated styling.
- Its media/icon information.

Infinitely Studio also refreshes the Symbol data used by the editor after saving, allowing the updated resource to be reflected in the editor's available Symbols.

The normal-project and WordPress storage mechanisms differ, but both support creating and reusing Symbols within the corresponding project.

## 8. Symbols and styling

A Symbol includes its component structure and associated styling. When using one:

- Use the **Styling panel** to adjust visual properties exposed by the selected element.
- Keep shared design decisions consistent when the same Symbol is reused.
- Verify spacing, sizing, and responsive behavior after making structural changes.
- Consider whether a change belongs in the shared Symbol or only in a particular page layout.

For reusable elements such as headers and footers, test the result on every relevant page and device size.

## 9. Troubleshooting

### The Symbol does not appear in the Blocks panel

Check that the Symbol was saved successfully. Then verify its name and category and refresh the available block resources if necessary.

### I cannot create a Symbol from the selected element

Infinitely Studio does not allow creating a Symbol directly from another Symbol. Select a regular element or component and create a Symbol from that selection.

### The Symbol appears under an unexpected category

Check the category chosen when creating it. If no category was provided, the default category is `symbols`.

### A change affects shared content unexpectedly

Remember that Symbols are intended for reuse. If the content needs to vary independently, use separate elements or create distinct Symbols for those variations.

### The Symbol does not reflect the expected saved content

Save the project and verify that the correct Symbol is selected. In WordPress projects, also verify that the Symbol resource has been saved successfully and that the editor has refreshed its available Symbol data.

## Related features

- **Blocks** — Browse and add reusable blocks to a page.
- **Templates** — Reuse saved page content through Templates.
- **Traits** — Configure element-specific properties.
- **Styling panel** — Adjust the appearance and layout of selected elements.
````

## File: blocks/templates.md
````markdown
# Templates

**Templates** let you save an existing element or component as reusable content and add it to other pages through the **Blocks** panel.

Use Templates for page sections and components you want to reuse without rebuilding them each time, such as hero sections, feature sections, pricing layouts, testimonials, and footers.

Infinitely Studio supports Templates in both normal projects and WordPress projects.

## 1. Create a Template

1. Open the page containing the element or component you want to reuse.
2. Select the element on the canvas.
3. Open the selected element's toolbar.
4. Choose **Create Template**.
5. Enter a name for the Template.
6. Click **Save**.

Infinitely Studio saves the selected content as a reusable Template and registers it for use in the editor.

**Important:** The Create Template action is unavailable when the selected element is already recognized as a Symbol. Use a regular element or component instead.

## 2. Name and saved content

The Template creation dialog provides a **Name** field.

Choose a descriptive name, such as:

- Hero Section
- Pricing Cards
- Testimonial Section
- Contact Section
- Main Footer

The saved Template includes the information required to reuse its content, including its component structure and associated styling.

## 3. Add a Template to a page

1. Open the **Blocks** panel.
2. Find the category containing your Template.
3. Locate the Template by its name.
4. Drag it onto the canvas.
5. Position it within your page layout.
6. Adjust its content and styling as needed.

Templates make it easier to maintain a collection of reusable page-building sections and components.

## 4. Manage Templates

Open **Symbols & Templates** and switch to the **Templates** view.

The manager provides tools for working with saved Templates.

### Search

Use the search field to find a Template by its name.

### Export an individual Template

Use the Template's export action to download its saved data as JSON.

This is useful for keeping a backup or transferring reusable content.

### Export all Templates

Use **Export All** to export the available Template collection as a JSON file.

### Delete a Template

Use the individual delete action to remove a Template you no longer need.

Review your project before deleting important Templates, particularly if you use them across multiple pages.

### Delete all Templates

Use **Delete All** to remove the Templates managed by the current view. This is a bulk operation, so check the selected view and resources before proceeding.

## 5. Import Templates

The **Symbols & Templates** manager includes an **Upload** area for importing reusable-resource JSON files.

To import Templates:

1. Open **Symbols & Templates**.
2. Select **Upload**.
3. Choose a compatible JSON export.
4. Review the resources presented by the uploader.
5. Complete the import workflow.
6. Check the Blocks panel or Templates manager to verify the imported resources.

Use compatible exports from Infinitely Studio to help preserve the expected resource structure.

## 6. Templates in normal projects

In a normal project, Infinitely Studio saves Templates as reusable project resources and makes them available through the editor's block workflows.

A saved Template includes its identifying information, content structure, styling, and associated media information where applicable.

This allows you to reuse saved content without recreating its original structure from scratch.

## 7. Templates in WordPress projects

Templates are also supported in WordPress projects.

When a Template is saved in a WordPress project, Infinitely Studio stores it as an `inf_blocks` WordPress resource and associates its saved data with the resource metadata.

The saved information includes:

- The Template's name.
- Its unique Template identifier.
- Its component structure and content.
- Its associated media or icon information.
- Its saved Template data.

WordPress Templates are retrieved from the project's available WordPress resources and made available to the editor.

Although the storage mechanisms differ between normal and WordPress projects, both support saving and reusing Templates.

## 8. Templates and Symbols

Templates and Symbols both support reusable content, but they serve different purposes.

**Templates** are primarily useful when you want to save a component or section and insert it into a page as reusable building content.

**Symbols** are designed for named reusable components that are managed as Symbols and can synchronize changes across linked instances.

Choose a Template when you want to save a designed section for later insertion. Choose a Symbol when you want a reusable component with Symbol-specific behavior.

## 9. Troubleshooting

### The Template does not appear in the Blocks panel

Verify that the Template was saved successfully. Then check its name, category, and availability in the Templates manager.

### The Create Template action is unavailable

Make sure the selected element is not already recognized as a Symbol. Select a regular element or component and try again.

### The Template is difficult to find

Use the search field in the Templates manager, and check the category in which the Template is registered.

### An imported Template does not appear

Verify that the JSON file is compatible with Infinitely Studio's reusable-resource format and that the import workflow completed successfully.

### The Template looks different after insertion

Inspect the inserted content and its styling in the context of the destination page. Differences in surrounding layout styles or responsive settings may affect its appearance.

## Related features

- **Blocks** — Browse and add reusable content to your pages.
- **Symbols** — Create reusable components with Symbol-specific behavior.
- **Traits** — Configure element-specific properties.
- **Styling panel** — Adjust the appearance and layout of selected elements.
````

## File: ai-builder.md
````markdown
# AI Builder (Beta)

**AI Builder** is an experimental AI-assisted feature in Infinitely Studio. It lets you chat with an AI model, provide files as context, and use Builder mode to request changes to elements on your page.

AI Builder is currently in **Beta** and is actively being developed. Its interface, available options, supported workflows, and capabilities may change as new updates are released. This guide describes the current workflow and may be updated as the feature evolves.

## 1. Open AI Builder

1. Open your project in Infinitely Studio.
2. Open the **AI Builder** panel in the editor.
3. Open the **Chats** tab to start a conversation or continue an existing one.
4. Open **Preferences** to configure AI providers and their API keys.

The panel provides two main areas: **Chats** for conversations and **Preferences** for provider configuration.

## 2. Configure an AI Provider

Before sending a message, configure a supported AI provider and select a model.

1. Open AI Builder.
2. Select **Preferences**.
3. Under **Add provider API Keys**, choose a provider.
4. Enter its API key when required.
5. Click **Add**.
6. Find the provider in the **Providers** list and enable **Set as default** if you want new chats to use it by default.

The available providers are listed in the provider selector. Their availability and model options depend on the current implementation and the provider's configuration.

### Manage configured providers

Each configured provider has additional actions:

- **Edit API key** — Change the stored API key.
- **Copy API key** — Copy the configured key to your clipboard.
- **Delete provider** — Remove the provider configuration.
- **Set as default** — Choose which provider new chats should use by default.

Keep API keys private. Only configure credentials for providers you trust.

## 3. Start a Chat

1. Open the **Chats** tab.
2. Click **New Chat**.
3. Open the chat's options and choose a provider.
4. Select a model supported for chat.
5. Enter your request in the message field.
6. Click the send button or press **Enter**.

Use **Shift + Enter** to insert a line break without sending the message.

For example, in Chat mode you can ask:

> Explain how I can make this section responsive on mobile devices.

Or:

> Suggest three improvements to the visual hierarchy of this landing page.

Chat mode is intended for conversations. Use Builder mode when you want the AI to work on page elements.

## 4. Choose a Mode

The message area contains a **Mode** selector with two options: `chat` and `builder`.

### Chat mode

Use Chat mode to ask questions, discuss ideas, request explanations, and get suggestions without using the Builder-mode editing workflow.

Example:

> Review the structure of a product landing page and suggest a better order for its sections.

### Builder mode

Use Builder mode to request changes to the page through the AI assistant.

1. Select an element on the canvas that you want to modify.
2. Change the mode to **builder**.
3. Confirm the prompt if asked. Switching to Builder mode can remove the current chat's messages.
4. Describe the changes you want.
5. Send the request and inspect the resulting page.

Example:

> Improve this card's layout. Keep its existing content, add more spacing between the title and description, and make the layout adapt to smaller screens.

Builder mode uses the selected element and available project context to help generate changes. The resulting changes depend on the request, the selected element, the configured model, and the current Beta implementation.

**Important:** Inspect AI-generated changes before relying on them. If a result is incomplete or incorrect, refine your request and try again, or make the remaining changes manually.

## 5. Write Better Requests

Clear instructions help the AI understand the intended result.

A useful request describes:

- **Target** — Which element or part of the page should change?
- **Goal** — What should the change accomplish?
- **Appearance** — What layout, spacing, colors, or typography do you want?
- **Constraints** — What existing content or behavior must remain unchanged?

For example, instead of writing:

> Make this better.

Write:

> Improve this hero section for a software product. Keep the existing heading and button text, place the text on the left and the illustration on the right on desktop, and stack them vertically on mobile. Preserve the existing brand colors.

For an existing element, mention the specific changes you want rather than asking the AI to redesign everything when only a small adjustment is needed.

## 6. Attach Files to a Message

AI Builder supports attaching files to provide additional context for a request.

1. Open a chat.
2. Use the file attachment control near the message field.
3. Select the files you want to attach.
4. Confirm your selection.
5. Enter your message and send it.

The selected files are prepared as attachments for the AI request. In WordPress mode, media attachments are retrieved through the project's WordPress media handling.

Example:

> Use the attached reference image to guide the visual direction of this section. Keep the existing content and adapt the design to the current page.

Attachment support may depend on the selected provider, model, file type, and current Beta implementation. Verify that the selected files are appropriate for your request.

Do not attach passwords, private credentials, or other sensitive information.

## 7. Configure a Chat

While viewing a chat, open the options near the message field to access its configuration.

### Provider

Choose the AI provider that should process the conversation.

### Model

Choose a model from the available models for the selected provider. Different models may produce different results or support different capabilities.

If the model list is empty or a request fails, verify the provider configuration and available models before trying again.

### Think

The **Think** control can be enabled before sending a message. Use it when you want to try the assistant's additional thinking option for a request.

Its effect depends on the selected provider and model.

### Access WordPress tokens

In WordPress mode, an **Access WordPress tokens** switch is available in the chat options.

Enable it when the request needs the WordPress token context exposed by the current integration. This option is WordPress-specific.

## 8. Continue a Generated Response

When an assistant response provides a **Continue Generation** action, click it to ask the assistant to continue from where it stopped.

The continuation request instructs the assistant not to repeat previously generated content.

This can be useful when a response is incomplete. However, continuation does not guarantee that the result will be complete or correct, so review the final output.

## 9. Manage Chat History

AI Builder keeps a list of chats associated with the project. You can return to previous conversations and manage them from the **Chats** tab.

### Reopen a chat

Click a chat in the list to open it and view its conversation.

### Rename a chat

1. Open the chat's options.
2. Choose **Edit Chat**.
3. Edit the chat name.
4. Finish editing the name.

### Pin a chat

Use **Pin Chat** to keep an important conversation in the **Pinned** section. Use **Unpin Chat** to remove it from that section.

Pinned chats are displayed separately from unpinned chats.

### Delete a chat

1. Open the chat's options.
2. Choose **Delete Chat**.
3. Confirm that you no longer need the conversation.

Deleting a chat removes it from the project's chat list and deletes its associated conversation file. Do not delete a chat if you still need its history.

## 10. Review AI-Generated Changes

Builder mode can generate HTML, CSS, and JavaScript-related changes for the selected element. The current implementation applies generated page changes through the editor's existing component and styling workflows.

After a Builder-mode request:

1. Inspect the updated element on the canvas.
2. Check its content, structure, styling, and responsive behavior.
3. Test any affected interactions.
4. Correct anything that does not match your request.
5. Save or verify the project state before continuing with substantial changes.

AI-generated output should be treated as a starting point, not as a guarantee of production-ready code.

## 11. Troubleshooting

**The assistant cannot send a message.**

Check that a provider and a valid chat model are selected. Also verify that the provider's configuration and API key are correct.

**No models are available.**

Check the selected provider and its configuration. The available models depend on the provider and the current integration.

**The AI does not make the requested page change.**

Make sure you are using Builder mode and have selected the intended element. Rewrite the request to identify the target, desired result, and constraints more clearly.

**The generated result is incomplete.**

Use **Continue Generation** if the action is available, or send a follow-up request that identifies what remains unfinished.

**The result is incorrect or changes too much.**

Specify what must remain unchanged and request a smaller, more targeted modification. Review the resulting page and correct it manually when necessary.

**A feature or control described here looks different.**

AI Builder is a Beta feature. Its interface and behavior may change between updates, so use the controls available in your current version as the source of truth.

## Beta Notice

AI Builder is under active development. This documentation describes the current implementation and is not a promise that every capability will remain unchanged.

As Infinitely Studio receives updates, AI Builder may gain new features, improve existing workflows, change its interface, or revise how providers, models, attachments, and page editing are handled. This guide should evolve alongside those changes.

## Related Features

- **Pages** — Manage project pages and WordPress content.
- **Styling** — Customize element appearance.
- **Traits** — Configure element properties.
- **Code Editor** — Inspect and edit project code.
- **Motion Builder** — Configure motion effects.
````

## File: animation-builder.md
````markdown
# Animation Builder

The **Animation Builder** lets you create and edit native CSS animations using keyframes. Define an animation, add keyframe steps, assign CSS properties to each step, and save the animation to a local or global stylesheet.

Use Animation Builder when you want to control how an element changes over time, such as fading in, moving, scaling, or changing its appearance.

## 1. Open Animation Builder

1. Open your project in Infinitely Studio.
2. Find **Animation Builder** in the editor's left toolbar.
3. Click it to enter Animation Builder mode.
4. Use the builder panel to search, create, and edit animations.

Animation Builder is a separate editor mode. You can return to the regular editor using **Close**.

## 2. Choose where to save the animation

Before creating an animation, select its destination using the **Select Global or Local** control.

| Destination | Purpose |
|---|---|
| **Local** | Stores the animation in the current page's stylesheet. |
| **Global** | Stores the animation in the project's global stylesheet so it can be reused across pages. |

Choose **Local** when an animation is specific to one page. Choose **Global** when you want the same keyframe animation to be available throughout the project.

In WordPress mode, the builder uses the corresponding local or global stylesheet associated with the project.

## 3. Create an animation

1. Choose **Local** or **Global**.
2. Enter a name in the **Enter Name** field.
3. Click the **Add Animation** button (plus icon).
4. Find the new animation in the list.
5. Expand its entry to manage its keyframes.

An animation name is required. Use a clear name such as `fade-in`, `slide-up`, or `scale-in`.

New animations begin with a `0%` keyframe. You can add more keyframes to define how the animation progresses.

**Example animation plan**

| Keyframe | Opacity | Transform |
|---|---:|---|
| `0%` | `0` | `translateY(20px)` |
| `100%` | `1` | `translateY(0)` |

This describes an element that starts transparent and slightly lower, then becomes visible in its final position.

The table is an example of the CSS properties you can define in the keyframes; the actual property values must be added through the editor.

## 4. Add and configure keyframes

A keyframe defines the CSS property values at a particular point in an animation.

Each animation contains one or more keyframe entries. Within an animation:

- The percentage field specifies when the keyframe occurs.
- The **Add** control adds another keyframe.
- The **Delete** control removes a keyframe.
- The **Select** control selects a keyframe so you can edit its styles.

### Add a keyframe

1. Expand the animation.
2. Click the **Add** control for that animation.
3. Enter a keyframe position in its percentage field.
4. Select the keyframe using its **Select** button.
5. Add or adjust the CSS properties for that keyframe through the Styling panel.
6. Repeat for other keyframes.

Keyframe positions are entered as percentages. For example:

- `0%` — the beginning.
- `50%` — halfway through.
- `100%` — the end.

You can also enter multiple comma-separated positions in the field, such as `0%,50%`. Use valid CSS keyframe positions.

### Edit keyframe styles

After selecting a keyframe, use the Styling panel to set the CSS properties that should apply at that step.

For example, to create a fade-in animation:

1. Select the `0%` keyframe.
2. Set **Opacity** to `0`.
3. Select the `100%` keyframe.
4. Set **Opacity** to `1`.
5. Save the animation.

The builder records the styles associated with the selected keyframe. If a keyframe has no styles, the builder prompts you to add styles through the Styling panel.

## 5. Create a practical animation

### Example A: Fade in

**Goal:** Make an element transition from transparent to visible.

Create an animation named `fade-in` with these keyframes:

| Position | Property | Value |
|---|---|---|
| `0%` | `opacity` | `0` |
| `100%` | `opacity` | `1` |

Steps:

1. Create the `fade-in` animation.
2. Select its initial keyframe and set opacity to `0`.
3. Add a keyframe at `100%`.
4. Select the new keyframe and set opacity to `1`.
5. Save the animation.

### Example B: Slide up

**Goal:** Move an element upward while it becomes visible.

Create an animation named `slide-up` with these keyframes:

| Position | Property | Value |
|---|---|---|
| `0%` | `opacity` | `0` |
| `0%` | `transform` | `translateY(20px)` |
| `100%` | `opacity` | `1` |
| `100%` | `transform` | `translateY(0)` |

Set the properties for each keyframe through the Styling panel, then save.

### Example C: Scale in

**Goal:** Make an element appear to grow into place.

Create an animation named `scale-in` with these keyframes:

| Position | Property | Value |
|---|---|---|
| `0%` | `opacity` | `0` |
| `0%` | `transform` | `scale(0.9)` |
| `100%` | `opacity` | `1` |
| `100%` | `transform` | `scale(1)` |

This provides a starting point for a subtle entrance animation.

## 6. Save the animation

Creating or modifying an animation does not automatically finish the save process.

1. Review the animation name and its keyframes.
2. Confirm that the required styles are present.
3. Click **Save** in Animation Builder mode.
4. Wait for the save process to finish before closing the builder.

The Save button becomes available when there are unsaved animation changes. It is disabled while saving is in progress.

If you close Animation Builder while changes remain unsaved, Infinitely Studio asks you to confirm whether you want to close it.

**Important:** Save your changes before leaving the builder if you want to keep them.

## 7. Search for existing animations

When your project contains many animations, use the **Search** field at the top of the builder.

1. Enter part of an animation's name.
2. Review the matching entries.
3. Expand the animation you want to edit.

Clear the search field to restore the available animation list.

## 8. Delete an animation or keyframe

### Delete a keyframe

1. Expand the animation.
2. Locate the keyframe.
3. Click its **Delete** button.
4. Review the remaining keyframes.
5. Save your changes.

### Delete an animation

1. Find the animation in the list.
2. Use the animation's delete control.
3. Save the changes.

Deleting an animation removes its keyframe definition from the animation data when the change is saved. Before deleting an animation that is used by elements, check whether those elements still reference its name.

## 9. Apply a CSS animation to an element

Creating keyframes defines an animation, but an element also needs to reference the animation for it to run.

1. Close Animation Builder after saving.
2. Select the element you want to animate.
3. Open **Styling → Animation**.
4. Open the **Name** control and choose your animation.
5. Configure the other animation properties as needed.
6. Preview the result.

The Name control lists keyframe animations detected in the page's CSS and available project stylesheets. You can also enter a name manually.

### Animation properties

The Styling panel's Animation category includes these controls:

| Property | Purpose |
|---|---|
| **Name** | Selects the keyframe animation. |
| **Duration** | Sets how long one animation cycle takes. |
| **Delay** | Sets how long to wait before the animation starts. |
| **Counts** | Sets how many times the animation runs, including supported values such as `infinite`. |
| **Direction** | Controls the direction in which keyframes are played. |
| **Fill** | Controls how the element is styled before or after the animation. |
| **Timing** | Controls the animation's pacing. |
| **State** | Controls whether the animation is running or paused. |
| **Composition** | Configures how the animation interacts with other animations affecting the same property. |

These are CSS animation properties. Their exact effect depends on the selected values and the animation's keyframes.

### Example: Configure a fade-in

For an element using the `fade-in` animation, you could start with:

- **Name:** `fade-in`
- **Duration:** `0.6s`
- **Delay:** `0s`
- **Counts:** `1`
- **Direction:** `normal`
- **Fill:** `both`
- **Timing:** `ease-out`
- **State:** `running`

These are example settings, not required defaults.

## 10. Troubleshooting

### My animation does not appear in the Name list

Check that the animation has been saved and that you selected the correct destination. The Name control detects keyframes from the page's CSS and available project stylesheets.

### The animation name is selected, but nothing happens

Check the following:

- The animation name matches the saved keyframe name.
- The animation contains valid keyframes and property values.
- The element has an animation duration greater than zero.
- The animation state is set to `running`.
- The selected animation is saved to the correct stylesheet.

### The keyframe has no styles

Select the keyframe and use the Styling panel to add the desired CSS properties. The builder displays a prompt when a keyframe has no recorded declarations.

### My changes disappeared after closing the builder

Check whether you clicked **Save** before closing. If the builder reports unsaved changes, do not confirm closing unless you intend to discard them.

### I cannot find a global animation

Check that you selected the **Global** destination when creating it and that the global stylesheet is available to the current project.

### The animation runs in the wrong direction or repeats unexpectedly

Review **Direction**, **Counts**, **Fill**, and **Timing** in the Styling panel. Also inspect the keyframe percentages and property values.

## Recommended workflow

1. Decide whether the animation should be local or global.
2. Create a clearly named animation.
3. Add the required keyframes.
4. Select each keyframe and configure its styles.
5. Save the animation.
6. Select the target element.
7. Apply the animation through **Styling → Animation**.
8. Configure duration, delay, count, direction, fill, timing, and state.
9. Preview the page and adjust the values until the result looks right.

## Related features

- **Styling:** Apply animations to elements and configure their playback properties.
- **Motion Builder:** Create and manage the separate motion-based animation workflows available in Infinitely Studio.
- **Responsive Design:** Review how animated elements appear at different viewport sizes.
````

## File: code-editor.md
````markdown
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
````

## File: commands.md
````markdown
# Commands

The **Commands** panel lets you add behavior to elements by configuring directives. You can use it to display dynamic content, bind HTML attributes, respond to events, control visibility, render repeated items, and evaluate conditions.

Each directive has its own configuration control. Some use a code editor, some use an attribute or event selector, and others use a switch or dedicated input fields.

## 1. Open the Commands Panel

1. Open your project in Infinitely Studio.
2. Select the element you want to configure.
3. Open the **Commands** panel.
4. Expand the directive you want to use.
5. Enter the expression or configure its fields.
6. Preview the page to check the result.

Use the search field to find a directive by its display name or directive identifier.

The panel marks directives that are already configured on the selected element. Some directives are hidden for the page wrapper and its direct children.

## 2. Understand Directive Values

A directive is an attribute that adds behavior to an element.

For example:

```html
<button v-on:click="count++">
  Increase
</button>
```

In this example:

- `v-on` is the directive for event handlers.
- `click` identifies the event.
- `count++` is the expression executed when the event occurs.

In Infinitely Studio, you configure these parts through the Commands panel instead of having to construct the entire attribute yourself.

## 3. Data — `v-scope`

**Purpose:** Define an element's data scope using an object expression.

The **Data** section opens a code editor for the object associated with `v-scope`.

### Example: Create product data

1. Select a container element.
2. Expand **Data**.
3. Enter this object expression:

```js
({
  name: "Wireless Headphones",
  price: 49.99,
  inStock: true
})
```

4. Add child elements inside the container.
5. Use expressions in those elements to access the values in the applicable scope.

For example, a child text element can use:

```js
product.name
```

That expression assumes the product object is available under the name `product` in the child's scope. If your scope uses different names, use the corresponding variable.

**Important:** `v-scope` defines data for the applicable element scope. It does not automatically create an arbitrary variable name such as `product`; the name used by an expression must actually exist in the relevant scope.

## 4. Effect — `v-effect`

**Purpose:** Configure an effect expression for an element.

The **Effect** section provides a code editor. Enter the expression that should run as an effect.

### Example: Inspect a value

1. Select the element.
2. Expand **Effect**.
3. Enter:

```js
console.log("Product section is active");
```

4. Preview the page and inspect the browser's developer console.

This example is useful for testing whether an effect runs.

### Example: Update a value

If your effect needs to interact with data, use variables and operations that are valid in the current scope.

```js
console.log(product.name, product.price);
```

This example assumes `product` is available to the effect.

**Tip:** Effects can run as part of rendering and reactive updates. Avoid placing expensive operations or actions that repeatedly trigger further updates inside an effect without considering when it runs.

## 5. Show — `v-show`

**Purpose:** Control an element's visibility using an expression.

The **Show** section uses a code editor. The expression determines whether the element should be displayed.

### Example: Show a sale banner

Suppose the applicable data contains:

```js
({
  isSaleActive: true
})
```

Select the sale banner and configure **Show** with:

```js
isSaleActive
```

When `isSaleActive` evaluates to a truthy value, the banner is shown. When it evaluates to a falsy value, it is hidden.

### Example: Show a discount only for expensive products

```js
product.price > 100
```

This expression shows the element when the product price exceeds 100, assuming `product.price` is available in the expression's scope.

**When to use it:** Use Show when an element should remain part of the page structure but its visibility should depend on a condition.

## 6. Bind — `v-bind`

**Purpose:** Bind an HTML attribute to a dynamic expression.

Unlike directives that accept a single expression, **Bind** lets you select an attribute and provide its value.

### Example: Bind an image URL

1. Select an Image element.
2. Expand **Bind**.
3. Open the attribute selector.
4. Choose `src`.
5. Enter:

```js
product.imageUrl
```

The resulting attribute is equivalent to:

```html
<img v-bind:src="product.imageUrl">
```

The expression must resolve to the intended image URL.

### Example: Bind a link destination

1. Select a link element.
2. Expand **Bind**.
3. Choose `href`.
4. Enter:

```js
product.url
```

The link destination is now driven by the expression rather than a fixed URL.

### Example: Bind a CSS class

Select `class` as the attribute and enter an object expression:

```js
({
  "is-available": product.inStock,
  "is-unavailable": !product.inStock
})
```

This example illustrates conditional class values using an object expression. Check the resulting behavior in the preview and adjust the expression to match the binding format supported by your project.

### Managing bindings

- **Attribute selection:** Choose which attribute to bind.
- **Value:** Enter the expression for that attribute.
- **Add:** Add the configured binding.
- **Existing entries:** Review bindings already attached to the selected element.

If the attribute or value is incorrect, edit the relevant binding instead of adding another one unnecessarily.

## 7. On — `v-on`

**Purpose:** Run an expression when an element receives an event.

The **On** section provides an event selector, modifier controls, a value editor, and an **Add** button.

### Example: Increase a counter

Assume a `count` variable is available in the relevant scope.

1. Select a button.
2. Expand **On**.
3. Choose the `click` event.
4. Enter:

```js
count++
```

5. Click **Add**.

The resulting directive is equivalent to:

```html
<button v-on:click="count++">
  Increase
</button>
```

When the button is clicked, the expression increments `count`.

### Example: Show a confirmation message

Choose the `click` event and enter:

```js
alert("Your changes have been saved.");
```

Click **Add** to apply the event handler.

This is a simple demonstration; in a real project, use an appropriate confirmation flow for the action being performed.

### Example: Use an event modifier

The modifier selector provides supported event modifiers. For example, a supported `prevent` modifier can prevent the event's default browser action.

For a form submission, configure the submit event, select the relevant modifier, and enter the expression that should run.

The exact event and modifier choices depend on the options available in the panel.

### Managing event handlers

- **Suffix:** Select the event name, such as `click`.
- **Modifiers:** Select any supported modifiers and add them to the configuration.
- **Value:** Enter the expression to execute.
- **Add:** Apply the event configuration.
- **Existing entries:** Review the event handlers already attached to the element.

The panel requires an event name and a value for an event handler.

## 8. Text — `v-text`

**Purpose:** Set an element's text content using an expression.

The **Text** section provides a code editor.

### Example: Display a product name

1. Select a text element.
2. Expand **Text**.
3. Enter:

```js
product.name
```

If the expression resolves to `"Wireless Headphones"`, the element displays that text.

### Example: Display a calculated total

```js
product.price * quantity
```

This expression calculates a total from the product price and quantity, provided both values exist in the applicable scope.

### Example: Display a status

```js
product.inStock ? "Available" : "Out of stock"
```

The displayed text changes according to the expression's result.

**Important:** `v-text` sets text content. Use the HTML directive when you specifically need to supply HTML markup.

## 9. HTML — `v-html`

**Purpose:** Set an element's HTML content through an expression.

The **HTML** section provides an editor configured for HTML content.

### Example: Display formatted product information

Assume `product.descriptionHtml` contains the HTML you intend to display.

1. Select the element that should contain the description.
2. Expand **HTML**.
3. Enter:

```js
product.descriptionHtml
```

The expression should resolve to the intended HTML string.

### Example: Display a fixed HTML string

```js
"<strong>Limited offer</strong>"
```

This demonstrates supplying a string containing markup.

**Security warning:** Only use trusted or properly sanitized HTML. Rendering untrusted HTML can introduce cross-site scripting vulnerabilities.

**Choosing between Text and HTML**

- Use **Text** when the result should be displayed as text.
- Use **HTML** when the result should be interpreted as markup.

## 10. View — `v-view`

**Purpose:** Enable or disable the `v-view` directive on an element.

Unlike Text or On, the **View** control is a switch rather than a code editor.

### Example: Enable view-related behavior

1. Select the element.
2. Expand **View**.
3. Turn the switch on.
4. Preview the page and test the behavior that uses this directive.

Turning the switch on adds the directive with a true value. Turning it off removes it.

The View directive is also used by supported event configurations that require view-related behavior. Enabling it does not, by itself, configure a complete animation or define what should happen when an element enters the viewport.

## 11. Ref — `v-ref`

**Purpose:** Assign a reference identifier to an element.

The **Ref** section provides a text-oriented code input.

### Example: Identify a product card

1. Select the product card container.
2. Expand **Ref**.
3. Enter:

```text
productCard
```

This assigns a reference identifier to the element through the `v-ref` attribute.

### Example: Identify a menu element

Select the menu container and enter:

```text
mainMenu
```

Choose descriptive names that are easy to recognize when working with related elements.

**Important:** A reference identifier does not automatically create a variable or make the element accessible through an arbitrary JavaScript expression. The identifier is useful only where the relevant reference behavior is supported.

## 12. Auto Animate — `v-auto-animate`

**Purpose:** Configure the `v-auto-animate` directive on an element.

The **Auto Animate** section provides a code editor.

### Example: Configure the directive

1. Select the container whose behavior you want to configure.
2. Expand **Auto Animate**.
3. Enter the value or expression required by the intended configuration.

For animated lists, grids, cards, filters, notifications, or reordering, enter the boolean expression:

```js
true
```

`v-auto-animate="true"` belongs on the container whose **direct children** change, not on each child. It uses FormKit auto-animate defaults (250 ms, `ease-in-out`); `false` disables it. Object values such as `{ duration, easing, disrespectUserMotionPreference }` or `{ add, remove, remain, duration, easing }` are also accepted. The runtime is always loaded, but the directive requires petite-vue to be enabled.

**Important:** Adding this attribute is not the same as defining a custom animation. For named animations, keyframes, or motion sequences, use **Animation Builder** or **Motion Builder** as appropriate.

## 13. For — `v-for`

**Purpose:** Repeat an element for each item in a collection.

The **For** section has three fields:

- **Var:** The variable name for the current item.
- **Index:** The variable name for the current item's index.
- **Array:** The expression that provides the collection.

### Example: Render a list of products

Assume the available data includes a `products` array:

```js
[
  { name: "Keyboard", price: 35 },
  { name: "Mouse", price: 20 },
  { name: "Headphones", price: 50 }
]
```

Configure the selected repeated element as follows:

| Field | Value |
|---|---|
| Var | `product` |
| Index | `index` |
| Array | `products` |

The resulting directive is equivalent to:

```html
<div v-for="(product, index) in products">
  <h3 v-text="product.name"></h3>
  <p v-text="product.price"></p>
</div>
```

The element is repeated for each item in the array. Each iteration receives the configured item variable and index variable.

### Example: Display the item's position

Use the index variable in a child expression:

```js
index + 1
```

This calculates a one-based position for display, while the actual array index starts at zero.

### Important configuration rules

1. Select the element you want to repeat.
2. Enter a valid variable name in **Var**.
3. Enter a valid variable name in **Index**.
4. Enter the collection expression in **Array**.
5. Ensure both variable fields are filled before configuring the array expression.
6. Confirm that the collection exists and contains the expected items.

The Array editor can offer available data and REST API model suggestions.

For larger data-driven sections, see **Looper**, which provides additional controls for repeated content.

## 14. If — `v-if`

**Purpose:** Conditionally render an element based on an expression.

The **If** section provides a code editor.

### Example: Show a message when a product is available

Assume the data contains:

```js
({
  inStock: true
})
```

Select the message element and configure **If** with:

```js
inStock
```

The element is rendered when the condition evaluates to a truthy value.

### Example: Show a discount for expensive products

```js
product.price > 100
```

This condition is true when the product price exceeds 100.

### Example: Combine conditions

```js
product.inStock && product.price < 100
```

This expression is true when the product is in stock and costs less than 100.

### Example: Display different elements

You can configure different elements with different conditions:

- Available message: `product.inStock`
- Out-of-stock message: `!product.inStock`

This allows each element to be rendered according to the same underlying value.

**Important:** `v-if` controls whether an element is rendered. Use **Show** when you need visibility to depend on an expression instead.

## 15. Use the Commands Panel Efficiently

### Search for a directive

Type the directive's display name or identifier in the search field. Clear the search to restore the full directive list.

### Understand the input controls

| Control | How to use it |
|---|---|
| Code editor | Enter the expression or object value required by the directive. |
| Attribute selector | Choose the HTML attribute for a binding. |
| Event selector | Choose the event for an event handler. |
| Modifier selector | Add supported modifiers to an event handler. |
| Switch | Enable or disable a switch-based directive. |
| Var and Index fields | Name the current item and index in a loop. |
| Array field | Enter the collection expression for a loop. |
| Add button | Apply a binding or event configuration after completing its required fields. |

### Remove a directive

For supported directive controls, clearing the value removes the corresponding attribute. For bindings and event handlers, identify the specific entry you want to change before removing or replacing it.

### Work with Symbols

If the selected element belongs to a Symbol, changes to its directives can update the reusable Symbol. Review the Symbol's behavior when editing shared elements.

## 16. Troubleshooting

**The directive does not appear.**

Select the intended element and check whether the directive is available for that element type. Some directives are hidden for the page wrapper and its direct children.

**An expression returns an unexpected value.**

Check the variable names, data scope, expression syntax, and the type of value returned.

**A loop does not render items.**

Verify the Array expression and make sure it resolves to a collection. Also check that both the Var and Index fields are populated.

**A click handler does not run.**

Confirm that you selected the intended event, entered a valid expression, and clicked **Add** to apply the configuration.

**The HTML is not displayed as expected.**

Check whether the expression returns an HTML string and ensure the content is trusted. If you only want to display text, use the Text directive instead.

**The element is hidden unexpectedly.**

Inspect its Show and If directives. A false Show expression hides an element, while a false If condition prevents it from being rendered.

**A reference name does not work as a variable.**

The Ref directive assigns a reference identifier; it does not automatically declare a JavaScript variable. Use a reference only in a context that supports it.

## Related Features

- **Traits** — configure element properties and attributes.
- **Global Traits** — configure shared element behaviors.
- **WordPress Traits** — connect elements to WordPress data, queries, and conditions.
- **Looper** — build data-driven repeated content.
- **Animation Builder** — configure keyframe animations.
- **Motion Builder** — configure motion sequences.
- **Interactions** — configure interactive behaviors.
````

## File: dropbox-integration.md
````markdown
# Dropbox Integration

Infinitely Studio integrates with Dropbox in two places: the **Workspace** and the **editor**. Each provides different actions.

- **Workspace:** Sign in or out of Dropbox, browse Dropbox ZIP files, and load a Dropbox project.
- **Editor:** Initialize the current project in Dropbox, push local changes, or pull the Dropbox version.

## 1. Sign in to Dropbox

Sign in from the **Workspace**.

1. Open the **Workspace** page.
2. In the top-right area, open the options menu beside the Dropbox icon.
3. If you are signed out, select **Sign in to dropbox**.
4. Complete the authorization process on Dropbox.

In the browser version, Infinitely Studio redirects to Dropbox for authorization and returns to the Workspace. In the desktop app, Dropbox authorization opens in a separate window and returns the callback to Infinitely Studio.

After successful authorization, Infinitely Studio saves the access and refresh tokens. The Workspace menu changes to **Log out from dropbox**, and the Dropbox actions in the editor become available.

### Sign out

1. Open the Workspace.
2. Open the options menu beside the Dropbox icon.
3. Select **Log out from dropbox**.

Signing out removes the saved Dropbox tokens and authorization verifier from local storage. It does not delete the projects already stored locally or the files in your Dropbox account.

## 2. Browse Dropbox projects from the Workspace

The Dropbox icon in the Workspace header opens the Dropbox file browser.

1. Sign in to Dropbox first.
2. Open the Workspace.
3. Click the **Dropbox icon** in the header.
4. Wait for the file list to load.
5. Find the ZIP file you want to open.
6. Click its **Export** icon.

The file browser lists ZIP files from the root of your Dropbox account. Selecting a file downloads it and loads it into Infinitely Studio as a project.

If you are signed out, the browser displays a message asking you to sign in. If you are signed in but no ZIP files are found, it displays an empty-state message.

**Important:** Loading a ZIP from the Workspace is different from using **Pull** inside an existing Dropbox-linked project. The Workspace action loads a selected archive as a project; Pull synchronizes the currently open, linked project with its associated Dropbox file.

## 3. Initialize the current project

Initialization links the currently open project to a Dropbox archive.

1. Open the project in the editor.
2. Locate the **Dropbox icon** in the editor's left sidebar. This option is shown when you are signed in.
3. Open its menu.
4. Select **Init Project**.
5. Wait for the upload to finish.

Infinitely Studio creates a ZIP archive from the current project and uploads it to the root of Dropbox using the project name as the filename, followed by `.zip`.

For example, a project named `Portfolio` is initialized as:

```text
/Portfolio.zip
```

After initialization, Infinitely Studio saves the Dropbox file metadata with the local project. That metadata identifies the remote archive and its revision, allowing subsequent Push and Pull operations to target the same file.

You only need to initialize the project when it does not yet have an associated Dropbox file.

## 4. Push local changes to Dropbox

Use **Push** to upload the current local project to its associated Dropbox archive.

1. Open the linked project in the editor.
2. Open the Dropbox menu in the left sidebar.
3. Select **Push**.
4. Wait for the upload to complete.

Infinitely Studio uploads the current project archive and updates the saved Dropbox metadata after a successful upload.

### Handling conflicts

Infinitely Studio checks the remote file revision before uploading. If the remote file has changed elsewhere, it asks whether you want to push anyway.

- Confirming allows the upload to proceed against the newer remote revision.
- Cancelling stops the upload and marks the project as requiring a pull.

If another update causes a conflict during upload, Infinitely Studio reports the conflict and asks you to pull the remote version first.

**Use Push when the local project contains the changes you want to upload.** Be careful when another device may have updated the Dropbox copy.

## 5. Pull the Dropbox version

Use **Pull** to replace the local project data with the version stored in Dropbox.

1. Open the linked project in the editor.
2. Open the Dropbox menu in the left sidebar.
3. Select **Pull**.
4. Confirm the warning.
5. Wait for the download and project reload to complete.

Infinitely Studio warns that pulling will overwrite local project files. After confirmation, it downloads the associated Dropbox archive, replaces the local project storage, loads the downloaded project data, updates the Dropbox metadata, and reloads the current page after a successful pull.

**Pull is not a merge operation.** It does not combine local and remote edits. Push any local changes you want to keep before pulling.

## 6. Understand the Pull indicator

The **Pull** button can receive a red background when Infinitely Studio marks the project as requiring a pull.

This state can be triggered when an upload conflict indicates that the Dropbox file was changed elsewhere. The flag is cleared by successful synchronization workflows.

When you see this indicator, check whether the remote version contains changes you need. If you decide the Dropbox copy should become the local version, use Pull after considering any local edits you may lose.

## 7. Share a Dropbox-linked project

Infinitely Studio provides a sharing action for a project associated with Dropbox.

The sharing action copies a link to the clipboard. The link includes the Dropbox file path and revision, along with encoded access and refresh tokens used by the receiving session to retrieve the shared project.

Only share this link with people you trust. **Treat it as sensitive because it contains authorization information.** Avoid posting it publicly or forwarding it to unintended recipients.

## 8. Troubleshooting

### The Dropbox option is missing in the editor

The Dropbox icon in the editor's sidebar is shown only when Dropbox sign-in state is detected. Return to the Workspace and sign in if necessary.

### The Workspace Dropbox file list is empty

- Confirm that you are signed in.
- Check that your Dropbox account contains ZIP files in its root directory.
- Click the Dropbox icon again to request the file list.

The Workspace file browser filters the root listing to ZIP files; it is not a general browser for every Dropbox file type or folder.

### Initialization fails

- Check your internet connection.
- Confirm that Dropbox authorization is valid.
- Retry initialization and check the displayed error if the upload fails.

### Push reports a conflict

The remote file may have been updated from another device or session. Review which version you want to preserve before proceeding. Pull the remote version if it contains the changes you need; otherwise, use the conflict confirmation carefully.

### Pull fails

- Confirm that the project has been initialized and has associated Dropbox file metadata.
- Check your connection and Dropbox authorization.
- Retry only after resolving the displayed error.

Do not assume that a failed Pull completed synchronization.

### Dropbox authorization has expired

Infinitely Studio validates the access token and attempts to refresh it when necessary. If authorization cannot be restored, sign in to Dropbox again from the Workspace.

## Recommended workflow

1. Sign in to Dropbox from the Workspace.
2. Open an existing Dropbox ZIP from the Workspace, or initialize the current project from the editor.
3. Make and save your project changes.
4. Use **Push** to update the Dropbox archive.
5. Use **Pull** only when you intentionally want to replace the local project with the remote version.
6. Resolve conflicts carefully when the project is being edited from more than one device or session.
````

## File: file-manager.md
````markdown
# File Manager

The **Files Manager** gives you access to the media assets available to your current Infinitely Studio project. Use it to browse, search, upload, select, download, copy links to, and delete media files.

The manager works in both normal and WordPress modes, but the assets and file operations depend on the active mode.

## 1. Open Files Manager

1. Open a project in Infinitely Studio.
2. Locate the **vertical navigation bar on the left side of the editor**.
3. Click **Files Manager**, represented by the gallery icon.
4. The **Media Manager** opens.

You can also open the Media Manager by activating a supported image element on the canvas.

## 2. Browse Media Files

The Media Manager displays the available assets in a grid. Each item can show a preview, filename, and file size. Image, audio, and video assets have previews appropriate to their media type; other file types use a general file icon.

Scroll through the grid to browse the available files. When more WordPress media results are available, the manager can load additional items as you reach the end of the list.

If no files match the current search, the manager displays an empty state.

## 3. Search for a File

Use the **Search** field in the Media Manager header.

### Normal mode

Search filters the project's loaded assets by filename and slug.

For example, enter `logo` to find matching assets. Clear the field to restore the full loaded asset list.

### WordPress mode

Search is applied to the WordPress media query, allowing the manager to retrieve matching media from the connected site.

For example, search for `banner` to find matching WordPress media.

Search results depend on the available assets and the active project or WordPress connection.

## 4. Upload Files

To upload assets:

1. Open **Files Manager**.
2. Click the **Upload** button in the Media Manager header.
3. Select one or more files from your computer.
4. Wait for the upload to finish.
5. Find the uploaded files in the media grid.

The file picker supports selecting multiple files.

### Normal mode

The selected files are uploaded to the project's asset storage.

### WordPress mode

The selected files are uploaded to the connected WordPress media library.

WordPress uploads have the following limits:

| Limit | Maximum |
|---|---:|
| Number of files per upload | 50 |
| Combined size of the selected files | 100 MB |
| Size of an individual file | 10 MB |

If your selection exceeds a limit, split it into smaller uploads.

Wait for the success notification before relying on the uploaded files.

## 5. Select and Unselect Files

Each media item has a checkbox for selection.

1. Select the checkbox on each file you want to manage.
2. To remove a file from the selection, uncheck it.
3. To clear the entire selection, click the **Unselect All** control in the header.

The header's selection control changes its tooltip according to the current selection state.

Selecting files is particularly useful when you want to delete several assets in one operation.

## 6. Download a File

Media items provide file actions, including downloading.

1. Locate the file in the grid.
2. Open that item's available actions.
3. Choose the download action.
4. Wait for the download to finish.

Normal mode retrieves the file from project asset storage. WordPress mode retrieves the media file through the connected WordPress workflow.

A download notification indicates whether the operation succeeded or failed.

## 7. Copy a Media Link

Media items provide a **Copy Link** action.

1. Locate the desired media item.
2. Open its available actions.
3. Choose **Copy Link**.
4. Paste the copied URL wherever you need it.

This copies the media item's source URL to the clipboard. The URL's accessibility depends on the asset and the active mode; copying a link does not make a private or local asset publicly accessible.

## 8. Delete Files

The Media Manager provides individual and bulk deletion options.

### Delete an individual file

1. Locate the media item.
2. Open its available actions.
3. Choose the delete action.
4. In WordPress mode, confirm the deletion when prompted.
5. Wait for the operation to finish.

### Delete selected files

1. Select the files you want to remove using their checkboxes.
2. Click the trash button in the header. Its tooltip reads **Delete Selected** when files are selected.
3. Review and confirm the deletion.
4. Wait for the completion notification.

### Delete all files in the current list

1. Make sure no files are selected.
2. Click the trash button, whose tooltip reads **Delete All** when nothing is selected.
3. Review the confirmation prompt.
4. Confirm only if you intend to delete all files represented by the current list.

>⚠ **Important:** Delete All acts on the manager's current media list. Do not assume that it means every asset in the entire project or WordPress site, especially when you have searched for files.

### How deletion differs by mode

- **Normal mode:** The operation removes the selected asset files from the project's asset storage.
- **WordPress mode:** The operation deletes the corresponding media items through the connected WordPress workflow.

>Deletion can be destructive. Check the selected items or current list carefully before confirming.

## 9. Use an Asset in Your Design

Files Manager is for managing assets. To assign an asset to an element, use the relevant element's media-selection control.

For example, to change an image:

1. Select the image element on the canvas.
2. Activate the image element to open the Media Manager.
3. Choose the desired image using the available selection interaction.
4. Check the result on the canvas.

>The Media Manager also supports other media types, but the way an asset is applied depends on the element being edited.

## 10. Normal Mode and WordPress Mode

| Capability | Normal mode | WordPress mode |
|---|---|---|
| Browse media | Project assets | Connected WordPress media |
| Search | Filters loaded assets by name and slug | Searches through the WordPress media query |
| Upload | Adds files to project asset storage | Uploads files to WordPress |
| Select multiple files | Supported | Supported |
| Download | Retrieves the project asset | Retrieves the WordPress media file |
| Copy link | Copies the asset source URL | Copies the media source URL |
| Delete | Removes project assets | Deletes WordPress media |

Both modes use the same general Media Manager interface, but their underlying asset sources and operations differ.

## 11. Troubleshooting

### A file is missing

- Clear the Search field.
- Check that you opened the correct project or WordPress connection.
- Wait for loading to finish.
- If you recently uploaded the file, confirm that the upload succeeded.

### An upload fails

- In WordPress mode, check the file-count and size limits.
- Try uploading fewer files at once.
- Review the error notification and verify that the WordPress connection is available.

### A download fails

- Try the download again after other media operations finish.
- Verify that the asset is still available.
- In WordPress mode, check that the connected site can provide the requested media.

### A deletion fails

- Wait for any ongoing upload, download, or deletion to finish.
- Review the error notification.
- In WordPress mode, verify that the connected site permits the operation.

### A copied link does not work

Copying a link does not change the asset's permissions or hosting. Check whether the URL is accessible from the location where you are trying to use it.

## Related Features

- **Media** — Configure media elements on the canvas.
- **Styling** — Adjust the appearance of elements that use media.
- **Pages** — Manage project pages or WordPress content.
- **Code Editor** — Edit page markup, styles, scripts, and individual files.
- **Symbols and Templates** — Manage reusable design elements.
````

## File: fonts-installer.md
````markdown
# Fonts Installer

The **Fonts Installer** lets you add custom fonts to an Infinitely Studio project. You can browse available Google Fonts, install selected font variants locally or as CDN references, and upload your own font files.

Installed fonts are registered in the project so they can be used when styling text.

The installer supports two workflows:

- **Google Fonts** — search for a font family and choose the variants you want.
- **Custom font files** — upload font files from your computer and save them to the project.

## 1. Open Fonts Installer

1. Open your project in Infinitely Studio.
2. Open **Fonts Installer** from the editor's navigation.
3. Choose whether you want to install a Google Font or upload your own font files.

The installer opens in a dedicated modal.

## 2. Install a Google Font

The Google Fonts view lets you search the available font families and select individual variants to install.

### Find a font family

1. Open **Fonts Installer**.
2. Use the search field to find a font.
3. Browse the matching font families.
4. Click the font family you want to use.

For example, search for `Roboto` to find the Roboto family.

The search can match font information such as the family name, category, variants, and supported character subsets.

### Select font variants

After selecting a family, the installer displays its available font files.

Each entry represents a selectable variant or file.

1. Review the available entries.
2. Select the variants you need.
3. Use **Select All** if you want to select every available entry.
4. Deselect any entries you do not need.

For example, a design that uses regular and bold text may require the corresponding regular and bold font files.

Installing only the variants you need helps avoid adding unnecessary font files to the project.

### Return to the font family list

Use the back control beside the selected family name to return to the Google Fonts list.

This clears the current variant selection and lets you choose another family.

## 3. Choose How to Install Google Fonts

Once you have selected the font variants, choose one of the two installation options.

### Install Locally

Click **Install Locally** to download the selected font files and add them to the project.

In normal projects, the installer saves the font files to the project's font storage and updates the font configuration and generated font stylesheet.

In WordPress mode, the font files are uploaded to the WordPress media system and registered in the project configuration.

Use local installation when you want the font files to be included with the project rather than relying on an external font URL at runtime.

### Install As CDN

Click **Install As CDN** to register the selected font files as external font references rather than downloading and storing the font files locally.

The installer records the font URLs and adds them to the project's font configuration.

Use this option when you prefer to reference remotely hosted font files.

**Important:** CDN installation depends on the external URLs remaining accessible. The visitor's browser may need an internet connection to load the font.

## 4. Upload Custom Font Files

If you have font files from another source, use the custom font upload workflow instead of the Google Fonts list.

The upload control accepts these file extensions:

- `.ttf`
- `.otf`
- `.woff`
- `.woff2`
- `.eot`
- `.svg`

### Upload fonts

1. Open **Fonts Installer**.
2. Open the custom font upload workflow.
3. Click **Upload**.
4. Select one or more supported font files from your computer.
5. Review the files added to the list.

You can upload multiple files in one selection.

### Rename a font file entry

Each uploaded file appears with an editable **Font File Name** field.

1. Locate the uploaded file.
2. Edit its name.
3. Repeat for other files if necessary.
4. Click **Save** when you are ready.

Use descriptive names that help you identify each font file later.

For example, you might use names such as:

```text
brand-regular.woff2
brand-medium.woff2
brand-bold.woff2
```

These names are illustrative; choose names that match your actual font files and naming conventions.

### Remove a file before saving

If you added a file by mistake:

1. Find the file in the upload list.
2. Click **Delete** beside it.
3. Verify the remaining list.
4. Click **Save** to save the files you want to keep.

Removing a file from this list prevents it from being included in that save operation.

## 5. Use an Installed Font in Styling

After installation, you can use the font through the element's text styling controls.

For example, to apply a font family to a heading:

1. Select the heading on the page.
2. Open **Styling**.
3. Find the typography or font-family property.
4. Enter or select the installed font's family name.
5. Adjust the font size, weight, line height, and other typography properties as needed.

A CSS example:

```css
.hero-title {
  font-family: "Roboto", sans-serif;
  font-weight: 700;
}
```

The family name in `font-family` must match the actual font family registered by the font file or external font source. A file's name and its internal font-family name are not necessarily the same.

If you are using a font family with multiple weights, make sure you have installed the required variants.

## 6. Local Fonts vs. CDN Fonts

| Consideration | Install Locally | Install As CDN |
|---|---|---|
| Font files | Downloaded and stored with the project | Referenced by external URLs |
| External dependency | Does not require the original font host to serve the font at runtime | Depends on the external font URLs |
| Normal projects | Font files are stored in project font storage | Font URLs are saved in the font configuration |
| WordPress mode | Font files are uploaded to WordPress media storage | Font URLs are saved in the project configuration |
| Best suited for | Projects that should carry their font files with them | Projects that prefer externally hosted font files |

Choose the installation method based on your deployment requirements and whether you want to depend on an external font host.

## 7. Troubleshooting

**The font does not appear in the design.**

Check that the installation completed successfully, then verify that the font-family value matches the registered family name.

**The font appears, but bold text looks incorrect.**

You may have installed only the regular variant. Return to the font family, select the required weight, and install that variant.

**The font works locally but not after publishing.**

Verify that locally installed font files are included in the published project or that the WordPress installation has the uploaded files. For CDN fonts, verify that the external URLs remain accessible.

**A CDN font does not load offline.**

External font URLs require access to their host. Use **Install Locally** if the project needs its font files available without that external dependency.

**An uploaded font does not work after saving.**

Check that the file is a valid font file, that its extension is supported, and that the font-family value used in styling matches the font's registered family name.

**The installer reports an error.**

Check the error notification, verify your connection when installing Google Fonts, and try again. For WordPress projects, also verify that the required media upload and project configuration updates can complete successfully.

## 8. Recommended Workflow

For reliable typography across your project:

1. Choose the font families your design needs.
2. Install only the variants required by your typography.
3. Prefer local installation when you want font files stored with the project.
4. Use CDN installation when external font hosting is intentional.
5. Apply the installed family through **Styling**.
6. Verify regular, medium, and bold text separately.
7. Test the published page to ensure the fonts load correctly.
````

## File: getting-started.md
````markdown
# Getting Started with Infinitely Studio

Infinitely Studio is a visual website builder for creating, editing, and managing website pages. Build layouts using blocks, customize individual elements, manage reusable content, configure animations, and export your finished project.

This guide walks you through the main workflows, from creating your first project to previewing and exporting your website.

## 1. Open the Workspace

The Workspace is the starting point for managing your projects.

From the Workspace, you can:

- Create a new website project using **New site**.
- Find existing projects using the search field.
- Open a project to continue editing.
- Import an existing project using **Load site**.
- Access your available Dropbox projects when Dropbox is connected.

Your existing projects appear as project cards with their available project previews.

## 2. Create Your First Project

1. Open the Workspace.
2. Click **New site**.
3. Enter a project name.
4. Optionally enter a project description.
5. Select the appropriate app type.
6. Click **Create Project**.

Infinitely Studio supports two project types:

| Project type | Purpose |
| --- | --- |
| `normal` | Build a standalone website project. |
| `wordpress` | Connect to a WordPress website and work with its pages, content, templates, and reusable symbols. |

### Creating a Normal Website

Select `normal` when you want to build a standalone website.

After creating the project, open it from the Workspace. The editor starts with the `index` page selected.

You can begin adding blocks and building your website immediately.

### Connecting a WordPress Website

Select `wordpress` when you want to work with a WordPress website.

The project creation form asks for:

- **Website URL** — the address of your WordPress website.
- **User name** — your WordPress username.
- **Password** — the credentials used for the connection.

Complete these fields and create the project. Infinitely Studio attempts to connect to your website and check its configuration.

If the connection or configuration check fails, review the website URL and credentials before trying again.

Once the project is ready, open it to select the WordPress content or template you want to work with.

## 3. Understand the Editor

The editor is organized around a central page canvas, navigation controls, and panels for working with your website.

### Main editing areas

| Area | What it does |
| --- | --- |
| Central canvas | View and visually edit the current page. |
| Page selector | Switch between available pages or WordPress content. |
| Blocks | Browse and add building blocks to your page. |
| Layers | Navigate the structure of your page. |
| Styling | Customize the appearance of a selected element. |
| Traits and commands | Access element settings and available editing actions. |
| Interactions | Configure supported element interactions. |
| Motion | Work with motion settings for page elements. |
| Animation Builder | Create and edit CSS keyframe animations. |
| Infinitely AI | Access AI chat and its configuration preferences. |
| Themes | Access the theme-building workspace. |
| Console | Inspect available console output. |

The editor also provides access to page management, symbols and templates, settings, and other project tools.

## 4. Build Your First Page

### Step 1: Open the Blocks workspace

Open a project and navigate to **Add Blocks**.

The Blocks workspace provides a searchable collection of building blocks organized by category.

Depending on your project and available content, the collection can include built-in blocks, project blocks, reusable symbols, and templates.

### Step 2: Find a suitable block

Use the search field to find a block by its available name, identifier, or category.

Browse the available categories if you are not sure which block to use.

### Step 3: Add content to the page

Choose a suitable block and add it to the page using the editor's block interaction.

Start with a simple structure and build it up gradually.

For example, a basic landing page might contain:

1. A header with your website name and navigation.
2. A hero section with a heading and introductory text.
3. A content section explaining your service.
4. A call-to-action section.
5. A footer with additional information.

These are suggested page-design examples, not required project components.

### Step 4: Return to the canvas

Once your blocks have been added, return to the canvas and inspect the resulting page.

Select individual elements to customize their content, appearance, and available settings.

## 5. Edit and Style Elements

Select an element in the canvas to work with it.

The editor exposes controls for editing the selected element and its appearance.

Depending on the element and the available controls, you can work with:

- Text and content.
- Element attributes.
- Dimensions and sizing.
- Margin and padding.
- Layout and positioning.
- Background colors, images, and gradients.
- Borders and border radius.
- Typography and font settings.
- Display and other styling properties.
- Element-specific traits and commands.

### Example: Customize a heading

1. Add a heading block to your page.
2. Select the heading.
3. Update its text using the available content controls.
4. Open the styling controls.
5. Adjust the typography, spacing, colors, and dimensions as needed.
6. Review the result in the canvas.

The available controls depend on the selected element.

### Work with page layers

Open **Layers** to navigate the page's element hierarchy.

Use the layer structure to locate elements that may be difficult to select directly on the canvas.

Selecting the relevant element allows you to continue editing it using the editor's available controls.

## 6. Manage Pages

Infinitely Studio provides a dedicated **Pages** manager for working with your project's pages.

Open the Pages manager from the editor navigation.

### Create a page

For a normal website project:

1. Open the Pages manager.
2. Enter the desired page name.
3. Use the page creation action.
4. Select the new page when you are ready to edit it.

Page names are normalized to lowercase when created.

The `index` page is protected against deletion in normal projects.

### Switch pages

Use the page selector in the editor to switch between available pages.

If the editor has unsaved changes, it may ask you to confirm before switching. Confirming can discard those changes, so save your work first when necessary.

Wait for the current page to finish loading before selecting another page.

### Delete a page

Open the Pages manager, locate the page, and choose its deletion action.

Confirm the operation when prompted.

The normal project workflow does not allow the `index` page to be deleted.

### Download and upload pages

The Pages manager supports downloading and uploading page data.

Downloaded pages use JSON files. When uploading an existing page, Infinitely Studio checks whether the file has the expected page data.

If a page with the same name already exists, the upload workflow can ask whether you want to overwrite it.

Keep copies of important pages before replacing existing content.

### WordPress pages

For WordPress projects, the Pages manager works with the available WordPress content instead of using only the standalone page workflow.

You can work with supported WordPress content and use the relevant creation, upload, and deletion actions available in the manager.

## 7. Work with Symbols and Templates

Open **Symbols & Templates** from the editor navigation.

This workspace provides separate areas for:

- **Symbols** — reusable content components.
- **Templates** — reusable template content.
- **Upload** — upload supported reusable content.

Symbols and templates can also be available in the Blocks workspace, depending on the current project type and available content.

For WordPress projects, the available symbols and templates can come from the connected website.

Use reusable content when you want to work with an existing component or template instead of rebuilding its structure from scratch.

## 8. Add and Manage Assets

Open the Assets Manager to manage project assets.

The manager provides tools to:

- Search available assets.
- Upload files.
- View available project files.
- Delete all assets through the available deletion action.
- Review available storage information.

### Upload assets

1. Open the Assets Manager.
2. Choose **Upload**.
3. Select the files you want to add.
4. Wait for the upload operation to finish.
5. Use the available assets in your project.

The Assets Manager displays files associated with the current project.

Be careful when using **Delete All** because it removes the project's assets.

## 9. Create Animations and Interactions

Infinitely Studio provides separate tools for styling, interactions, motion, and CSS keyframe animations.

### Animation Builder

Open **Animation Builder** from the editor navigation.

The Animation Builder provides controls for working with animations and keyframes.

A typical workflow is:

1. Open the Animation Builder.
2. Choose the destination for the animation.
3. Enter an animation name.
4. Add keyframes.
5. Configure the keyframe values using the available controls.
6. Review the animation and save your changes as appropriate.

The animation workflow supports creating named keyframe animations and editing their keyframe declarations.

### Motion and interactions

Use the **Motion** and **Interactions** tools to work with the corresponding behavior of your page elements.

Select the relevant element and configure the options available for your intended effect.

The exact controls depend on the element and the feature being edited.

**Important:** If the Animation Builder has unsaved changes, leaving it can prompt you to confirm before closing it. Do not discard changes you intend to keep.

## 10. Use Infinitely AI

Open **Infinitely AI** from the editor navigation.

The AI workspace includes two tabs:

- **Chats** — work with AI conversations.
- **Preferences** — configure AI providers and generation settings.

### Configure an AI provider

Before using a provider that requires credentials:

1. Open Infinitely AI.
2. Select **Preferences**.
3. Choose an available provider.
4. Enter the required API key, where applicable.
5. Click **Add**.
6. Configure the default provider and other available generation preferences.

The preferences workspace supports managing configured providers, editing their credentials, selecting a default provider, and configuring the maximum token setting.

Provider availability and requirements depend on the provider you choose.

### Start an AI conversation

1. Open the **Chats** tab.
2. Select the available provider and model settings as required.
3. Enter your request.
4. Review the response.
5. Continue the conversation to refine your result.

For website-building tasks, describe the intended result clearly. For example:

- Explain the purpose of the page you want to create.
- Describe the sections and content you need.
- Specify the visual style you want.
- Explain which part of the current page you want to change.

The available AI actions depend on the current mode, configuration, and context.

## 11. Preview Your Website

Infinitely Studio provides controls for reviewing your page while editing.

### Preview mode

Use the **Preview Mode** control to switch the editor's preview state.

This helps you inspect the page without continuing to make ordinary editing changes in the same way.

### Show in frontend

Use **Show in Frontend** to open the current page in a separate preview window.

For normal projects, this opens the current page using the project's page route.

For WordPress projects, the preview uses the connected WordPress content and its current preview state.

Review the page's content and appearance before considering it finished.

### Responsive layouts

The editor provides device controls for changing the canvas device and viewing dimensions.

Use the available device options to review your page at different screen sizes.

Check the layout carefully for overflowing content, awkward spacing, and elements that no longer fit the viewport.

## 12. Save Your Work

The editor provides a **Save** action.

Use it after making changes that you want to keep.

Infinitely Studio also supports project auto-save through its project settings.

### Recommended saving workflow

1. Make your changes.
2. Click **Save** when you want to save explicitly.
3. Wait for the save operation to complete.
4. Review any confirmation or error message.
5. Save again after making additional important changes.

Before leaving the project or switching pages, ensure that saving has finished.

If the editor warns that changes are unsaved, do not leave until you have saved them or deliberately decided to discard them.

## 13. Export a Website

Use the **Export** action in the editor header to build and download a project archive.

The export workflow creates a ZIP archive containing the generated website and its associated project files.

Depending on the project settings and enabled features, the export can include:

- The website's HTML pages.
- Page-specific CSS and JavaScript.
- Global CSS and JavaScript.
- Project assets.
- Required supporting files.
- Project editor data.
- Available symbols and templates when their export settings are enabled.
- Additional files required by the selected project configuration.

### Export steps

1. Save your latest changes.
2. Open the project in the editor.
3. Click **Export**.
4. Wait for the build operation to finish.
5. Save the resulting ZIP archive.
6. Extract the archive and review the generated website files.

The exported project is intended to provide the generated website and its required files. The precise output depends on the selected project settings.

## 14. Share a Project

Infinitely Studio provides a **Share** action in the editor header.

Use it when you want to create a shareable project link.

1. Save the project.
2. Click **Share**.
3. Wait for the sharing operation to finish.
4. Copy the generated link when prompted.
5. Share the link with the intended recipient.

The share workflow uses an external file-sharing service to generate a link. It is separate from the local project-saving process.

## 15. Configure Project Settings

Open **Settings** from the editor navigation.

The settings workspace includes a search field to help locate available project settings.

Available options cover areas such as:

- Automatic saving.
- Build and output behavior.
- Optional canvas features.
- Animation-related behavior.
- Styling and generated output.
- Other project-specific configuration.

The exact settings available depend on the current project and its configuration.

Change only the options you need, and review any setting that may affect how the website is generated.

## 16. Load an Existing Project

The Workspace provides a **Load site** action for importing an existing project archive.

1. Return to the Workspace.
2. Click **Load site**.
3. Select the supported project ZIP file.
4. Wait for the import process to finish.
5. Open the imported project from the Workspace.

The Workspace also supports importing a project through a shared project link when the link contains a downloadable project file.

For projects associated with Dropbox, sign in to your Dropbox account before using features that require that connection.

## 17. Work with WordPress Projects

When you create a WordPress project, Infinitely Studio connects to your website and checks its configuration.

After opening the project, you can work with the available WordPress-specific tools.

These include:

- Selecting available WordPress content.
- Working with supported templates.
- Managing reusable symbols and templates.
- Accessing WordPress-related editor panels.
- Working with the available dynamic content and query tools.
- Previewing connected WordPress content.
- Publishing supported edits to WordPress.

### Publish changes

The WordPress editor provides a publishing workflow for supported edits.

Before publishing:

1. Review the page and its content.
2. Save your work.
3. Check that the connected website is available.
4. Use the available WordPress publishing action.
5. Wait for the operation to complete.
6. Review the resulting confirmation or error message.

Saving a local project and publishing changes to WordPress are distinct operations. When working with WordPress, use the appropriate workflow for the result you want.

## 18. A Recommended First-Project Workflow

If you are new to Infinitely Studio, follow this sequence:

1. Create a project from the Workspace.
2. Choose `normal` for a standalone website or `wordpress` for a connected WordPress website.
3. Open the project.
4. Navigate to **Add Blocks**.
5. Add the building blocks needed for your first page.
6. Select individual elements and customize their content and styling.
7. Use Layers to navigate the page structure when needed.
8. Open the Pages manager if you need additional pages.
9. Preview the page and inspect its responsive layouts.
10. Save your work.
11. Export the project when you want a downloadable website archive.

Once you are comfortable with the basic workflow, explore Symbols & Templates, the Assets Manager, Animation Builder, Interactions, Motion, Infinitely AI, and the other available project tools.

---

## Quick Reference

| Task | Where to start |
| --- | --- |
| Create a project | Workspace → New site |
| Import a project | Workspace → Load site |
| Add page content | Editor → Add Blocks |
| Manage pages | Editor navigation → Pages |
| Work with reusable content | Editor navigation → Symbols & Templates |
| Manage project files | Assets Manager |
| Style an element | Select the element → Styling |
| Navigate element structure | Layers |
| Create keyframe animations | Animation Builder |
| Configure AI | Infinitely AI → Preferences |
| Preview the page | Preview Mode or Show in Frontend |
| Save changes | Editor header → Save |
| Share a project | Editor header → Share |
| Download a website archive | Editor header → Export |
| Configure project behavior | Editor navigation → Settings |
| Publish WordPress edits | WordPress publishing workflow |

**You are ready to start building with Infinitely Studio.** Begin with a small page, learn the editing workflow, and gradually explore the advanced tools as your project grows.
````

## File: global-traits.md
````markdown
# Global Traits

Global Traits adds shared behavior to elements in the editor. Depending on the selected element and its position inside a Looper, you can control visibility, configure repeated items, filter loop data, and bind element attributes to dynamic values.

## 1. Where Global Traits appear

1. Select an element on the canvas.
2. Open the **Traits** panel.
3. Find the additional traits available for the selected element.
4. If the element is inside a **Looper**, configure its loop-related traits as needed.

Global Traits are context-sensitive. Some traits are available on ordinary elements, while loop-specific traits appear when the selected element belongs to a Looper. Additional loop settings are shown only when **Enable Loop** is active.

## 2. Hide

The **Hide** switch controls whether an element should be hidden or shown.

- Enable it to apply the element's hide setting.
- Disable it to remove that setting.
- Use it when you need to control an element's visibility without deleting it from the page.

The Hide trait is not added to the page wrapper.

## 3. Loop-related traits

When an element is inside a Looper, Global Traits adds controls for repeating that element using data from the parent Looper.

### Enable Loop

Turns loop behavior on or off for the selected element.

When enabled, the element is configured to repeat using the loop item and loop value. When disabling it, Infinitely Studio asks you to confirm removal of the loop attribute.

### Loop Item

**Purpose:** Sets the variable name representing the current item.

For example, use `product` when each iteration represents a product. This variable is then available to the other loop-related settings.

### Loop Index

**Purpose:** Sets an optional variable name for the current item's index.

Use this when you need to refer to an item's position in the repeated collection.

### Loop Value

**Purpose:** Defines the data expression used as the collection for the selected element.

The default expression is `data`. The trait supports JavaScript expressions and can offer the parent Looper's configured name as a suggestion.

The expression should resolve to an array for reliable repeated rendering.

### Loop Count Name

**Purpose:** Names the counter used to control how many loop items are displayed.

This setting connects the repeated element to controls such as **Load More Button** and **Next & Previous Button**.

Choose a clear, consistent name and use the same name in the related controls.

### Loop Count Value

**Purpose:** Sets the initial numeric count used by the loop.

This value works with Loop Count Name and the related navigation controls to determine the visible portion of the collection.

### Loop Filter Prop

**Purpose:** Defines the item property or JavaScript expression used to filter the collection.

For example, an expression that reads the current item's product name can be used to filter products by their names.

This field supports JavaScript expressions.

### Loop Filter Name

**Purpose:** Sets the value used by the loop filter.

Use this with Loop Filter Prop to match items against a search term or another filter value. The filter controls work together; setting only one of these traits is not enough to configure the intended filtering behavior.

String values are matched without case sensitivity.

### Loop Attributes

**Purpose:** Binds dynamic values to element attributes inside a loop.

Use this trait to provide attribute names and expressions that should be evaluated for each item. It supports property-style input and code editing.

For example, you can bind an element attribute to a property of the current item instead of assigning the same static value to every repeated element.

## 4. Example: Repeating product cards

1. Add a **Looper** and configure its data source.
2. Add a product card inside the Looper.
3. Select the element that should repeat.
4. Enable **Enable Loop**.
5. Set **Loop Item** to `product`.
6. Set **Loop Value** to the appropriate collection expression, such as `data`.
7. If the collection needs filtering, configure **Loop Filter Prop** and **Loop Filter Name**.
8. If you need progressive loading or navigation, configure **Loop Count Name** and **Loop Count Value** and connect the related controls.

Use expressions and variable names that match the data returned by your Looper.

## 5. How Global Traits work with loop controls

Global Traits provide the loop configuration that related controls use:

- **Load More Button** increases the configured counter.
- **Next & Previous Button** moves the counter forward or backward.
- **Filter Button** updates the active filter value.
- **Filter Input** provides an input value for filtering.

These controls depend on compatible settings on the repeated element and its parent Looper. See the individual feature guides for their setup instructions.

## 6. Troubleshooting

**Loop traits are missing.** Make sure the selected element is inside a Looper and that you have selected the element you intend to repeat.

**The element does not repeat.** Check that Enable Loop is active, Loop Value resolves to an array, and Loop Item contains the intended variable name.

**Filtering has no effect.** Check that both Loop Filter Prop and Loop Filter Name are configured and that the property expression matches your data.

**Load More or navigation does not update the items.** Confirm that the related controls use the same Loop Count Name as the repeated element.

**Dynamic attributes are incorrect.** Review Loop Attributes and ensure each expression refers to valid data for the current loop item.

## Related Features

- **Traits** — understand the general Traits panel and its controls.
- **Looper** — configure the data source for repeated content.
- **Load More Button** — progressively increase the visible item count.
- **Next & Previous Button** — navigate through loop items.
- **Filter Button** and **Filter Input** — filter the repeated collection.
````

## File: header-toolbar.md
````markdown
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

### Outline Elements

Runs the editor's `ui:outline` command.

Use this to inspect the element outline when working with nested components.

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

## 12. Edit Component

Select **edit component** to navigate to the component-editing area at `/edite/styling`.

Use this when you want to edit the selected component through the relevant editing controls.

The toolbar can display a notification indicator when one of the associated editing-panel notification states is active.

## 13. Add Blocks

Select **add blocks** to navigate to `/add-blocks`.

Use this area to browse available blocks and add content to your project.

After adding a block, you can continue editing it through the canvas and the other editor tools.

## 14. WordPress Publish Button

The **Publish** button appears in WordPress mode.

Its enabled state depends on whether the current editing page requires publishing. It is disabled when publishing is not required or while the relevant saving/loading state prevents the action.

When you select Publish, Infinitely Studio starts the WordPress publishing workflow. The button displays a loading indicator and changes its label to **Process** while the operation is in progress.

The workflow can update:

- The current WordPress content's `inf_meta` metadata.
- The project's `inf_config` option.
- Symbol data used by the current page, when applicable.

When the required publishing steps complete, the page's publish-required state is cleared and its saved state is updated.

**Important:** Publish is not a replacement for Save. Save stores the editor state; Publish sends the pending WordPress changes through the publishing workflow.

## 15. Using the Header Efficiently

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

## 16. Troubleshooting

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
````

## File: interactions.md
````markdown
# Interactions

**Interactions** let you configure what happens when an element receives an event. An interaction combines an event, such as a click or mouse hover, with one or more actions that change elements, update content, modify styles, or perform other supported operations.

Interactions can be associated with elements, reused through instances, cloned, copied, downloaded, and uploaded.

## 1. Open Interactions

1. Open your project in Infinitely Studio.
2. Select the element you want to configure.
3. Open the **Interactions** panel in the editor's side toolbar.
4. Choose an existing interaction or create a new one.

Interactions are configured for the selected element. The page wrapper itself cannot have interactions configured through this panel.

## 2. Create an interaction

To create an interaction:

1. Select the target element.
2. Open **Interactions**.
3. Open the **Add Interaction** selector.
4. Choose an event, such as `click`, `mouseenter`, or `mouseleave`.
5. Click the add control if necessary.
6. Add one or more actions to the interaction.
7. Configure the required action parameters.
8. Preview the page to test the behavior.

Each interaction is associated with an event. The same event cannot be added more than once to the same interaction configuration.

### Available events

The event selector includes common browser events, including:

| Category | Examples |
|---|---|
| Mouse | `click`, `dblclick`, `mousedown`, `mouseup`, `mouseenter`, `mouseleave`, `mouseover` |
| Keyboard | `keydown`, `keyup`, `keypress` |
| Form | `submit`, `change`, `input`, `focus`, `blur`, `reset` |
| Pointer | `pointerdown`, `pointerup`, `pointerenter`, `pointerleave` |
| Touch | `touchstart`, `touchend`, `touchmove` |
| Drag and drop | `dragstart`, `dragend`, `dragover`, `drop` |
| Clipboard | `copy`, `cut`, `paste` |
| Media | `play`, `pause`, `ended`, `timeupdate` |
| View | `view`, `enterview`, `leaveview` |

The selector includes additional events beyond these examples.

The view-related events are used for viewport-related interactions and are handled differently from ordinary browser events.

## 3. Add actions

An interaction can contain multiple actions. Actions define what happens when the configured event occurs.

To add an action:

1. Expand the interaction.
2. Open **Add Action**.
3. Choose an action from the list.
4. Configure the fields displayed for that action.
5. Add more actions if needed.

The available parameters depend on the selected action. For example, an action that changes text requires a selector and text value, while an action that changes a class requires a selector and class name.

You can remove an individual action without deleting the entire interaction.

### Available actions

The following actions are available in the interaction action list.

| Action | Purpose | Parameters |
|---|---|---|
| **Hide Element** | Hides a target element. | Selector |
| **Show Element** | Shows a target element. | Selector |
| **Toggle Element Visibility** | Toggles target visibility. | Selector |
| **Toggle animation class** | Toggles an animation class on a target. | Selector, animation class |
| **Add Class** | Adds a class to a target. | Selector, class name |
| **Remove Class** | Removes a class from a target. | Selector, class name |
| **Toggle Class** | Toggles a class on a target. | Selector, class name |
| **Set Text** | Changes a target's text. | Selector, text |
| **Fade In** | Fades in a target. | Selector, duration in milliseconds |
| **Fade Out** | Fades out a target. | Selector, duration in milliseconds |
| **Slide Down** | Slides a target down. | Selector, duration in milliseconds |
| **Slide Up** | Slides a target up. | Selector, duration in milliseconds |
| **Set Background Color** | Changes the target background color. | Selector, color |
| **Set Text Color** | Changes the target text color. | Selector, color |
| **Set Font Size** | Changes the target font size. | Selector, size |
| **Set Width** | Changes the target width. | Selector, width |
| **Set Height** | Changes the target height. | Selector, height |
| **Scroll to Element** | Scrolls to a target element. | Selector |
| **Set Opacity** | Changes the target opacity. | Selector, opacity |
| **Rotate Element** | Rotates a target. | Selector, degrees |
| **Scale Element** | Scales a target. | Selector, scale |
| **Translate X** | Moves a target horizontally. | Selector, distance |
| **Translate Y** | Moves a target vertically. | Selector, distance |
| **Set Border** | Changes the target border. | Selector, border style |
| **Set Border Radius** | Changes the target corner radius. | Selector, radius |
| **Set Attribute** | Sets an HTML attribute. | Selector, attribute, value |
| **Remove Attribute** | Removes an HTML attribute. | Selector, attribute |
| **Focus Element** | Focuses a target. | Selector |
| **Blur Element** | Removes focus from a target. | Selector |
| **Toggle Attribute** | Toggles an HTML attribute. | Selector, attribute, value |
| **Set Inner HTML** | Replaces a target's inner HTML. | Selector, HTML |
| **Append Child** | Appends HTML inside a target. | Selector, HTML |
| **Prepend Child** | Inserts HTML at the beginning of a target. | Selector, HTML |
| **Remove Element** | Removes a target element. | Selector |
| **Set Margin** | Changes the target margin. | Selector, margin |
| **Set Padding** | Changes the target padding. | Selector, padding |
| **Set Position** | Changes the target positioning mode. | Selector, position |
| **Set Z-Index** | Changes the target stacking order. | Selector, z-index |
| **Set Display** | Changes the target display value. | Selector, display |
| **Shake Element** | Applies a shake effect to a target. | Selector, duration in milliseconds |

Additional actions may be available in the action selector. Configure each action using the parameters displayed by the editor.

## 4. Configure selectors and parameters

Many actions use a CSS selector to identify the element they should affect.

For example:

```css
.notice
```

targets elements with the `notice` class.

```css
#menu
```

targets the element with the `menu` ID.

```css
.product-card
```

targets elements with the `product-card` class.

Use selectors that match elements in the page. A selector that does not match any element will not affect the intended target.

### Example: Hide a notice

Suppose the page contains:

```html
<div class="notice">Welcome to our website.</div>
```

Configure the interaction as follows:

- **Event:** `click`
- **Action:** Hide Element
- **Selector:** `.notice`

When the interaction's event occurs, the action hides the matching notice.

### Example: Change button text

Suppose a button has the class `subscribe-button`.

Configure:

- **Event:** `click`
- **Action:** Set Text
- **Selector:** `.subscribe-button`
- **Text:** `Subscribed!`

The action changes the target's text to `Subscribed!`.

### Example: Add a class

Suppose an element uses the class `menu`.

Configure:

- **Event:** `click`
- **Action:** Add Class
- **Selector:** `.menu`
- **Class Name:** `is-active`

The action adds `is-active` to the matching element.

You can use the class to control styling through the Styling panel.

## 5. Add multiple actions to one interaction

An interaction can contain multiple actions, allowing one event to trigger several changes.

### Example: Activate a menu

Suppose the page contains a menu and a menu button.

Add a `click` interaction to the menu button, then configure these actions:

**Action 1 — Add Class**

- Selector: `.menu`
- Class Name: `is-active`

**Action 2 — Toggle Element Visibility**

- Selector: `.menu`

This illustrates how multiple actions can be configured under one event. Because both actions affect the menu, test the combined result carefully: toggling visibility and adding a class can produce overlapping behavior depending on the menu's initial state and styling.

For predictable results, choose actions that work together toward the same outcome.

## 6. Create hover interactions

Mouse events can be used to change an element's appearance when the pointer enters or leaves it.

### Example: Change a card on hover

Suppose a card uses the class `feature-card`.

Create a `mouseenter` interaction and add **Add Class**:

- Selector: `.feature-card`
- Class Name: `is-hovered`

Then create a `mouseleave` interaction and add **Remove Class**:

- Selector: `.feature-card`
- Class Name: `is-hovered`

Use the Styling panel to define the appearance of `.feature-card.is-hovered`.

This approach lets the interaction control a class while the styling rules control the visual appearance.

## 7. Use view-related events

Interactions support three view-related event names:

- `view`
- `enterview`
- `leaveview`

These are handled through the editor's view-event mechanism rather than being treated as ordinary mouse events.

### Example: Add a class when an element enters the view

1. Select the target element.
2. Add an interaction using `enterview`.
3. Add an **Add Class** action.
4. Set the selector to `.feature-card`.
5. Set the class name to `is-visible`.
6. Preview the page and test the element's viewport behavior.

Use the view-related events when the desired behavior depends on the element entering, remaining in, or leaving the relevant view area.

## 8. Copy and paste interactions

Interactions can be copied and pasted through the interaction controls.

### Copy an interaction

1. Expand the interaction.
2. Click **Copy Interaction**.
3. The interaction configuration is copied as JSON to the clipboard.

### Paste an interaction

1. Select the element that should receive the interaction.
2. Open **Interactions**.
3. Click **Paste Interaction**.
4. The editor validates the pasted data and adds the interaction if valid and if its event does not already exist in the current configuration.

The pasted interaction must contain the expected interaction ID and actions data.

### Copy and paste actions

Each action has its own copy control.

1. Expand the interaction.
2. Click **Copy Action** on the action you want to reuse.
3. Open the destination interaction.
4. Click **Paste Action**.

The pasted action must contain the expected action name and function data.

## 9. Reuse interactions with instances

Interactions support shared definitions and instances.

Use an instance when multiple elements should use the same interaction configuration.

### Create an instance

1. Select the element that should use an existing interaction.
2. Open **Interactions**.
3. Select the existing interaction ID.
4. Open the options menu.
5. Choose **Create Instance**.

The selected element is associated with the selected main interaction.

### Edit an instance

Instances are not directly editable by default. The panel displays an overlay explaining that the main interaction must be edited.

Click **Edit As Main** to enter the main-editing mode.

Changes made to the main interaction can be synchronized to elements associated with that interaction.

### Remove an instance

1. Select the element using the instance.
2. Open **Interactions**.
3. Use the **Remove Instance** control.

This removes the selected element's instance association.

Removing an instance is different from deleting the main interaction definition.

## 10. Clone interactions

Cloning creates a separate interaction definition based on an existing one.

Use this when you want to reuse an interaction's configuration but maintain an independent definition.

1. Select an element with an existing interaction.
2. Open **Interactions**.
3. Open the options menu.
4. Choose **Clone**.

The editor creates a separate interaction definition and associates it with the selected element.

Use cloning when changes to the new interaction should not be made to the original shared definition.

## 11. Download and upload interactions

Interactions can be exported and imported as JSON files.

### Download interactions

1. Select the element containing the interaction definition.
2. Open **Interactions**.
3. Open the options menu beside the main interaction ID.
4. Choose **Download Interactions**.
5. Save the generated JSON file.

The downloaded filename follows the pattern:

```text
interactions-{interaction-id}.json
```

### Upload interactions

1. Select the destination element.
2. Open **Interactions**.
3. Choose **Upload Interactions**.
4. Select a JSON file.
5. Wait for the success notification.

Uploading replaces the interaction configuration associated with the selected element or main interaction ID, depending on the current state.

Use files exported by the compatible download workflow. The upload operation expects JSON containing the interaction data structure.

**Important:** Uploading can replace existing interaction configuration. Download a backup before replacing an important definition.

## 12. Delete an action or interaction

### Delete an action

1. Expand the interaction.
2. Find the action you want to remove.
3. Click its delete control.

Only the selected action is removed.

### Delete an interaction

1. Expand the interaction.
2. Click **Delete Interaction**.
3. Review the updated configuration.

When the final interaction is removed, its interaction association is removed from the relevant element.

### Delete a main interaction definition

Use the **Delete Interactions** control associated with the main interaction ID.

The editor displays a confirmation prompt because deleting a main interaction can remove its instances across pages.

**Important:** The confirmation warns that changes to other pages may not be undoable, with symbols treated as an exception. Review the warning carefully before confirming.

## 13. Saving and synchronization

The editor updates interaction data as you configure it. The changes are associated with the selected interaction definition and its relevant elements.

When automatic saving is enabled, the editor also updates the page preview after the interaction data has been synchronized.

For important shared interactions:

1. Finish configuring the main interaction.
2. Test each event and action.
3. Check elements using instances.
4. Check other pages that use the shared interaction.
5. Save or verify the project before making destructive changes.

## 14. Troubleshooting

### The interaction does not run

- Confirm that the interaction is associated with the intended element.
- Check that the event is configured correctly.
- Confirm that at least one action has been added.
- Review the action's parameters.
- Check that the target selector matches the intended element.

### An action affects the wrong element

Review the selector. A class selector may match multiple elements, while an ID selector normally targets one specific element.

### I cannot add the same event twice

The editor prevents duplicate event names within the same interaction configuration. Use a different event or add more actions to the existing interaction.

### I cannot edit an instance

Click **Edit As Main** to edit the shared main interaction.

### Changes affect several elements

Check whether those elements use instances of the same main interaction. Editing a shared definition can update multiple instances.

### An uploaded interaction is rejected

Check that the JSON file contains the expected interaction data and that the file was exported from a compatible interaction workflow.

### The page behaves unexpectedly after adding several actions

Review the action order and the effects of each action. Avoid combining actions that conflict, such as toggling visibility while also applying classes that control visibility, without testing the resulting behavior.

## Recommended workflow

1. Select the target element.
2. Create or select an interaction.
3. Choose the event.
4. Add actions.
5. Configure selectors and action parameters.
6. Test the interaction in the page preview.
7. Reuse the definition through instances when appropriate.
8. Clone it when you need an independent variation.
9. Download a backup before replacing or deleting an important definition.

## Related features

- **Motion Builder:** Configure advanced motion sequences.
- **Animation Builder:** Create native CSS animations.
- **Styling:** Define visual states and classes used by interactions.
- **Global Traits:** Configure supported behavior on elements.
- **Pages:** Manage pages and review interactions across a project.
````

## File: layers-panel.md
````markdown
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
````

## File: library-installer.md
````markdown
# Library Installer

The **Library Installer** lets you find JavaScript and CSS libraries and add them to your Infinitely Studio project. You can either install a library locally or add it as a CDN reference.

The installer helps manage where JavaScript files load, configure supported script attributes, and keep installed library information with your project.

## 1. Open the Library Installer

1. Open your project in Infinitely Studio.
2. Open the editor's navigation menu.
3. Select **Library Installer**.
4. Search for a library by name.

The installer displays matching libraries with information such as their name, version, description, and file URL.

## 2. Search for a library

Use the search field labeled **Search by library name...** to find a library.

For example, enter a library name such as `swiper` to find matching results.

Review the library's details before installing it:

- **Version** — the displayed library version.
- **Description** — a short explanation of the library.
- **File URL** — the location of the library file.

The installer focuses on JavaScript and CSS files. Libraries already installed in the project are filtered out of the available results.

## 3. Install a library locally

A local installation downloads the library file and stores it with the project's files.

1. Find the library you want.
2. Review its details.
3. If it is a JavaScript library, configure its loading options as needed.
4. Click **Install**.

Infinitely Studio downloads the library file, adds it to the project's library configuration, and stores the file locally.

Local installation is useful when you want the library file to be part of your project rather than relying on an external CDN URL at runtime.

### Where local libraries are stored

Infinitely Studio organizes local library files by type and loading location.

| Library type | Project location |
|---|---|
| CSS | `libs/css/` |
| JavaScript loaded in the header | `libs/js/header/` |
| JavaScript loaded in the footer | `libs/js/footer/` |

These are project paths, not locations you need to create manually.

## 4. Add a library as a CDN

A CDN installation references a library hosted at an external URL instead of downloading and storing its contents as a local project file.

1. Find the library.
2. Review its details and file URL.
3. Click **Add as CDN**.

Infinitely Studio saves the external URL and the library's configuration in the project.

Choose this option when you want the project to reference a remotely hosted file. The library then depends on that external resource being accessible when the page loads.

**Local installation and CDN installation are different:** local installation stores a copy of the file with the project, while CDN installation uses an external URL.

## 5. Configure JavaScript loading

When installing a JavaScript library, you can configure how it is loaded.

### 5.1. Choose where the script loads

Under **Load in**, select one of the available options:

- **Header** — places the JavaScript library in the header loading group.
- **Footer** — places the JavaScript library in the footer loading group.

For example, if a library needs to be available early during page loading, you may choose **Header**. If it can load later, you may choose **Footer**.

Choose the location according to the library's requirements and how your project uses it.

### 5.2. Configure Defer

Enable **Defer** to request deferred script execution.

This option is useful for scripts that do not need to execute immediately while the page is being parsed. Check the library's requirements before enabling it.

### 5.3. Configure Async

Enable **Async** to request asynchronous script loading.

Asynchronous scripts can execute when they finish loading, so their execution order is not guaranteed. Avoid this option when a script must execute after another library has initialized.

**Defer and Async are mutually exclusive in the installer.** Enabling one disables the other.

### 5.4. Set a Global name

The **Global name** field lets you specify the global name used to access a JavaScript library in your code.

For example, if a library exposes a global object named `ExampleLibrary`, you could enter:

```text
ExampleLibrary
```

You can then use the library's supported global API in your code, for example:

```javascript
ExampleLibrary.init();
```

This is only an illustrative example. Replace `ExampleLibrary` and `init()` with the actual global name and methods provided by the library you install.

Not every JavaScript library exposes a global object. Check the library's documentation before configuring this field.

## 6. Understand the installed library configuration

When a library is installed, Infinitely Studio records information used to manage it within the project.

Depending on the library and installation method, this information can include:

- Library name and version.
- File type and file location.
- Whether the library uses a local file or CDN URL.
- JavaScript loading location.
- Supported script attributes, such as Defer or Async.
- The configured global name.
- Description and file size.

This configuration allows Infinitely Studio to keep track of installed libraries and their loading settings.

## 7. Use libraries in your project

Installing a library makes its file available to the project, but it does not automatically configure every feature that the library provides.

After installation:

1. Confirm that the library is configured for the correct loading location.
2. Review the library's documentation for its initialization requirements.
3. Add the necessary initialization code if the library requires it.
4. Test the page to confirm that the library loads and behaves as expected.

For example, a library may require you to initialize it on a particular element or after the relevant page content exists. Installing the file alone does not perform that library-specific setup.

## 8. WordPress projects

The Library Installer is available in both normal projects and WordPress projects.

In WordPress mode, a local installation uploads the library file to WordPress and updates the project's library configuration. A CDN installation records the external URL instead of uploading a local copy of the library file.

For local WordPress installations, make sure the upload succeeds and that the updated configuration is saved. If the configuration cannot be updated, the project may require publishing or synchronization before the changes are reflected in WordPress.

The exact runtime behavior depends on the library's configuration and how your WordPress project loads its scripts and styles.

## 9. Troubleshooting

### The library cannot be installed

- Check that the library's file URL is accessible.
- Confirm that the selected library provides a supported JavaScript or CSS file.
- Try another version or a different source if the file cannot be downloaded.

### The library loads but does not work

- Check whether the library requires initialization code.
- Confirm that the JavaScript loading location is appropriate.
- Check whether the library depends on another script.
- Verify that the configured Global name matches the library's actual API.

### The library works locally but not through a CDN

- Verify that the CDN URL is accessible.
- Check whether the external resource is blocked or unavailable.
- Confirm that the library supports being loaded from that source.

### Changes are not reflected immediately

Installing a library can require the editor to reload its current state. Follow any reload notification shown by Infinitely Studio and test the project again.

## Related features

- **Code Editor** — work with project code and initialization scripts.
- **Files Manager** — manage project files.
- **Fonts Installer** — install font files or reference externally hosted fonts.
- **Project Settings** — configure project-level behavior.
````

## File: motion-builder.md
````markdown
# Motion Builder

The **Motion Builder** lets you create, configure, reuse, and control advanced animations in Infinitely Studio. A motion can contain multiple animation entries, target different elements, coordinate animations through a timeline, animate split text, and work with repeated content.

Unlike the **Animation Builder**, which creates native CSS keyframe animations, Motion Builder provides detailed controls for animation properties, playback behavior, timeline positioning, and motion instances.

## 1. Open Motion Builder

1. Open your project in Infinitely Studio.
2. Select the element you want to animate.
3. Open **Motion Builder** from the editor's available tools.
4. Configure the motion and its animation entries.
5. Save your changes and preview the result.

If the selected element already has a motion, Motion Builder loads its existing configuration. Otherwise, you can create a new motion by adding an animation.

## 2. Create a Motion

A motion is the complete animation definition associated with an element. It can contain one or more animation entries.

To create one:

1. Select the target element.
2. Open Motion Builder.
3. Click **Add Animation**.
4. Configure the animation's selector, starting properties, ending properties, and options.
5. Add more animation entries if needed.
6. Save and preview the motion.

Motion Builder generates an identifier for the motion and tracks the pages on which it is used.

### Motion versus animation entry

- **Motion:** The complete animation definition.
- **Animation entry:** One set of starting and ending properties with its own selector and options.
- **Timeline:** An optional way to coordinate multiple animation entries.
- **Instance:** An element's reference to a shared motion definition.

Understanding these differences helps when you need to edit one animation, coordinate multiple effects, or reuse a motion across elements.

## 3. Configure an Animation Entry

Each animation entry has its own settings.

### Selector

The **Selector** field determines which element or elements the animation targets.

The first animation in a new motion defaults to `self`, meaning the element associated with the motion.

For example, to animate the selected card:

```text
self
```

To target a heading inside that card, use a CSS selector that matches the heading, such as:

```text
h2
```

If the card contains several matching elements, a selector can target more than one of them.

The selector is interpreted relative to the motion's target context. When **Loop** is enabled, selectors are handled in the repeated-item context, so `self` refers to the current repeated element.

**Tip:** If the animation does not affect the element you expected, check the selector first.

### Name

When the motion is not in Timeline mode, each animation entry has a **Name** field. The name identifies that entry and can also be used when referring to the animation in supported workflows.

When Timeline mode is enabled, the separate animation name field is hidden because the entries are coordinated by the timeline.

## 4. Configure From and To

The **From** and **To** sections define the properties at the beginning and end of an animation.

### From

Use **From** to define the starting state.

For example:

| Property | Value |
|---|---:|
| `opacity` | `0` |
| `y` | `20px` |
| `scale` | `0.9` |

### To

Use **To** to define the ending state.

| Property | Value |
|---|---:|
| `opacity` | `1` |
| `y` | `0` |
| `scale` | `1` |

These settings create a fade-and-move effect in which the element begins slightly lower and smaller, then becomes visible at its final position.

### Example: Fade a card into view

1. Select the card and open Motion Builder.
2. Add an animation.
3. Set **Selector** to `self`.
4. In **From**, set `opacity` to `0` and `y` to `20px`.
5. In **To**, set `opacity` to `1` and `y` to `0`.
6. Configure the animation options.
7. Save and preview the result.

The properties you can configure in From and To are based on the available animation properties. You can combine several properties in one animation entry.

## 5. Understand From Options and To Options

The **From Options** and **To Options** sections configure animation behavior in addition to the properties defined in From and To.

They are divided into basic and advanced settings.

| Section | Purpose |
|---|---|
| **From Options** | Configures options for the starting animation state. |
| **Advanced From options** | Provides additional settings for the starting state. |
| **To Options** | Configures options for the ending animation state. |
| **Advanced To options** | Provides additional settings for the ending state. |

The available options include timing, easing, repeats, playback behavior, callbacks, stagger settings, motion paths, and scroll-triggered behavior.

Not every option is needed for every animation. Start with the basic settings and use advanced options only when you need more control.

### Use Same From Options

Enable **Use Same From Options** when the starting and ending states should share the same option configuration.

When enabled, editing the From Options also updates the corresponding To Options.

For example, if both states need the same easing or repeat configuration, you can enable this setting instead of configuring the options separately.

Disable it when the two states need different options.

### Use Same To Options

**Use Same To Options** provides the equivalent shared-options behavior from the To Options side. When enabled, changes to the ending options are also applied to the corresponding starting options.

Use either shared-options setting when both sides should stay synchronized. Leave them disabled when you need independent configurations.

## 6. Important Animation Options

The basic and advanced option editors expose settings for animation behavior. The exact available fields depend on the option group.

### Duration

Controls how long the animation takes.

For example, a duration of `1` represents one second. A longer duration makes the transition take more time.

### Delay

Adds a wait before the animation begins.

For example, a delay of `0.5` adds half a second before the animation starts.

### Ease

Controls the rate of change during the animation.

Common choices include:

- `none` — no easing curve.
- `linear` — constant rate of change.
- `power1.out` — starts faster and slows toward the end.
- `power2.inOut` — eases at both the beginning and end.
- `bounce.out` — creates a bouncing finish.
- `elastic.out` — creates an elastic finish.

Choose an easing value that matches the effect you want.

### Repeat

Controls how many additional times the animation plays after its initial run.

Examples:

| Value | Meaning |
|---|---|
| `0` | Play once without repeating. |
| `1` | Play once, then repeat once. |
| `2` | Play once, then repeat twice. |
| `-1` | Repeat indefinitely. |

The **Repeat** option affects playback of an animation. It is not the same as the motion-level **Loop** switch described in Section 7.

### Repeat Delay

Adds a pause between repetitions.

For example, combining Repeat with a Repeat Delay can create an animation that plays, waits, and then plays again.

### Yoyo

When enabled alongside repeating, the animation alternates direction on successive iterations.

For example, an element can move forward, return to its starting state, and repeat that pattern.

### Yoyo Ease

Controls the easing used for the reverse direction when Yoyo behavior is enabled.

### Paused

Controls whether the animation begins in a paused state.

This is useful when you want to create the animation configuration first and control its playback separately.

### Overwrite

Controls how an animation handles conflicting animations on the same target.

The available choices include `true`, `false`, `auto`, and `none`. Choose the appropriate behavior when multiple animations may affect the same element.

### Time Scale

Adjusts playback speed. A value greater than `1` speeds up playback, while a value between `0` and `1` slows it down.

### Stagger

Configures a delay or distribution between multiple targets matched by a selector.

For example, if one animation targets several cards, a stagger can make them animate one after another rather than all starting together.

Advanced stagger settings can control the distribution's starting point, amount, interval, grid, or axis.

### Motion Path

The advanced options include **Motion Path** settings for configuring path-based movement. Available settings include the path, alignment, automatic rotation, start, and end.

Use these options when an element needs to follow a path instead of moving only between simple property values.

### Callbacks

Animation options include callbacks such as:

- `onStart`
- `onUpdate`
- `onComplete`
- `onRepeat`
- `onReverseComplete`

Related parameter and scope fields are also available.

These are advanced settings. Use valid callback values and the expected parameter format; arbitrary text is not automatically converted into a valid callback.

## 7. Understand the Loop Switch

The motion-level **Loop** switch is designed for motions used with repeated content, including content rendered through `v-for` and Infinitely Studio's **Looper**.

It is different from the animation's **Repeat** option.

| Setting | What it does |
|---|---|
| **Loop** | Adapts the motion to work in repeated-item contexts. |
| **Repeat** | Replays an animation multiple times. |
| **Timeline Repeat** | Repeats the complete timeline when configured in Timeline options. |

### When should you enable Loop?

Enable **Loop** when the motion belongs to an element that is repeated from a collection and each rendered item should receive the motion.

For example, imagine a Looper displaying three product cards:

- Product A
- Product B
- Product C

If the card design is repeated for each product, a loop-enabled motion can animate each rendered card in its own repeated-item context.

### Example: Animate repeated cards

1. Create or configure a Looper that renders product cards.
2. Select the card element that should animate inside the repeated content.
3. Open Motion Builder and configure its animation.
4. Enable **Loop**.
5. Use `self` as the selector when you want to animate the current repeated card.
6. Save and preview the repeated items.

Each repeated card can then use the motion in the appropriate item context.

### Loop and `v-for`

The same principle applies when an element is repeated using `v-for`.

For example, a repeated element might be rendered from a collection of items. A loop-enabled motion is configured to target the individual repeated element rather than treating the repeated content as one ordinary, standalone target.

You do not need to enable **Loop** simply because an animation should play more than once. Use **Repeat** for that behavior.

**Important:** Loop does not create a data collection or configure the Looper itself. Set up the repeated content separately, then configure the motion for that context.

## 8. Use Timeline Mode

Enable **Timeline** when multiple animation entries need to be coordinated as one sequence.

Without Timeline mode, animation entries are handled as separate animations. Enabling Timeline mode exposes the timeline name, timeline options, and a **Position Parameter** field for each entry.

### Configure a timeline

1. Open Motion Builder for the selected element.
2. Enable **Timeline**.
3. Enter a name in the timeline's name field if needed.
4. Open **Timeline options**.
5. Configure the timeline's behavior.
6. Set a **Position Parameter** for each animation entry when needed.
7. Save and preview the result.

### Timeline options

The timeline configuration includes settings such as:

| Option | Purpose |
|---|---|
| `delay` | Wait before the timeline starts. |
| `paused` | Configure whether the timeline starts paused. |
| `repeat` | Repeat the timeline after its initial playback. |
| `repeatDelay` | Add a delay between timeline repetitions. |
| `yoyo` | Alternate the timeline's direction on repetitions. |
| `timeScale` | Change the overall timeline playback speed. |
| `smoothChildTiming` | Control how child animation timing is adjusted. |
| `autoRemoveChildren` | Remove completed child animations from the timeline. |
| `defaults` | Configure default settings for child animations. |
| `id` | Assign an identifier to the timeline. |
| Callback options | Configure supported timeline lifecycle callbacks. |

The timeline options editor also exposes a `scrollTrigger` configuration for scroll-driven timelines. See Section 10.

### Position Parameter

The **Position Parameter** controls where an animation entry is placed in the timeline.

It lets you coordinate when entries start relative to the timeline and other entries. The field accepts a timeline position expression, so the position does not have to depend solely on the order of entries.

### Example: Show a heading, then a button

1. Add an animation entry targeting the heading.
2. Add another entry targeting the button.
3. Enable Timeline mode.
4. Configure each entry's From and To states.
5. Set the Position Parameter values so the button animation starts after the heading animation.
6. Preview and adjust the timing.

Adding entries alone does not guarantee that they will run sequentially. Configure the timeline positions to get the intended sequence.

## 9. Configure SplitText

Motion Builder includes a **SpliteText** switch and a SplitText configuration section. When enabled, you can configure the text selector and the available SplitText options.

SplitText is useful when you want to animate parts of a text element, such as individual characters, words, or lines, instead of treating the whole text element as a single target.

### Enable SplitText

1. Select the heading or text element.
2. Open Motion Builder.
3. Enable **SpliteText**.
4. Configure the **SplitText selector**.
5. Set the SplitText name if needed.
6. Open **SplitText options** and configure the required behavior.
7. Configure animation entries to target the relevant split-text parts.
8. Save and preview the result.

### SplitText selector

This field identifies the text element to split. It accepts a selector and supports `self` as a reference to the element associated with the motion.

### SplitText options

The available options include:

| Option | Purpose |
|---|---|
| `type` | Select which text parts to split: characters, words, lines, or supported combinations. |
| `tag` | Choose the element tag used for generated text parts. |
| `charsClass` | Set a class for generated character elements. |
| `wordsClass` | Set a class for generated word elements. |
| `linesClass` | Set a class for generated line elements. |
| `position` | Configure the positioning mode. |
| `lineThreshold` | Configure the line-splitting threshold. |
| `wordDelimiter` | Set the delimiter used when splitting words. |
| `reduceWhiteSpace` | Configure whitespace reduction. |
| `absolute` | Enable or disable absolute positioning behavior. |
| `preserveSpaces` | Configure whether spaces are preserved. |
| `specialChars` | Define special characters for splitting. |
| `revert` / `autoRevert` | Configure automatic restoration of the split text. |
| `wordWrap` | Configure natural word wrapping. |
| `force3D` | Configure three-dimensional transforms for generated parts. |
| `id` / `data` | Provide optional metadata. |
| `autoKill` | Configure the related automatic cleanup behavior. |

Some settings affect the generated text structure, so test the result at the viewport sizes where the text will be displayed.

### Example: Animate a heading by words

1. Select a heading.
2. Enable **SpliteText**.
3. Set the SplitText selector to `self` if the selected heading is the intended target.
4. Set the SplitText `type` option to `words`.
5. Configure an animation entry to target `words`.
6. Set its From and To properties.
7. Preview the result.

When SplitText is enabled, the selector can refer to the generated parts using `chars`, `words`, or `lines`, depending on the configured split type.

## 10. Configure Scroll-Triggered Animations

The animation options include a `scrollTrigger` configuration. Timeline options also expose scroll-trigger settings for timelines.

Use scroll-triggered behavior when an animation should respond to the page's scroll position instead of relying only on normal playback timing.

Available settings include:

| Option | Purpose |
|---|---|
| `trigger` | Identify the element that triggers the animation. |
| `start` | Define the scroll position at which the trigger starts. |
| `end` | Define the scroll position at which the trigger ends. |
| `endTrigger` | Identify a separate element used to determine the ending position. |
| `scrub` | Link animation progress to scroll progress, optionally with smoothing. |
| `pin` | Pin a target while the scroll-triggered effect is active. |
| `pinSpacing` | Configure spacing associated with pinning. |
| `markers` | Display visual markers to help inspect trigger positions. |
| `toggleActions` | Configure playback actions when the trigger enters and leaves its active range. |
| `once` | Configure whether the trigger should run only once. |
| `horizontal` | Configure horizontal scroll behavior. |
| `snap` / `snapTo` | Configure snapping to progress positions. |
| `anticipatePin` | Configure pinning anticipation behavior. |
| `fastScrollEnd` | Configure behavior when the user scrolls quickly through the trigger. |
| `invalidateOnRefresh` | Configure whether animation values are recalculated on refresh. |
| `refreshPriority` | Configure the trigger's refresh priority. |
| `scroller` | Specify the scrolling container when it is not the default page scroller. |
| `toggleClass` | Configure a class to toggle around the trigger's active state. |

Advanced settings also expose marker styling and additional trigger behavior.

### Example: Animate a card as it enters the viewport

1. Create an animation for the card.
2. Configure its From and To properties.
3. Open the appropriate animation options section.
4. Configure `scrollTrigger`.
5. Set `trigger` to the intended element or selector.
6. Configure `start` and `end` for the desired scroll range.
7. Enable `markers` while testing if you need to inspect trigger positions.
8. Save and preview the page.

The trigger settings determine when the animation responds to scrolling. A valid From/To configuration is still needed to define the visual change.

## 11. Preview and Control a Motion

When a motion has animation entries, Motion Builder exposes playback controls.

| Control | Purpose |
|---|---|
| **Play** | Start the motion. |
| **Pause** | Pause playback. |
| **Resume** | Continue paused playback. |
| **Restart** | Restart playback. |
| **Kill** | Stop the motion and revert its animated changes. |
| **Reverse** | Play the motion in reverse. |

Use these controls to test the animation while configuring it. If you change the motion, save the changes and verify the result again.

## 12. Reuse a Motion with Instances

Motion instances let multiple elements reference a shared motion definition.

Use an instance when several elements should reuse the same motion instead of maintaining separate definitions.

### Create an instance

1. Select the element that should use an existing motion.
2. Open Motion Builder.
3. Use the motion selection control to choose the existing motion.
4. Choose **Create Instance**.
5. Preview the element to verify the result.

### Main motion versus instance

- **Main motion:** The shared motion definition.
- **Motion instance:** An element associated with the main motion.
- **Instance ID:** Identifies a specific instance.

The builder distinguishes editing the main definition from editing an instance. When the instance view indicates that the instance cannot be edited directly, use **Edite As Main** to edit the shared definition.

Changes to a shared definition can affect other elements that use it.

### Remove an instance

Use **Delete Instance** when an element should no longer use the shared motion. Removing an instance removes that element's association; it is different from deleting the main motion.

## 13. Clone, Upload, Download, and Delete Motions

Motion Builder includes controls for managing motion definitions.

### Clone

Use **Clone** to create an independent copy of an existing motion.

1. Select the element that should receive the new motion.
2. Choose an existing motion.
3. Use **Clone**.
4. Edit the copied motion's selectors, properties, and options.

Cloning creates a separate motion definition with new identifiers for the motion and its animation entries.

### Upload Motion

Use **Upload Motion** to import a motion from a JSON file.

1. Select the element that should receive the motion.
2. Open the motion management controls.
3. Choose **Upload Motion**.
4. Select a valid motion JSON file.
5. Follow the prompts if its identifier conflicts with an existing motion or the selected motion.

The imported file must contain a valid motion identifier and an animation list. If an identifier already exists, the import workflow asks how to handle the conflict.

### Download Motion

Use **Download Motion** to export the selected motion as a JSON file. The downloaded file can be used as a backup or imported into another project.

### Delete All Motion

The **Delete All Motion** control deletes the main motion definition and removes its associated instances across pages.

Before confirming, review which elements and pages depend on the motion. Deleting a shared motion is not the same as removing one instance, and changes on other pages may not be undoable.

## 14. Save and Verify

Motion definitions are stored as project data and are associated with the elements that use them.

After configuring a motion:

1. Review the selectors.
2. Verify the From and To properties.
3. Review From Options and To Options.
4. Check Repeat separately from the motion-level Loop switch.
5. Review timeline positions if Timeline mode is enabled.
6. Check SplitText and scroll-trigger settings if used.
7. Save and preview the affected page.
8. If the motion is shared, verify other elements and pages that use it.

## 15. Troubleshooting

### The motion does not run

- Confirm that the selected element has a motion.
- Verify that an animation entry contains the required properties.
- Check the Selector field.
- Use the playback controls to test the motion.
- Review timeline and scroll-trigger settings if enabled.

### Only one repeated item animates

- Confirm that the motion belongs to the element rendered inside the repeated content.
- Enable **Loop** for a motion used in a Looper or `v-for` context.
- Check the Selector field. Use `self` when the current repeated element is the intended target.
- Verify that the repeated content itself is configured correctly.

### The animation repeats when I did not expect it to

Check the animation's **Repeat** option and, if Timeline mode is enabled, the timeline's `repeat` option. The motion-level **Loop** switch serves a different purpose.

### The animation entries start at the wrong times

Enable Timeline mode if you need to coordinate the entries. Review each **Position Parameter** and the timeline's delay and timing settings.

### The wrong element animates

Check the Selector field. A selector that matches multiple elements may affect more than one target. When working with repeated content, verify the selector in the current item's context.

### SplitText does not produce the expected effect

- Confirm that **SpliteText** is enabled.
- Verify the SplitText selector.
- Check the configured `type`.
- Ensure the animation entry targets the intended generated parts, such as `chars`, `words`, or `lines`.

### The scroll-triggered animation starts at the wrong point

Review the trigger, start, and end settings. Enable markers while testing to inspect the trigger positions.

### Editing a motion affects other elements

Check whether those elements are instances of the same main motion. If you need an independent configuration, clone the motion instead of editing the shared definition.

### I want to remove the motion from one element only

Use **Delete Instance** if the element uses an instance. Do not delete the main motion unless you intend to remove the shared definition and its associated instances.

## Recommended Workflow

1. Select the element you want to animate.
2. Create a motion or select an existing one.
3. Add animation entries.
4. Configure each Selector, From, and To state.
5. Configure From Options and To Options.
6. Enable **Loop** only when the motion needs to work with repeated content.
7. Enable Timeline mode when entries need coordinated timing.
8. Configure SplitText or scroll-trigger behavior when needed.
9. Preview and save the motion.
10. Use instances for shared effects and clones for independent variations.

## Related Guides

- **Animation Builder:** Create native CSS keyframe animations.
- **Styling:** Configure visual properties.
- **Responsive Design:** Test animated elements at different viewport sizes.
- **Looper:** Configure repeated content.
- **Symbols:** Reuse supported design elements across a project.
````

## File: overview.md
````markdown
# Infinitely Studio — Overview

## What Is Infinitely Studio?

Infinitely Studio is a **visual website builder** that lets you design, build, and publish websites using a drag-and-drop editor — no coding required. It works as both a **desktop application**  and a **Progressive Web App (PWA)** in your browser, so you can build anywhere.

Under the hood, Infinitely Studio uses a powerful visual editing engine, local file storage, and background workers to deliver a fast, offline-capable, and fully-featured building experience.

---

## Supported Platforms

| Platform | How to Access |
|---|---|
| **Desktop App** | Download and install the Electron application for Windows, macOS, or Linux. |
| **Web App (PWA)** | Open Infinitely Studio in any modern browser. Install it as a PWA for an app-like experience. |

Both platforms share the same features and editing experience.

---

## Two Project Types

Infinitely Studio supports two ways of working:

### Normal Project

A fully local project. Everything — pages, assets, styles, scripts, fonts, and settings — is stored on your device.

- Create pages visually.
- Add animations, interactions, and custom code.
- Export your site as a ZIP file.
- Share your project via a temporary link.
- Sync with Dropbox for backup and collaboration.

### WordPress Project

Connect Infinitely Studio to a WordPress site and use it as your visual editor on top of WordPress.

- Connect using your WordPress site URL and credentials.
- Edit WordPress pages and posts visually.
- Publish changes directly back to WordPress.
- Sync reusable components (Symbols, Templates, Blocks) with your WordPress site.
- Use WordPress data (posts, taxonomies, meta fields) as dynamic content.

---

## Core Capabilities

### Visual Drag-and-Drop Editor

Build pages by dragging components onto the canvas. Resize, rearrange, and style everything visually. No HTML or CSS knowledge is required.

### Pages

Create and manage multiple pages within a single project. Each page can have its own layout, styles, SEO metadata, and scripts.

### Symbols

Create reusable components. Place a Symbol on any page, and update it once to change it everywhere.

### Templates & Blocks

Save sections or full layouts as Templates. Use Blocks for smaller, reusable pieces of content. Both can be shared across pages and synced with WordPress.

### Motions & Animations

Add scroll-triggered and event-driven animations powered by GSAP. Control timing, easing, targets, and scroll positions visually.

### Interactions

Attach interactive behaviors to elements — click handlers, hover effects, enter/leave view events, and more — without writing JavaScript.

### Themes

Define color palettes and design tokens as Themes. Switch between themes and modes (e.g., light/dark) across your entire project.

### Fonts

Use Google Fonts or upload custom font files. Fonts are managed per project and applied through the visual editor.

### Libraries

Add external JavaScript or CSS libraries to your project. Choose whether they load in the header or footer, and whether they come from a CDN or are stored locally.

### Custom Code

For advanced users, Infinitely Studio provides:

- **Code Manager** — edit project-level JavaScript and CSS directly.
- **CSS Editor** — write custom CSS beyond what visual controls offer.
- **REST API Models** — configure external API integrations.

### SEO & Page Settings

Each page includes a **Helmet** panel for setting:

- Page title
- Meta description
- Open Graph tags
- Canonical URL
- Template type (for WordPress)
- Preview post selection

### Preview

See your site as end users will see it. Preview supports two save states:

- **Before Save** — see your latest unsaved edits.
- **Saved** — see the last saved version.

### Responsive Design

Switch between desktop, tablet, and mobile viewports while editing. Styles adapt per breakpoint.

### AI Builder

Infinitely Studio includes an **AI Builder** panel for chat and builder workflows. In Builder mode, the AI can read your project through tools and propose validated canvas/CSS/JS changes for review. For visual UI work, it should follow a strong design bar (clear hierarchy, type scale, spacing rhythm, restrained palette, responsive layout, accessible states, purposeful motion) and avoid generic AI-template clichés. Built-in skills include `stunning-ui`, `human-crafted-design`, and `frontend-design`.

AI changes are applied as small, validated proposals. The AI should not clear a page or stylesheet and rewrite it as one large streamed replacement; long tasks continue as incremental patches.

### MCP Server & Extensions

The desktop app can run a local, token-protected MCP server and expose copyable local/public links from the workspace **MCP** panel. Advanced users can add features by JS file:

- **MCP tool:** `mcp/extensions/<name>.mjs` exporting `spec` with `run(args, ctx)`.
- **Infinitely AI tool:** `src/ai/extensions/<name>.js` using `registerTool(...)`.
- **AI skill:** `src/ai/extensions/skills/<name>.md`.

Use `inf_extension_scaffold`, edit the generated file, restart, and verify with `inf_extension_list`. MCP never executes code passed as a tool argument. The exposed tools operate only on the active Infinitely project (pages, libraries, assets, project data, and WordPress REST for WordPress projects) — there are no tools for reading or writing your computer's files, running terminal commands, or searching your disk. Validation tools such as a page health scan and a project-wide CSS audit let agents check every page and transform legacy custom CSS into utility classes before writing.

---

## How Your Project Is Stored

Infinitely Studio uses a secure, built-in system called **Infinitely Storage** to keep your work safe, fast, and organized. 

| Storage Category | What It Holds |
|---|---|
| **Project Data** | Your site structure, pages, reusable symbols, animations, interactions, themes, AI chats, and project settings. |
| **Project Files** | Your actual design assets — HTML pages, CSS stylesheets, JavaScript files, uploaded images, custom fonts, and external libraries. |

### 🔒 Privacy First
Everything is stored **100% locally** on your device via Infinitely Storage. No data ever leaves your machine or touches external servers unless you explicitly choose to:
- Publish to a connected WordPress site.
- Export your project as a file.
- Sync your project to a cloud service like Dropbox.

---

## General Workflow

1. **Create a project** — choose Normal or WordPress.
2. **Add pages** — create one or more pages.
3. **Design visually** — drag components, adjust styles, set responsive behavior.
4. **Add content** — text, images, videos, embeds, dynamic data.
5. **Enhance** — add animations, interactions, themes, fonts, libraries.
6. **Preview** — check your work in a real browser preview.
7. **Save** — save your progress at any time.
8. **Publish or Export** — publish to WordPress, export as ZIP, or share a link.

---

## What You Can Build

- Landing pages
- Marketing sites
- Portfolios
- Blog layouts (with WordPress)
- E-commerce page layouts (with WordPress/WooCommerce)
- Dynamic content-driven sites
- Animated, interactive experiences
- Multi-page websites

---

## Key Concepts at a Glance

| Term | Meaning |
|---|---|
| **Workspace** | The project list screen where you create, open, and manage projects. |
| **Canvas** | The visual editing area where you build your page. |
| **Symbol** | A reusable component that updates everywhere it is used. |
| **Template** | A saved layout or section you can insert into any page. |
| **Block** | A smaller reusable piece of content. |
| **Motion** | A GSAP-powered animation attached to elements. |
| **Interaction** | An event-driven behavior (click, hover, scroll, etc.). |
| **Theme** | A set of design tokens (colors, variables) applied globally. |
| **Helmet** | SEO and metadata settings for a page. |


---

## Next Steps

- [Getting Started](./getting-started.md)
- [Workspace & Project Management](./workspace.md)
- [The Editor Interface](./editor-interface.md)
- [Building Pages](./building-pages.md)
- [Symbols, Templates & Blocks](./symbols-templates-blocks.md)
- [Animations & Interactions](./animations-interactions.md)
- [WordPress Integration](./wordpress-integration.md)
- [Publishing & Exporting](./publishing-exporting.md)
````

## File: pages.md
````markdown
# Pages

The **Pages** manager lets you manage pages in a normal Infinitely Studio project or manage supported WordPress entries in WordPress mode.

It provides controls for searching, creating, configuring, downloading, uploading, and deleting entries. The available controls and settings depend on the active mode and the type of entry you select.

## 1. Open Pages

1. Open your project in Infinitely Studio.
2. Open the **Pages** manager from the editor.
3. Browse the available pages or WordPress entries.
4. Use the search field to find an entry.
5. Use the actions displayed on an entry to manage it.

In normal mode, the manager lists pages belonging to the project.

In WordPress mode, it lists supported WordPress entries and displays each entry's content type beside its name.

Each entry provides three main actions:

- **Delete:** Remove the entry, subject to deletion restrictions.
- **Settings:** Open the entry's metadata and related settings.
- **Download page:** Download the entry as a JSON file.

The manager also provides an upload control for importing JSON files. Normal mode additionally provides a page creation field and button.

## 2. Create a page

The **Page Name** field is available in normal mode.

1. Open **Pages**.
2. Enter a name in the **Page Name** field.
3. Click the create button, identified by the **Create page** tooltip, or press Enter while the field is focused.
4. Wait for the success notification.

Infinitely Studio converts the name to lowercase, creates the page's initial data, and prepares its associated HTML, CSS, and JavaScript files.

### Example: Create an About page

Enter:

```text
about
```

Create the page. It will appear in the project as `about`.

You can then select and build its content in the editor.

### Naming pages

Use short, descriptive names that are easy to recognize.

Examples:

- `about`
- `contact`
- `services`
- `pricing`
- `blog`

The entered name is trimmed and converted to lowercase when creating a normal-mode page. Keep names consistent to make pages easier to find and manage.

### Create WordPress content

In WordPress mode, the same creation control opens the WordPress creation workflow rather than creating a normal local page.

Use that workflow to create the appropriate WordPress entry.

## 3. Find entries with Search

The Pages manager includes a search field.

### Normal mode

Search uses page names.

For example, searching for `about` helps locate a page named `about`.

### WordPress mode

Search can match these entry fields:

- Name
- ID
- Title
- Slug

Use search to find a specific WordPress entry when the project contains many posts, pages, or templates.

## 4. Open entry Settings

Each entry has a **Settings** action.

1. Find the entry in the Pages manager.
2. Click its settings icon.
3. Review the settings available for that entry.
4. Change the required fields.
5. Click **Save Helmet** to save your changes.

The settings panel adapts to normal and WordPress modes. In WordPress mode, some controls also depend on whether the selected entry is a regular entry or a template.

The following sections explain every field and conditional option present in the settings panel.

## 5. Page and Post Title

The title field is labeled **Page Title** in normal mode and **Post Title** in WordPress mode.

It updates the title stored in the entry's settings.

Example:

```text
About Us | Infinitely Studio
```

Use a clear title that describes the page or content.

## 6. Author

The **Author** field stores the author metadata associated with the entry's settings.

Example:

```text
Infinitely Studio
```

Enter the author value you want associated with the page or post metadata.

## 7. Site Icon and Featured Image

The image control changes according to the active mode.

### Normal mode: Site Icon

The panel displays **Site Icon**.

1. Click the image preview.
2. Select an image file.
3. Wait for the preview to update.
4. Save the settings.

The selected image is stored in the page's helmet settings as its icon. The current implementation also writes the selected image to the project's `logo.png` file, so treat this control carefully if your project uses a shared logo.

### WordPress mode: Featured Image

The panel displays **Featured Image** instead.

1. Click the image preview.
2. Select an image file.
3. Review the updated preview.
4. Save the settings.

In WordPress mode, the selected image is saved through the WordPress entry's helmet update workflow as its logo/image value.

**Important:** The labels differ by mode: **Site Icon** in normal mode and **Featured Image** in WordPress mode.

## 8. Description

The **Description** field accepts text describing the page or post.

Example:

```text
Learn about Infinitely Studio and our approach to website building.
```

Enter the description you want stored in the entry's metadata, then save the settings.

## 9. Keywords

The **Keywords** field accepts a text value containing keywords.

Example:

```text
website builder, visual editor, web design
```

Enter the desired value and save it with the other settings.

## 10. WordPress Template option

The **Template** selector is available in WordPress mode when the selected entry is **not itself a template**.

This option lets you select a template for the current WordPress entry.

### How to assign a template

1. Open **Pages** in WordPress mode.
2. Find the WordPress entry you want to configure.
3. Open its **Settings**.
4. Locate the **Template** selector.
5. Choose a template from the available options.
6. Click **Save Helmet**.

The selector's options are loaded from WordPress entries of the `inf_template` content type. The choices are presented using their slugs.

For example, if your available template slugs include:

```text
default
single-product
landing-page
```

you can select the appropriate available template for the current entry.

The exact choices depend on the templates available in your connected WordPress project.

### When the Template selector is hidden

The selector is hidden when the selected WordPress entry is itself recognized as a template.

In that case, the settings panel shows **Post for template preview** instead.

## 11. WordPress: Post for template preview

When the selected WordPress entry is a template, the settings panel displays **Post for template preview**.

This option lets you choose a compatible WordPress entry to preview with the template.

### How to select a preview post

1. Open **Pages** in WordPress mode.
2. Find the template entry.
3. Open its **Settings**.
4. Locate **Post for template preview**.
5. Choose an available post from the selector.
6. Click **Save Helmet**.

The selector displays matching post slugs. The available posts are filtered using the template association stored in their metadata: the post must not itself be a template and its `inf_template_type` metadata must match the current template's name, ignoring letter case.

If no posts match that association, the selector may have no available choices.

### Template assignment versus template preview

These options serve different purposes:

| Option | Appears when | Purpose |
|---|---|---|
| **Template** | The selected WordPress entry is not a template | Assign a template to the entry |
| **Post for template preview** | The selected WordPress entry is a template | Choose a compatible post to preview with that template |

Do not confuse selecting a template for a post with selecting a post for a template preview.

## 12. Custom Meta Tags

The **Custom Meta Tags** field provides an HTML code editor for entering custom meta-tag markup.

Example:

```html
<meta name="theme-color" content="#020617">
<meta name="author" content="Infinitely Studio">
```

Enter valid HTML markup appropriate for your project.

This editor is available in both normal and WordPress modes.

### Adding a robots meta tag

The current settings panel does not display a separate **Robots** input, even though a `robots` property exists in the page metadata types.

If you need to specify a robots meta tag, you can add it through **Custom Meta Tags**, for example:

```html
<meta name="robots" content="noindex, nofollow">
```

Use the appropriate directive for your intended indexing behavior, and avoid adding conflicting duplicate meta tags.

## 13. Save settings

After editing the settings:

1. Review your changes.
2. Click **Save Helmet**.
3. Wait for the success notification.

The save button is disabled when there are no unsaved changes. In WordPress mode, it is also disabled while the relevant entry settings are loading, refetching, or being saved.

The save operation differs by mode:

- **Normal mode:** Saves the entry's helmet metadata to the project and updates the relevant page preview.
- **WordPress mode:** Sends the updated helmet settings through the WordPress integration for the selected entry.

A successful save displays a confirmation notification.

## 14. Download a page or WordPress entry

Each entry has a **Download page** action.

### Normal mode

Downloading a page creates a JSON file containing the page data and its associated HTML, CSS, and JavaScript content.

To download a page:

1. Open **Pages**.
2. Find the page.
3. Click **Download page**.
4. Save the generated JSON file.

The file is named after the page, for example:

```text
about.json
```

This format is useful for backing up a page or transferring it to another compatible Infinitely Studio project.

### WordPress mode

Downloading a WordPress entry creates a JSON file containing the selected entry's data.

The filename is based on the entry's name.

A downloaded WordPress entry is not the same as a full project export.

## 15. Upload pages and WordPress entries

The **Upload pages** control accepts multiple JSON files.

The import process differs by mode.

### Upload in normal mode

Normal-mode imports expect files in Infinitely Studio's downloaded-page format.

1. Download a page from a compatible project, or use an existing compatible page JSON file.
2. Open the destination project's **Pages** manager.
3. Click **Upload pages**.
4. Select one or more `.json` files.
5. If an existing page is eligible for replacement, review the overwrite confirmation.
6. Wait for the completion notification.

The importer checks for required data, including the download marker, page name, and page paths. It restores the page's associated HTML, CSS, and JavaScript content.

If an imported page already exists and its paths match the expected page-file naming pattern, Infinitely Studio asks whether you want to overwrite it.

**Important:** Use files produced by the compatible page-download workflow. A JSON file containing arbitrary data is not necessarily a valid page import.

### Upload in WordPress mode

In WordPress mode, selected JSON files are converted into WordPress entry data.

The import workflow uses these values from each file:

- `type` as the WordPress post type
- `title` as the post title
- `content` as the post content
- `name` as the post slug
- `meta` as the associated metadata

The import operation sets the new entry's post status to `publish`.

To upload:

1. Open **Pages** in WordPress mode.
2. Click **Upload pages**.
3. Select the JSON files.
4. Wait for the import result.

Use JSON files containing the expected entry structure. Unlike normal-mode page imports, WordPress-mode uploads use the entry's fields to construct WordPress post data.

## 16. Delete a page or WordPress entry

Each entry has a delete action.

1. Open **Pages**.
2. Locate the entry.
3. Click its delete icon.
4. Review the confirmation prompt.
5. Confirm only if you want to proceed.

### Normal-mode restriction

The `index` page cannot be deleted through the Pages manager. The check is case-insensitive, so names such as `Index` are also protected.

For other pages, deletion removes the page data and its associated HTML, CSS, and JavaScript files.

### WordPress-mode restriction

The currently edited WordPress entry cannot be deleted through this manager.

If you attempt to delete it, Infinitely Studio displays an error notification. Select another entry for editing before trying to delete the original one.

Other WordPress entries are deleted through the WordPress integration.

**Important:** Download important entries before deleting them if you need a backup. Review the confirmation prompt before proceeding.

## 17. Normal mode and WordPress mode

| Capability | Normal mode | WordPress mode |
|---|---|---|
| List entries | Project pages | Supported WordPress entries, including their content types |
| Search | Page names | Name, ID, title, and slug |
| Create | Creates a local project page | Opens the WordPress creation workflow |
| Title | Page Title | Post Title |
| Author | Available | Available |
| Image control | Site Icon | Featured Image |
| Description | Available | Available |
| Keywords | Available | Available |
| Template selector | Not displayed | Displayed for non-template entries |
| Template preview selector | Not displayed | Displayed for template entries |
| Custom Meta Tags | Available | Available |
| Download | JSON containing page data and HTML, CSS, and JavaScript | JSON containing the selected entry's data |
| Upload | Imports compatible Infinitely Studio page JSON | Converts JSON fields into WordPress entry data |
| Delete restriction | Cannot delete `index` | Cannot delete the currently edited entry |

## 18. Troubleshooting

**I cannot create a normal-mode page.**

Make sure the Page Name field is not empty. Wait for the operation to finish and check for a success or error notification.

**The WordPress Template selector is missing.**

The Template selector is shown only for WordPress entries that are not themselves templates. If the selected entry is a template, the panel displays **Post for template preview** instead.

**The Post for template preview selector has no choices.**

The available posts are filtered by their `inf_template_type` metadata and the current template's name. Check that compatible entries exist and have the expected association.

**My WordPress entry does not use the template I selected.**

Reopen the entry's settings, check the Template selection, save the settings, and verify that the connected WordPress workflow has applied the intended configuration.

**An uploaded normal-mode page is rejected.**

Confirm that the file was exported through the compatible page-download workflow and includes the required page name, download marker, and paths.

**A page already exists during import.**

Review the overwrite prompt carefully. Cancel if you want to keep the existing page unchanged.

**I cannot delete the index page.**

This is intentional protection for the normal project's `index` page.

**I cannot delete a WordPress entry.**

The manager prevents deletion of the currently edited WordPress entry. Switch to another entry before deleting it.

**My metadata changes are not saved.**

Make sure the settings have unsaved changes, click **Save Helmet**, and wait for the success notification. In WordPress mode, also check that the entry has finished loading and the save operation has completed.

## Recommended workflow

For a normal project:

1. Create the required pages.
2. Build each page in the editor.
3. Configure its title, author, icon, description, keywords, and custom meta tags.
4. Download important pages as backups.
5. Upload compatible page JSON files when transferring content.
6. Review the confirmation prompt before deleting a page.

For WordPress projects:

1. Use the Pages manager to find the relevant entry.
2. Open its settings and review the metadata.
3. Assign a template to a regular entry when the Template selector is available.
4. Open a template entry's settings and select a compatible preview post when needed.
5. Save the settings and verify the result.
6. Download important entries before replacing or deleting them.

## Related features

- **Workspace:** Open and manage projects.
- **Styling:** Configure page and element appearance.
- **Responsive Design:** Adjust layouts for different viewport sizes.
- **Media:** Add images and other media to pages.
- **Templates:** Manage reusable page and layout designs.
- **Symbols:** Reuse shared components across pages.
- **Export and Publish:** Export project output or publish the website.
````

## File: project-settings.md
````markdown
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
````

## File: responsive-design.md
````markdown
# Responsive Design

Responsive Design in Infinitely Studio lets you preview your page at different viewport sizes and adjust styling for desktop, tablet, mobile, and custom widths.

Use responsive controls to check how your layout behaves at different sizes, identify styling rules for specific viewport ranges, and make adjustments where needed.

## 1. Open Responsive Design controls

1. Open your project in Infinitely Studio.
2. Open the page you want to edit.
3. Find the device controls in the top toolbar above the canvas.
4. Select a device size to preview your page.
5. To change responsive styles, select an element and open the **Styling** panel.

The device controls include Desktop, Tablet, and Mobile, along with custom viewport dimensions.

## 2. Preview Desktop, Tablet, and Mobile

Infinitely Studio provides three standard device presets.

| Device | Default width configuration | Purpose |
|---|---|---|
| Desktop | Uses the default desktop canvas width | Review the main desktop layout |
| Tablet | 900px | Review the layout at a tablet-sized viewport |
| Mobile | 480px | Review the layout at a mobile-sized viewport |

These values configure the editor's device previews and responsive styling behavior. They are starting points, not a guarantee that a design will fit every physical device.

### Switch between device sizes

1. Click the **Desktop**, **Tablet**, or **Mobile** control.
2. Inspect the page on the canvas.
3. Select individual elements to examine their layout and styling.
4. Switch to another device and repeat the inspection.
5. Adjust the styles that need to change at narrower or wider widths.

**Example:** A three-column product section looks good on desktop but feels cramped on mobile. Preview the Mobile device, select the section, and adjust its layout and spacing through the Styling panel.

## 3. Set a custom viewport size

The top toolbar includes **Width** and **Height** inputs for custom device dimensions.

To configure a custom viewport:

1. Enter the desired width in the **Width** field.
2. Enter the desired height in the **Height** field if needed.
3. Inspect the page at the resulting dimensions.
4. Select the element you want to adjust and open the Styling panel.

Infinitely Studio creates a custom device for the entered dimensions and switches the canvas to that device.

If you enter a new width or height, the custom device is updated to reflect the new dimensions.

### Example: Test a narrow mobile layout

Try a width of `375` and a height of `812` to inspect a narrow mobile viewport.

Check the following:

- Whether headings wrap correctly.
- Whether buttons fit without overflowing.
- Whether images stay within their containers.
- Whether navigation and columns remain usable.
- Whether sections have appropriate spacing.

These dimensions are an example test size, not a required device preset.

## 4. Understand responsive styling rules

Responsive styling rules let you apply CSS properties within a particular viewport range instead of applying every change universally.

Infinitely Studio provides a **Media** control in the top toolbar. Its available conditions include:

- `max-width`
- `min-width`

The selected device and media condition help determine which responsive styling rule is being edited.

### Max-width

A `max-width` condition targets a viewport at or below a specified width.

For example, a rule using `max-width: 480px` is intended for narrow viewports up to that width.

Use this approach when an element needs a different appearance on smaller screens.

**Example:** Reduce a section's padding on mobile.

1. Select the Mobile device.
2. Set the media condition to `max-width`.
3. Select the section.
4. Open **Styling**.
5. Adjust the section's padding for the mobile layout.
6. Switch back to Desktop and check the result.

### Min-width

A `min-width` condition targets a viewport at or above a specified width.

For example, a rule using `min-width: 768px` is intended for viewports at least that wide.

Use this approach when a layout or visual adjustment should apply to larger viewports.

**Example:** Apply a wider layout to a content section on larger screens while keeping the narrow-screen layout simpler.

1. Select the relevant device or viewport.
2. Set the media condition to `min-width`.
3. Select the content section.
4. Adjust the required styling properties.
5. Test the result at widths below and above the chosen threshold.

**Important:** The `min-width` or `max-width` condition alone does not define a breakpoint. The width associated with the responsive rule determines the threshold.

## 5. Choose the correct media condition

Use the condition that matches the behavior you want.

| Goal | Suitable condition |
|---|---|
| Change a layout at or below a width | `max-width` |
| Change a layout at or above a width | `min-width` |
| Keep the default desktop styling | Use the Desktop device and its default condition |

For example, if a section should have less padding on smaller screens, a `max-width` rule is a natural choice. If a layout should become wider after a certain threshold, a `min-width` rule may be more appropriate.

Review the current media condition before editing responsive styles so that you do not unintentionally change the wrong rule.

## 6. Identify existing responsive rules

Infinitely Studio can indicate when styling rules exist for different device sizes.

When you select an element, the device controls can show indicators for device categories that have detected styling rules. Additional detected media rules can appear in the toolbar's options menu.

To inspect an existing responsive rule:

1. Select the relevant element.
2. Review the device indicators.
3. Switch to the appropriate device or select a detected custom media rule.
4. Check the styling rule displayed at the top of the Styling panel.
5. Edit the properties only after confirming which rule is active.

The Styling panel may display the selector and media condition associated with the current rule. Use that information to distinguish default styles from responsive styles.

## 7. Practical responsive design examples

### Example A: Reduce section padding on mobile

**Goal:** Keep generous spacing on desktop and reduce it on narrow screens.

1. Select the section.
2. Set up the mobile responsive context using the Mobile device and `max-width`.
3. Open **Styling → Layout**.
4. Adjust the padding values.
5. Switch to Desktop and confirm that the desktop appearance remains correct.

### Example B: Adjust heading size

**Goal:** Prevent a large heading from taking up too much space on mobile.

1. Select the heading.
2. Switch to the mobile responsive context.
3. Open **Styling → Typography**.
4. Adjust the font size and line height.
5. Check the heading at multiple viewport widths.

### Example C: Prevent image overflow

**Goal:** Keep an image inside its container on narrow screens.

1. Select the image.
2. Switch to the relevant device size.
3. Open **Styling → Layout**.
4. Review the width and maximum width.
5. If needed, use **Styling → Others** to adjust the supported **Object Fit** property.
6. Check the image at desktop and mobile widths.

### Example D: Test a custom breakpoint

**Goal:** Find a suitable width for a layout change.

1. Enter a custom width in the toolbar.
2. Inspect the layout at that width.
3. Gradually change the width to locate where the design begins to break.
4. Choose an appropriate `min-width` or `max-width` condition.
5. Adjust the styling rule and test above and below the threshold.

## 8. Troubleshooting

### My responsive changes also affect Desktop

Check the active device, media condition, and styling rule displayed in the Styling panel. You may be editing a default rule instead of a responsive rule.

### My responsive changes do not appear

Confirm that the correct device is selected and that the media condition and threshold match the viewport you are testing.

### I cannot find a custom media rule

Select the element associated with the rule and inspect the device indicators and detected-media options in the toolbar. The available custom rules depend on the styling rules present in the project.

### The layout looks correct on the standard Mobile preset but breaks on another phone size

The standard Mobile preset is only a starting point. Enter a custom width and test the layout at the narrower or wider dimensions that cause the problem.

### My custom device dimensions are incorrect

Check the Width and Height inputs in the toolbar. Enter the desired dimensions and inspect the canvas again.

### I do not know which rule I am editing

Select the element and inspect the current rule information at the top of the Styling panel. Check its selector and media condition before making changes.

## 9. Recommended workflow

For each page, follow this process:

1. Build the initial layout at the default Desktop size.
2. Switch to Tablet and identify layout or spacing problems.
3. Switch to Mobile and review text, images, buttons, and navigation.
4. Use custom viewport sizes to test layouts around problematic widths.
5. Use the Media control to work with the appropriate responsive conditions.
6. Review the active rule before changing styles.
7. Test the page at all relevant device sizes before considering the layout finished.

Responsive design is an iterative process. Test the actual layout at multiple widths rather than relying exclusively on the standard device presets.

## Related features

- **Styling:** Adjust layout, typography, dimensions, and other visual properties.
- **Traits:** Configure element-specific properties and behavior.
- **Global Traits:** Configure supported shared element controls.
````

## File: rest-api-models.md
````markdown
# REST API Models

**REST API Models** let you configure HTTP requests and keep their JSON responses in your Infinitely Studio project. Each model has a name, a variable name, a request URL, a method, and its response data.

You can use the model variables in supported code-editor contexts, including JavaScript expressions used by the editor's directives.

## 1. Open REST API Models

1. Open your project in Infinitely Studio.
2. Open the editor's main sidebar.
3. Select **REST API Models**.
4. Create a model or select an existing one to inspect its configuration and response.

## 2. Create a REST API Model

Each model has the following fields:

- **Name:** A readable name to identify the model in the manager.
- **Variable Name:** The JavaScript variable name used to reference the model's response in supported code contexts.
- **URL:** The endpoint to request.
- **Method:** The HTTP request method.
- **Headers:** Optional request headers.
- **Body:** Optional request body, depending on the method.
- **Response:** The JSON data returned by the endpoint. Infinitely Studio fetches and stores this response when the model is created or imported if a response is not already present.

For example, imagine you want to retrieve a list of posts from an endpoint that returns JSON:

```json
[
  {
    "title": "Getting Started",
    "content": "Learn the basics."
  },
  {
    "title": "Working with Projects",
    "content": "Organize your work."
  }
]
```

You could configure a model like this:

| Field | Example |
|---|---|
| Name | Posts |
| Variable Name | `posts` |
| URL | `https://example.com/api/posts` |
| Method | `GET` |

Use a real endpoint that returns JSON when configuring your own model. The example domain above is illustrative.

## 3. Understanding the response data

The response is important because it contains the actual data returned by the request. The variable name gives supported code contexts a way to refer to that data.

For the example above, the model variable is `posts`. In a supported JavaScript code-editor context, you can access the first post's title with:

```js
posts[0].title
```

You can access its content with:

```js
posts[0].content
```

And you can access the second post's title with:

```js
posts[1].title
```

These expressions assume the response is an array of objects with the properties shown in the example. Your property names and access pattern must match the JSON returned by your own endpoint.

**Important:** The Variable Name is `posts`, not `$posts`. Use the model's configured variable name in the supported code-editor context. Do not add `$` merely because an older feature used that prefix.

## 4. Request methods, headers, and body

Choose the request method appropriate for your endpoint.

- **GET:** Retrieve data from an endpoint.
- **Other supported methods:** Choose the method required by your API. Methods that send data may also require headers or a request body.

Headers can be used for values required by the endpoint, such as an authorization header or a content type.

For example, an endpoint might require a JSON content type:

```json
{
  "Content-Type": "application/json"
}
```

Only add headers that your endpoint actually requires. Follow the API's documentation for authentication and request-body formatting.

## 5. Using REST API Model variables in code

The code editor can make REST API Model variables available in its JavaScript context when the relevant context option is enabled.

For example, with a model whose Variable Name is `posts`, a JavaScript expression can read its first item's title:

```js
posts[0].title
```

A directive that accepts a JavaScript expression can use a model variable when its editor context is configured to allow REST API Model variables. The exact expression depends on the directive and the data returned by the endpoint.

Do not assume every input, code field, or editor feature automatically has access to model variables. Availability depends on the context enabled for that field.

## 6. REST API Models and the Looper

REST API Models are also connected to the Looper functionality. The Looper can use a URL and optional headers to fetch JSON data and associate the resulting data with a model.

When configuring a loop, ensure the endpoint returns the collection your design needs. The data structure determines which properties are available to the elements inside the loop.

For example, if the endpoint returns an array of posts, each item might contain `title` and `content`. Those properties can be used according to the loop's supported data-binding and directive configuration.

See **Looper** for instructions on configuring loop URLs, headers, names, and child elements.

## 7. Import and export a model

REST API Models can be exported as JSON files and imported again.

### Export

1. Open **REST API Models**.
2. Select the model.
3. Use its export option to save the model as a JSON file.

The exported data includes the model configuration and its parsed response, along with the `rest-model` type marker.

### Import

1. Open **REST API Models**.
2. Choose the model import option.
3. Select a previously exported model JSON file.

Infinitely Studio validates that the file has the expected `rest-model` type marker. When importing a model without an existing response, the editor attempts to fetch its response from the configured endpoint.

Imported models still depend on the endpoint being reachable and returning valid JSON.

## 8. Delete a model

1. Open **REST API Models**.
2. Find the model you want to remove.
3. Use the model's delete action.

Before deleting a model, check whether your code or Looper configuration depends on its variable name or data. Removing a model can leave those references without the data they expect.

## 9. Troubleshooting

**The model has no response**

- Check that the URL is correct.
- Verify that the endpoint is reachable.
- Check whether the endpoint requires headers or a request body.
- Ensure the endpoint returns valid JSON.

**The request fails while offline**

The editor checks connectivity before fetching model responses. Create or refresh the response while online.

**A property evaluates to an unexpected value**

Inspect the actual JSON response. Make sure the property exists and that the response has the structure your expression expects. For example, `posts[0].title` requires an array whose first object contains a `title` property.

**The variable is unavailable in a code field**

Check whether that field enables REST API Model context. Not every code editor field enables it automatically.

**The endpoint changes but the stored response does not**

The model-fetching code skips a model when it already has a response. If you need fresh data, verify the model's current response and the refresh behavior available in your workflow.

## Recommended workflow

1. Configure the model's name, variable name, URL, and method.
2. Add the headers or body required by the endpoint.
3. Confirm that the response contains the expected JSON structure.
4. Use the configured variable name in a supported code-editor context.
5. Test the relevant directives or Looper configuration with the actual response data.
6. Export the model if you need to reuse its configuration in another project.
````

## File: styling.md
````markdown
# Styling

The **Styling** panel lets you control the appearance and layout of elements on your page. You can adjust dimensions, spacing, typography, colors, borders, backgrounds, positioning, filters, transforms, animations, and other visual properties.

Styling is applied to the selected element through its CSS rules. You can also work with classes and element states, copy styles, and paste styles onto another element.

## 1. Open the Styling panel

1. Open your page in Infinitely Studio.
2. Select the element you want to style on the canvas.
3. Open the **Styling** panel from the element editor's toolbar.
4. Expand a styling category to find the property you want to change.
5. Change a value and check the result on the canvas.

**Important:** Select an element before editing its styles. If no element is selected, the panel displays **Select element to style**.

## 2. Styling categories

The Styling panel organizes properties into categories so you can find the relevant controls more easily.

### Layout

Use Layout to control an element's dimensions, spacing, positioning, and layout behavior.

| Property | What it controls |
|---|---|
| Width and Height | The element's width and height |
| Min Width and Min Height | The minimum dimensions |
| Max Width and Max Height | The maximum dimensions |
| Aspect Ratio | The relationship between width and height |
| Overflow | How content behaves when it exceeds the element's boundaries |
| Z Index | The element's stacking order |
| Padding | Space inside the element's boundaries |
| Margin | Space outside the element's boundaries |
| Position | The element's positioning behavior |
| Top, Right, Bottom, Left | Position offsets |
| Display and Layout Controls | Display mode, alignment, direction, wrapping, gaps, and related flex or grid properties |

**Example: Create a centered content container**

1. Select the container.
2. Open **Layout**.
3. Set **Width** to `100%`.
4. Set **Max Width** to `1200px`.
5. Adjust the left and right margins or use the available layout alignment controls to center the content.
6. Add padding to provide space around its contents.

### Typography

Use Typography to control how text appears.

| Property | What it controls |
|---|---|
| Font | The font family |
| Weight | The thickness of the text |
| Color | The text color |
| Size | The font size |
| Spacing | The spacing between letters |
| Line Height | The distance between lines |
| Transform | Uppercase, lowercase, capitalization, or normal text |
| Align | Text alignment |
| Decoration Line | Underline, line-through, and other supported decoration lines |
| Decoration Style and Thickness | The appearance and thickness of text decoration |
| Overflow | How overflowing text is displayed |
| Word Breaking and Word Wrap | How long words wrap or break |
| Word Spacing | The spacing between words |
| White Space | How whitespace and line breaks are handled |
| Writing Mode | The direction in which text is laid out |

**Example: Style a heading**

1. Select a heading.
2. Open **Typography**.
3. Choose a font and set its weight.
4. Set the font size, text color, and line height.
5. Choose the text alignment you want.

### Border

Use Border to style an element's outline and corners.

| Property | What it controls |
|---|---|
| Border Width | The thickness of the border |
| Border Color | The border color |
| Border Style | The border's appearance |
| Border Radius | The roundness of the corners |

The border controls support individual sides or corners where applicable.

**Example: Create a rounded card**

1. Select the card.
2. Open **Border**.
3. Set the border width and color.
4. Choose a border style.
5. Increase the border radius to round the corners.

### Background

Use Background to change an element's background appearance.

| Property | What it controls |
|---|---|
| Color | The background color |
| Image | The background image |
| Position X and Position Y | The image's horizontal and vertical position |
| Repeat | Whether the image repeats |
| Size | How the image is sized |
| Attachment | How the background image behaves relative to scrolling |
| Gradient | A gradient background |
| Clip | The area in which the background is painted |
| Origin | The background positioning area |
| Blend Mode | How the background layers blend |

**Example: Add a background image**

1. Select a section or container.
2. Open **Background**.
3. Choose a background image.
4. Adjust its position, repeat, and size.
5. Change the background color or add a gradient if needed.

### Backdrop

Use Backdrop to configure backdrop filters, which affect the content behind an element.

The **Add Filter** control lets you add supported filter functions and configure their values.

**Example:** Add a blur filter to a translucent overlay to soften the content visible behind it.

### Filters

Use Filters to configure visual effects on an element itself.

The **Add Filter** control lets you add supported filter functions and adjust their values.

**Example:** Add a blur filter to an image or adjust a supported filter value to change its appearance.

Backdrop filters and regular filters affect different content: backdrop filters affect what is behind the element, while regular filters affect the element itself.

### Transform

Use Transform to configure an element's transformation.

- **Origin:** Choose the point around which the transformation occurs.
- **Transform:** Add supported transformation functions and configure their values.

**Example:** Change the transform origin and add a rotation or scale transformation to adjust an element's appearance.

### Animation

Use Animation to configure CSS animation properties.

| Property | What it controls |
|---|---|
| Animation Name | The animation to use |
| Duration | How long the animation takes |
| Delay | How long to wait before it starts |
| Counts | How many times it repeats |
| Directions | The direction in which it plays |
| Fill | How styles are applied before or after playback |
| Timing | The timing function |
| State | Whether playback is running or paused |
| Composition | How animation effects combine |
| Will Change | Which properties are expected to change |
| Contain | The element's containment behavior |

**Example:** Select an element, open **Animation**, choose an available animation name, and adjust its duration, delay, and other animation settings.

The Animation category is hidden while the Animation Builder is active.

### SVG

Use SVG styling controls to customize vector graphics.

| Property | What it controls |
|---|---|
| Fill | The interior color of an SVG shape |
| Stroke | The outline color |
| Stroke Width | The outline thickness |
| Stroke Linecap | The appearance of open stroke ends |
| Stroke Linejoin | How stroke corners are joined |
| Stroke Dasharray | The pattern of dashes and gaps |
| Stroke Dashoffset | The offset of the dash pattern |

**Example:** Select an SVG element, open **SVG**, and adjust its fill or stroke properties.

These controls apply to SVG elements and their supported vector properties.

### Others

Use Others for additional visual and interaction-related CSS properties.

| Property | What it controls |
|---|---|
| User Select | Whether content can be selected by the user |
| Transition | The transition property |
| Tab Size | The width of tab characters |
| Opacity | The element's transparency |
| Empty Cells | How empty table cells are displayed |
| Touch Action | Touch interaction behavior |
| Mix Blend Mode | How an element blends with its background |
| Isolation | Whether an element establishes an isolated blending group |
| Cursor | The cursor shown when pointing at the element |
| Pointer Events | How the element participates in pointer interactions |
| Object Fit | How replaced content, such as an image, fits its box |

## 3. Work with classes

The Styling panel includes a **Classes** section.

Classes let you organize and reuse styling across elements that share the same class. Use this section to work with the selected element's classes.

A styling rule may apply to a class rather than only to a particular element. When multiple elements use that class, changing its rule can affect those elements as well.

**Example:**

1. Select an element.
2. Open **Styling** and expand **Classes**.
3. Choose or manage the class associated with the element.
4. Edit the desired styling properties.
5. Check the result on the canvas, including other elements that share the class.

When you intend to change only one element, check which class or selector the styling rule targets before making changes.

## 4. Style element states

The **States** section lets you work with styling rules for element states.

State-specific styling is useful when an element should look different under a particular state, such as when a user interacts with it.

1. Select the element.
2. Open **Styling**.
3. Expand **States**.
4. Choose the relevant state available for the selected element.
5. Change the required styling properties.

**Example:** Create a different visual appearance for a button when a user hovers over it.

State-specific rules are separate from the element's ordinary styling rules. If a property does not appear to change in the expected situation, check whether the relevant state rule is active.

## 5. Work with the current styling rule

At the top of the Styling panel, Infinitely Studio displays information about the current styling rule when one exists.

If no rule is available, the panel displays **There is no rule yet**.

The panel also provides the following actions.

### Copy Styles

1. Select the element whose styles you want to reuse.
2. Open the Styling panel.
3. Open the panel's options menu.
4. Choose **Copy Styles**.

The current rule's styles are copied as JSON text to the clipboard. If there are no styles to copy for the current rule, Infinitely Studio displays a warning.

### Paste Styles

1. Select the destination element.
2. Open the Styling panel.
3. Open the panel's options menu.
4. Choose **Paste Styles**.
5. Confirm that you want to overwrite the current styles.

Infinitely Studio reads the style data from the clipboard and applies it to the current rule. Invalid style data produces an error.

**Important:** Pasting styles can overwrite the destination rule. Review the selected element and current rule before confirming.

### Delete Current Rule

Use **Delete Current Rule** to remove the current styling rule.

Before using this action, verify which selector and rule are currently displayed. Removing a rule can affect every element that depends on it.

## 6. Style for different device sizes

Infinitely Studio provides device controls for viewing and editing your page at different viewport sizes.

To adjust an element for a particular device:

1. Select the element.
2. Switch to the device size you want to work on.
3. Open **Styling** and adjust the required properties.
4. Check the result at that device size.
5. Switch to other device sizes to review the layout.

The current device and its media settings are used when working with styling rules. A rule may therefore apply only to a particular responsive context rather than every device size.

**Example:** Reduce a section's padding for a narrow viewport while keeping more spacing on a desktop viewport.

Do not assume that every change is device-specific. Check the current device and displayed styling rule before editing.

## 7. Practical styling workflow

For a reliable workflow, style elements in this order:

1. **Layout:** Set dimensions, spacing, positioning, and layout behavior.
2. **Typography:** Set fonts, sizes, colors, alignment, and line height.
3. **Background:** Add colors, images, or gradients.
4. **Border:** Configure outlines and corner radii.
5. **Effects:** Apply filters, backdrop filters, or transformations where needed.
6. **Animation:** Configure animation properties when the element needs them.
7. **States:** Add state-specific appearance changes.
8. **Responsive review:** Check the result at different device sizes.

You do not need to use every category. Change only the properties required for the intended design.

## 8. Troubleshooting

### I cannot see styling controls

Select an element on the canvas first. The Styling panel needs a selected element to provide its styling controls.

### My changes affect other elements

Check the selected element's classes and the selector displayed at the top of the panel. The rule may be shared by other elements.

### A style does not appear at a particular device size

Check the current device, media settings, and active styling rule. A rule may be limited to a particular responsive context.

### A hover or other state style does not appear

Check the **States** section and make sure you are testing the state for which the styling rule was configured.

### Pasting styles fails

Make sure the clipboard contains valid style data copied from Infinitely Studio. Confirm the overwrite prompt only after checking the destination element.

### I cannot copy styles

The current rule may not contain any styles to copy. Select the appropriate element and verify the current styling rule.

## Related features

- **Traits:** Configure an element's available properties and behavior.
- **Global Traits:** Configure shared element controls, including supported loop-related settings.
- **Responsive Design:** Adjust and review layouts across device sizes.
- **Motion:** Configure motion-related behavior for elements.
- **Animation Builder:** Create and manage animation definitions.
- **SVG:** Add and customize vector graphics.
````

## File: symbols-templates-manager.md
````markdown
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
````

## File: themes.md
````markdown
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
````

## File: traits.md
````markdown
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
````

## File: wordpress-conditions.md
````markdown
# WordPress Conditions

The **WordPress Conditions Builder** lets you create reusable conditions based on WordPress data. Each condition contains rules that compare a token path with a value using an operator. You can then select a saved condition through the **Inf If** trait to control conditional content.

For example, you can create conditions to show content when a product's price exceeds a specified value, when a user's role matches a value, or when a post's type matches a specified type.

## 1. Open Conditions Builder

1. Open your project in **WordPress mode**.
2. Open the **WordPress** panel.
3. Open **Conditions**.
4. If no conditions exist, enter a name in the **Condition name** field.
5. Click **Add Condition**.

The new condition appears in the conditions list. Select it to open its editor.

Each condition has a name, a unique ID, and a list of rules. The name identifies it in the interface, while the ID is used to reference it from other features.

## 2. Configure a condition

The condition editor contains three main areas:

- **Condition Name** — identifies the saved condition.
- **Logic Rules** — defines the comparisons that determine the condition.
- **Generated JSON** — previews the condition's rule structure.

### Name the condition

Enter a descriptive name, such as:

- `Expensive Products`
- `Featured Content`
- `Premium User`
- `Published Posts`

Use names that explain when the condition should match. These names appear in the **Inf If** condition selector.

### Add a rule

Click **+ Add Rule** to create a comparison.

Each rule contains three fields:

| Field | Purpose |
|---|---|
| Variable (Token Path) | The data path to evaluate. |
| Operator | How the variable is compared. |
| Value | The expected value for the comparison, except for empty-value operators. |

For example, a rule could compare `product.price` against `100`.

The token path uses dot notation to access nested data. Examples shown in the editor include `user.roles`, `post.type`, `product.price`, `{{post.meta._price}}`, and `{{user.display_name}}`.

Use a path that matches the actual data available in the context where the condition is evaluated.

## 3. Choose a comparison operator

The builder provides the following operators.

| Operator | Meaning | Example |
|---|---|---|
| Equals (`==`) | Checks equality. | `post.type` equals `post`. |
| Not Equals (`!=`) | Checks inequality. | `post.type` is not `page`. |
| Includes (Array) | Checks whether an array includes a value. | `user.roles` includes `editor`. |
| Not Includes | Checks whether an array does not include a value. | `user.roles` does not include `subscriber`. |
| Greater Than (`>`) | Checks whether a value is greater than another. | `product.price` is greater than `100`. |
| Less Than (`<`) | Checks whether a value is less than another. | `product.price` is less than `50`. |
| Greater or Equal (`>=`) | Checks whether a value is greater than or equal to another. | `product.price` is at least `100`. |
| Less or Equal (`<=`) | Checks whether a value is less than or equal to another. | `product.price` is at most `50`. |
| Contains (String) | Checks whether a string contains text. | A title contains `Sale`. |
| Not Contains | Checks whether a string does not contain text. | A title does not contain `Draft`. |
| Starts With | Checks the beginning of a string. | A slug starts with `product`. |
| Ends With | Checks the end of a string. | A slug ends with `sale`. |
| Is Empty | Checks whether a value is empty. | A custom field is empty. |
| Is Not Empty | Checks whether a value is not empty. | A custom field has a value. |

The **Value** field is hidden for `Is Empty` and `Is Not Empty`, because these operators do not require an expected value.

## 4. Combine rules with AND and OR

When you add multiple rules, the builder inserts a logic selector between them.

- **AND** — requires the connected rules to match together.
- **OR** — allows the condition to match when either connected rule matches.

### Example: Show expensive products

Create a condition named `Expensive Products`.

1. Click **+ Add Rule**.
2. Set the variable to `product.price`.
3. Set the operator to **Greater Than**.
4. Enter `100` as the value.
5. Save the condition.

This defines a price comparison for products whose price is greater than `100`.

### Example: Match either of two post types

Create a condition named `Articles or Pages`.

1. Add a rule for `post.type`.
2. Set the operator to **Equals** and the value to `post`.
3. Add another rule for `post.type`.
4. Set the operator to **Equals** and the value to `page`.
5. Change the logic selector between the rules to **OR**.
6. Save the condition.

The two comparisons are connected with OR logic.

### Example: Require multiple conditions

Create a condition named `Premium Products`.

1. Add a rule comparing `product.price` with `100` using **Greater Than**.
2. Add a second rule comparing the appropriate product-status token with `featured` using **Equals**.
3. Set the logic selector to **AND**.
4. Save the condition.

This combines both comparisons into one condition. Replace the example token paths and values with those available in your actual WordPress data.

## 5. Review the Generated JSON

The **Generated JSON** area displays the condition's rule structure as you edit it.

A single rule has this general structure:

```json
[
  {
    "var": "product.price",
    "operator": "greater",
    "value": "100"
  }
]
```

When you add multiple rules, the structure also includes the selected logic operators, such as `and` or `or`.

Use this preview to check that the variable path, operator, expected value, and rule order are configured as intended.

## 6. Save a condition

1. Finish editing the condition name and rules.
2. Click **Save** in the editor header.
3. Wait for the success notification.

The editor indicates unsaved changes and enables **Save** when changes are pending. Saving updates the project's conditions and synchronizes the project configuration with WordPress.

If you navigate away from the editor before saving, your latest changes may not be persisted.

## 7. Manage saved conditions

The conditions list provides these actions for each saved condition.

- **Open:** Select the condition to edit its name and rules.
- **Copy Condition ID:** Copy the condition's identifier for reference.
- **Export Condition:** Download the condition as a JSON file.
- **Delete Condition:** Confirm removal of the condition.

When no conditions exist, the empty state also provides an upload control for importing a condition JSON file.

Keep a backup of a condition before deleting it if you may need it again.

## 8. Use a condition with Inf If

The **Inf If** trait connects an element to a saved condition.

1. Create and save your condition in Conditions Builder.
2. Select the element whose display should depend on that condition.
3. Open its **Traits** panel.
4. Find **Inf If**.
5. Select your saved condition in the **Condition** field.
6. Save your page or project changes as appropriate.

### Example: Conditional product content

Suppose you created a condition named `Expensive Products` that checks whether `product.price` is greater than `100`.

1. Select the product content element you want to control.
2. Open **Inf If** in its Traits panel.
3. Select `Expensive Products`.
4. Save your changes.

The condition defines the comparison, and the **Inf If** trait associates that condition with the element. The result depends on the data context and how the condition is evaluated.

## 9. Troubleshooting

**My condition does not appear in Inf If.**

- Make sure the condition has been created and saved.
- Confirm that you are working in the correct project.
- Reopen the condition selector after saving.

**My condition does not match the expected data.**

- Check the token path and its capitalization.
- Verify that the value exists in the current data context.
- Confirm that the operator matches the kind of comparison you want.
- Review AND/OR logic between rules.

**My changes are not saved.**

- Check whether the editor indicates unsaved changes.
- Click **Save** and wait for the success notification.
- Check the WordPress connection if saving fails.

**My imported condition fails.**

- Confirm that the file contains valid JSON.
- Import a JSON file previously exported from Conditions Builder.
- If the file does not include a condition ID, the importer generates one.

**I cannot find Add Condition after creating a condition.**

The current source displays the creation and upload controls in the empty-state view. Once conditions exist, the visible list provides open, copy ID, export, and delete actions; it does not display an Add Condition button in that list view.

## Related Features

- **WordPress Traits** — Understand the Inf If trait and other WordPress-specific element controls.
- **Inf If** — Associate an element with a saved condition.
- **Query Builder** — Create saved WordPress queries.
- **Inf Query** — Connect elements to saved query results.
````

## File: wordpress-content.md
````markdown
# WordPress Content

Infinitely Studio lets you select existing WordPress posts and templates, create new ones, edit their designs, and use WordPress tokens to insert dynamic values into supported content fields.

## 1. How WordPress Content Works

Infinitely Studio provides two main screens for WordPress content:

- **Select** — choose an existing post or template to edit.
- **Create** — create a new WordPress post or template.

Posts and templates use separate workflows. A post can be associated with a template, while a template is managed as its own WordPress item.

## 2. Open the WordPress Content Screen

1. Open your WordPress project in Infinitely Studio.
2. When no WordPress item is currently selected for editing, Infinitely Studio opens the **Select Post To edite** screen.
3. Use the buttons at the top of the screen to switch between **Workspace**, **Create**, and the selection workflow.

The **Select** screen is where you choose an existing post or template. The **Create** screen is where you create a new post or template.

### Navigate between Select and Create

- On the **Select** screen, click **Create** to open the creation screen.
- On the **Create** screen, click **Select** to return to the selection screen.
- Click **Workspace** to return to the Workspace.

## 3. Create a WordPress Post

1. Open **Create**.
2. Choose **Create post**.
3. Under **Select post type**, choose the WordPress post type you want to create.
4. Under **Select template**, choose the template to associate with the new post.
5. Under **Enter new page name**, enter the post name.
6. Click **Create**.

The post is created in WordPress with its status set to `publish`. Its initial content is empty, and Infinitely Studio initializes its design metadata.

**Important:** Creating a post does not automatically open it in the visual editor. After creation, go to **Select**, choose its post type and slug, and click **Edite** to begin editing it.

### Example

Suppose you want to create a blog article:

- **Post type:** `post`
- **Template:** `single-post`
- **Name:** `welcome-to-our-blog`

Select those values and click **Create**. Then return to **Select**, choose the `post` type, select the new post's slug, and click **Edite**.

## 4. Select and Edit an Existing WordPress Post

1. Open **Select**.
2. Choose **post**.
3. Under **Select Post Type**, choose the required WordPress post type.
4. Under **Select post**, choose the post by its slug.
5. Click **Edite**.

Infinitely Studio loads the selected post and its available Infinitely design metadata, then opens the visual editor.

The post selector obtains its options from the selected post type. If you cannot find a post, first confirm that you selected the correct post type.

### Example

To edit an existing blog article:

1. Select the `post` post type.
2. Select the article's slug, such as `welcome-to-our-blog`.
3. Click **Edite**.
4. Make your design changes in the visual editor.

## 5. Create a WordPress Template

1. Open **Create**.
2. Choose **Create template**.
3. Under **Select template**, choose one of the suggested template names or type a custom name.
4. Click **Create**.

The template is created as an `inf_template` item in WordPress. Its initial content is empty, and its Infinitely metadata records the selected template name as its template type.

Creating the template does not automatically open it in the visual editor.

### Example

To create a template named `single-product`:

1. Open **Create template**.
2. Select or type `single-product`.
3. Click **Create**.
4. Open **Select**, choose **template**, select `single-product`, and click **Edite**.

## 6. Select and Edit an Existing Template

1. Open **Select**.
2. Choose **template**.
3. Under **Select Template**, choose the template by its slug.
4. Click **Edite**.

Infinitely Studio opens the selected template in the visual editor.

Templates are selected separately from posts. To edit a template, use the **template** selection screen rather than selecting a post type.

## 7. Write Dynamic Content with WordPress Tokens

WordPress tokens let you insert values supplied by the connected WordPress site into supported fields. Instead of typing a value directly, you can reference a token using double curly braces:

```text
{{token.path}}
```

The token path identifies the value you want to use. For example, these token paths are shown in Infinitely Studio's WordPress-related controls:

```text
{{post.meta._price}}
{{user.display_name}}
```

- `{{post.meta._price}}` references the post's `_price` metadata value.
- `{{user.display_name}}` references the user's display name.

These are examples of token paths, not a guarantee that every token is available in every editing context. Use the tokens provided by your connected WordPress site.

### How to insert a token

1. Open a WordPress post or template in the visual editor.
2. Select a content field that supports WordPress token insertion.
3. Type `{{` to open the token suggestions where the picker is supported.
4. Search the available tokens by their key, label, or type.
5. Select the token you need. Infinitely Studio inserts the token using the `{{...}}` format.
6. Add ordinary text before or after the token if needed.

You can also type the token manually when you know its exact key. Make sure the key is valid and that the token has the required opening and closing braces.

### Example 1: Combine text with a dynamic value

Suppose you want to display a user's name in a supported content field:

```text
Welcome, {{user.display_name}}!
```

The text is written normally, while the token identifies the value to insert.

### Example 2: Reference post metadata

To reference a product's price metadata, you can write:

```text
Price: {{post.meta._price}}
```

Here, `Price:` is ordinary text and `{{post.meta._price}}` references the metadata value.

The token does not create the metadata itself. The corresponding value must exist and be available from WordPress.

### Example 3: Use the token suggestions

When you type the opening braces in a supported code editor, Infinitely Studio can suggest matching WordPress tokens. Suggestions show information such as:

- **Key** — the token path to insert.
- **Type** — the value's reported type, such as a string, array, Boolean, number, or null.
- **Label** — a description of the token.
- **Live Value** — a preview of the value currently reported for the token.
- **Resolves** — whether the token is reported as resolving successfully.

Use these details to choose the correct token rather than guessing its path.

### Important notes about tokens

- **Use the exact token key.** Token paths are provided by the connected WordPress site and can vary depending on the available data.
- **Use dot notation for nested values.** For example, `post.meta._price` identifies a value nested under the post's metadata.
- **A token is a reference, not literal content.** The value it represents depends on the data available when the content is processed.
- **Check the token's type and live value.** A token may resolve to a number, string, array, Boolean, null, or another supported value type.
- **Do not assume every field supports tokens.** Use the token picker or suggestions in supported fields and editors.
- **A missing value may not produce the result you expect.** Check the token's availability and resolution status if the dynamic content is empty or incorrect.

## 8. Design the Selected Post or Template

After clicking **Edite**, work on the selected item in the visual editor.

The editor loads the item's available Infinitely design metadata. This metadata stores the Infinitely design state separately from the WordPress item's ordinary content fields.

Keep these concepts distinct:

- **Post content:** the WordPress content belonging to the selected post.
- **Template association:** the template selected when creating a post.
- **Infinitely design metadata:** the saved design information used by Infinitely Studio.
- **WordPress tokens:** references to values supplied by the connected WordPress site.

Selecting a template when creating a post does not mean that the new post's content is automatically populated with the template's content. Likewise, writing a token does not create the underlying WordPress data it references.

## 9. Manage WordPress Items in the Pages Manager

The editor's **Pages** manager provides a separate way to manage supported WordPress items. It is not the entry point for the **Create** and **Select** screens described above.

In WordPress mode, the manager lists supported items that have Infinitely metadata, excluding the `inf_symbols` and `inf_blocks` post types. Therefore, it should not be treated as a complete list of every post in WordPress.

Available actions include:

- **Search:** find listed items by name, ID, title, or slug.
- **Settings:** open the item's available settings.
- **Download page:** export the item as JSON.
- **Delete:** delete the selected item, except the item currently being edited.
- **Upload pages:** import page data from JSON files.

### Download and upload

**Download page** exports the selected item as a JSON file.

**Upload pages** accepts JSON files and creates WordPress items using the supplied item data, including its type, title, content, name, and metadata. Uploaded items are created with the WordPress status `publish`.

Use these actions when you need to transfer or manage supported items; use **Select** when your goal is to open an existing post or template in the visual editor.

## 10. Troubleshooting

### My post does not appear in the selector

- Confirm that you selected the correct post type.
- Check that the post exists in the connected WordPress site.
- Select the post by its slug in the **Select post** field.

### I created a post, but the editor did not open

This is expected. Creating a post and editing a post are separate steps. Open **Select**, choose the post type and the new post's slug, then click **Edite**.

### I created a template, but the editor did not open

Open **Select**, choose **template**, select the template's slug, and click **Edite**.

### A token is not suggested

- Confirm that you are editing a WordPress project.
- Type `{{` in a field or editor that supports token suggestions.
- Search using part of the token's key or label.
- Check whether the token is available in the current WordPress context.

### A token returns an empty or unexpected value

- Confirm that the token key is correct.
- Check the token's **Live Value** and **Resolves** information when available.
- Confirm that the referenced post metadata or user data exists.
- Check the token's reported type and make sure it is appropriate for the content field.

### The Pages manager does not show every WordPress post

The WordPress Pages manager lists supported items with Infinitely metadata and excludes `inf_symbols` and `inf_blocks`. Use the **Select** screen to choose an existing post by post type and slug.

## Related Guides

- **Pages** — manage supported page items and import or export page data.
- **Templates** — work with templates in Infinitely Studio.
- **Symbols** — reuse and manage symbols.
- **WordPress Traits** — configure WordPress-specific element settings.
- **WordPress Queries** — configure WordPress data queries.
````

## File: wordpress-query-builder.md
````markdown
# Query Builder

The **Query Builder** lets you create and configure saved WordPress queries in Infinitely Studio. A query defines which WordPress posts to retrieve and how to filter, order, and limit the results.

Saved queries can be selected by **Inf Query** and connected to **Inf Pagination** so you can display query results and provide navigation between pages.

## 1. Open Query Builder

1. Open a project in **WordPress mode**.
2. Open the **WordPress** panel.
3. Open **Query Builder**.
4. Select an existing query to edit it, or create a query if the creation option is available.

Each saved query has a name and an ID. The name helps you identify the query, while the ID connects it to other features.

## 2. Create a query

When no queries exist, Query Builder provides a **Query name** field and an **Add query** button.

1. Enter a descriptive name, such as `Latest Posts`.
2. Click **Add query**.
3. Open the newly created query.
4. Configure its settings.
5. Click **Save**.

Choose names that describe the results you want, such as `Latest Posts`, `Featured Products`, or `News by Category`.

## 3. Configure query settings

Query Builder organizes its settings into groups. Available settings include the following.

### General

Control which content types are retrieved and how many results are returned.

| Setting | Purpose |
|---|---|
| Post Type | Select the WordPress content types to query. |
| Post Status | Include published, draft, scheduled, private, or other supported statuses. |
| Posts Per Page | Set the number of results to retrieve. The description indicates that `-1` requests all posts. |
| Offset | Skip a specified number of results. |
| Paged | Set the requested page number. |
| Ignore Sticky Posts | Choose whether sticky posts should be ignored. |
| No Pagination | Configure whether the query disables pagination. |

**Example: Display recent published posts**

1. Set **Post Type** to `post`.
2. Set **Post Status** to `Published`.
3. Set **Posts Per Page** to `10`.
4. Set **Paged** to `1`.
5. Save the query.

This configures a query for ten published posts on the first page. The actual results depend on the WordPress site's content.

### Ordering

Control the order in which results are returned.

| Setting | Purpose |
|---|---|
| Order | Choose ascending (`ASC`) or descending (`DESC`) order. |
| Order By | Choose the field or method used to order results. |

Available ordering options include date, last modified, title, slug, post ID, author, parent, menu order, comment count, relevance, random order, metadata values, included-post order, and no ordering.

**Example: Show the newest posts first**

1. Set **Order By** to `Date`.
2. Set **Order** to `Descending`.
3. Save the query.

### Search

Filter results using a search term.

| Setting | Purpose |
|---|---|
| Search | Enter the text to search for. |
| Exact Search | Configure exact-match searching. |
| Sentence Search | Configure sentence-based searching. |
| Search Columns | Select the fields to search, such as title, excerpt, content, or slug. |

**Example: Search post titles and content**

1. Enter `website design` in **Search**.
2. Select `Title` and `Content` in **Search Columns**.
3. Configure exact or sentence searching if needed.
4. Save the query.

### Author

Filter results by authors.

| Setting | Purpose |
|---|---|
| Author ID | Select an author by ID. |
| Author Username | Select an author by username. |
| Include Authors | Include selected authors. |
| Exclude Authors | Exclude selected authors. |

Author options are populated from the available WordPress authors.

**Example: Show posts by selected authors**

1. Open the **Author** group.
2. Select the desired authors under **Include Authors**.
3. Save the query.

### Posts

Target specific posts or filter by post relationships.

| Setting | Purpose |
|---|---|
| Post ID | Select a specific post. |
| Post Slug | Select a post by its slug. |
| Include Posts | Include selected posts. |
| Exclude Posts | Exclude selected posts. |
| Post Parent | Filter by a parent post. |
| Include Parents | Include selected parent posts. |
| Exclude Parents | Exclude selected parent posts. |

**Example: Exclude specific posts**

1. Open the **Posts** group.
2. Select the posts under **Exclude Posts**.
3. Save the query.

The selected posts are configured to be excluded from the query results.

### Categories

Filter posts by categories.

| Setting | Purpose |
|---|---|
| Category ID | Select category IDs. |
| Category Slug | Enter category slugs. |
| Include Categories | Include selected categories. |
| Exclude Categories | Exclude selected categories. |

The **Category Slug** field supports comma-separated values for OR matching and `+` for AND matching.

**Example: Filter by category**

1. Open the **Categories** group.
2. Select a category under **Category ID**, or enter its slug under **Category Slug**.
3. Save the query.

### Tags

Filter posts by tags.

| Setting | Purpose |
|---|---|
| Tag ID | Select tag IDs. |
| Tag Slug | Enter tag slugs. |
| Include Tags | Include selected tags. |
| Exclude Tags | Exclude selected tags. |

The **Tag Slug** field supports comma-separated values for OR matching and `+` for AND matching.

**Example: Include selected tags**

1. Open the **Tags** group.
2. Select tags under **Include Tags**.
3. Save the query.

### Date

Filter posts using date components.

Available settings include **Year**, **Month**, **Day**, **Week**, **Hour**, **Minute**, and **Second**.

**Example: Filter posts by year**

1. Open the **Date** group.
2. Set **Year** to `2026`.
3. Save the query.

Use the other date fields when you need more specific date-based filtering.

### Meta Query

The **Meta Query** control lets you configure filters based on custom field values, including AND/OR logic.

**Example: Filter by a custom field**

1. Open the **Meta Query** group.
2. Configure the custom-field conditions in the Meta Query builder.
3. Choose the appropriate condition logic.
4. Save the query.

Use this when your WordPress content relies on custom fields rather than only standard post properties.

### Taxonomy Query

The **Taxonomy Query** control lets you configure taxonomy-based filtering, including categories, tags, and custom taxonomies.

**Example: Filter by a custom taxonomy**

1. Open the **Taxonomy Query** group.
2. Configure the taxonomy conditions.
3. Save the query.

Use this when a standard category or tag filter does not cover your requirements.

### Performance

The **Performance** group provides these settings:

- **Cache Results**
- **Update Post Meta Cache**
- **Update Post Term Cache**
- **No Found Rows**
- **Suppress Filters**

These options control aspects of query caching and execution. Change them only when you understand the effect on your query and the data your page requires.

### Results

The **Results** group contains:

| Setting | Purpose |
|---|---|
| Return Fields | Choose full post objects, post IDs only, or post ID-to-parent ID results. |
| Permission | Choose `Readable` or `Editable`. |

**Example: Return post IDs only**

1. Open the **Results** group.
2. Set **Return Fields** to `Post IDs Only`.
3. Save the query.

Use this when your intended workflow requires IDs rather than full post objects.

### Attachments

The **Post MIME Type** field filters attachments by MIME type.

**Example: Filter JPEG attachments**

1. Open the **Attachments** group.
2. Enter `image/jpeg` in **Post MIME Type**.
3. Save the query.

## 4. Save your changes

After configuring a query:

1. Click **Save** in the query editor.
2. Wait for the success notification.
3. If saving fails, check the WordPress connection and try again.

Unsaved changes are indicated in the query editor. The Save button is disabled when there are no pending changes or while a save operation is in progress.

In WordPress mode, saving also updates the project's `inf_config` WordPress option with the project configuration.

## 5. Manage saved queries

The saved-query list provides several actions.

- **Open a query:** Select its entry to edit its settings.
- **Copy Query ID:** Use the copy action to copy the query identifier.
- **Export Query:** Export the selected query as a JSON file named after the query.
- **Delete Query:** Remove the query after confirming the deletion.
- **Upload Query:** Import a previously exported query JSON file through the upload control available in the empty-query view.

Keep an exported copy before deleting a query you may need later.

## 6. Use a query with Inf Query

After saving a query, you can select it in the **Inf Query** traits of an element.

1. Select the element that should use the query.
2. Open its **Traits** panel.
3. Find **Inf Query**.
4. Select the saved query.
5. Configure **Inf Query Item** with the variable name you want to use for each query item.
6. Use the appropriate WordPress token settings to reference the content in your design.

For example, if you saved a query named `Latest Posts`, select it in **Inf Query** and use `post` as the item variable when that is the variable name you want to reference in your setup.

The query defines the content selection; the element's WordPress traits determine how that selection is connected to the page.

## 7. Connect a query to Inf Pagination

Use **Inf Pagination** when a page needs navigation for a saved query.

1. Select the element used for pagination.
2. Open its **Traits** panel.
3. Find **Inf Pagination**.
4. Set **Query ID** to the saved query you want to paginate.
5. Configure the pagination display settings.
6. Save your page.

For example, if the query is named `Latest Posts`, select that query under **Query ID**. This connects the pagination configuration to the saved query.

For the pagination controls to work correctly, ensure the query and pagination configuration refer to the same saved query.

## 8. Troubleshooting

**My query does not appear in Inf Query or Inf Pagination.**

- Confirm that the query has been created and saved.
- Check that you are editing the correct project.
- Reopen the trait selector after saving.

**My query changes are not saved.**

- Look for the unsaved-changes indicator.
- Click **Save** and wait for confirmation.
- Check the WordPress connection if saving fails.

**My query returns unexpected content.**

- Review Post Type and Post Status.
- Check search terms, author filters, categories, tags, and date conditions.
- Review the ordering and pagination settings.
- Check any Meta Query or Taxonomy Query conditions.

**I cannot find the Add Query option.**

The current implementation displays the Add query control in the empty-query view. If queries already exist and you need another one, check the available query-management controls in your current version.

## Related Features

- **WordPress Traits** — Configure Inf Query, Inf Pagination, and other WordPress-specific element traits.
- **Inf Query** — Connect an element to a saved query.
- **Inf Pagination** — Configure navigation for a saved query.
- **Inf For** — Configure WordPress content iteration and item variables.
- **Inf If** — Apply saved conditions to elements.
````

## File: wordpress-settings.md
````markdown
# WordPress Settings

WordPress Settings lets you view and modify supported settings for the connected WordPress site directly from Infinitely Studio.

The settings are organized into groups, making it easier to manage general site information, writing defaults, reading preferences, discussion behavior, image sizes, and permalink structure.

## 1. Open WordPress Settings

1. Open your project in WordPress mode.
2. Open the WordPress panel navigation.
3. Select **Settings**.
4. Wait for the settings to load.
5. Expand a settings group to view its options.
6. Change the values you want to update.
7. Click **Save** to submit your changes.

The panel also includes search and reload controls. Use search to find a setting by its title, group, or setting key.

**Important:** Changing a field updates the values shown in the panel, but you must click **Save** to submit your changes.

## 2. General Settings

The General group contains the site's basic information and regional preferences.

| Setting | What it controls |
|---|---|
| Site Title | The site's name. |
| Tagline | The site's short description. |
| Site URL | Displays the site's URL. This field is marked read-only in the configuration. |
| Admin Email | The site's administration email address. |
| Timezone | The timezone used for site date and time settings. |
| Date Format | The format used to display dates. |
| Time Format | The format used to display times. |
| Week Starts On | The day considered the first day of the week. |
| Language | The site's configured language. |

### Example: Configure site information

1. Expand **General**.
2. Enter your preferred **Site Title**.
3. Update the **Tagline**.
4. Check the **Admin Email**.
5. Select the appropriate timezone.
6. Choose the date and time formats you want.
7. Click **Save**.

### Timezone options

The configured options include UTC and selected timezones from the Americas, Europe, Asia, Australia, and the Pacific.

Choose the timezone appropriate for your site's audience and publishing schedule.

### Date and time formats

The available date formats include:

- `F j, Y`
- `Y-m-d`
- `m/d/Y`
- `d/m/Y`
- `jS F Y`

The available time formats include:

- `g:i a`
- `g:i A`
- `H:i`

For example, `H:i` uses a 24-hour time format.

### Language options

The configured choices include English (default), Arabic, French, German, Spanish, Italian, Japanese, Korean, Brazilian Portuguese, Russian, and Simplified Chinese.

The exact options available in the panel are determined by the configuration and the connected site's supported settings.

## 3. Writing Settings

The Writing group controls selected defaults used when creating content.

| Setting | What it controls |
|---|---|
| Use Smilies | Whether supported text emoticons are converted into graphical smilies. |
| Default Category | The default category assigned to new posts. |
| Default Post Format | The default post format for new posts. |

### Use Smilies

Choose **Yes** to enable the configured smilies behavior, or **No** to disable it.

### Default Category

The category selector retrieves categories from the connected WordPress site.

To change the default category:

1. Expand **Writing**.
2. Open **Default Category**.
3. Select the category you want to use.
4. Click **Save**.

### Default Post Format

The available choices include:

- Standard
- Aside
- Chat
- Gallery
- Link
- Image
- Quote
- Status
- Video
- Audio

Select the format that best matches the type of content you publish most frequently.

### Example: Configure writing defaults

For a blog that publishes standard articles in a particular category:

1. Set **Use Smilies** according to your preference.
2. Choose the appropriate **Default Category**.
3. Set **Default Post Format** to Standard.
4. Click **Save**.

These settings configure defaults; they do not automatically change the format or category of every existing post.

## 4. Reading Settings

The Reading group controls the site's front-page configuration and selected content-display defaults.

| Setting | What it controls |
|---|---|
| Show On Front | Chooses between displaying the latest posts and using a static page as the front page. |
| Page On Front | Selects the page used as the front page when a static page is selected. |
| Page For Posts | Selects the page used to display posts when a static page is selected. |
| Posts Per Page | Configures the number of posts displayed per page. |
| Posts Per RSS | Configures the number of items included in RSS feeds. |
| RSS Use Excerpt | Chooses between excerpts and full content in RSS feeds. |

### Show On Front

The configured options are:

- **Your latest posts** — uses the latest posts as the front page.
- **A static page** — uses a selected page as the front page.

### Page On Front

Use this setting to select the page displayed as the site's front page when **Show On Front** is set to a static page.

The selector retrieves available pages from WordPress.

### Page For Posts

Use this setting to select the page assigned to display the posts listing when using a static front page configuration.

This selector also retrieves available pages from WordPress.

### Example: Use a static front page

1. Expand **Reading**.
2. Set **Show On Front** to **A static page**.
3. Select the desired page under **Page On Front**.
4. Select the desired posts page under **Page For Posts**.
5. Configure **Posts Per Page** if needed.
6. Click **Save**.

Choose the front page and posts page according to your site's structure.

### Posts Per Page

Enter a value between `1` and `100`.

For example, enter `10` to configure ten posts per page.

### Posts Per RSS

Enter a value between `1` and `100` to configure the number of items included in RSS feeds.

### RSS Use Excerpt

Choose between:

- **Yes (Excerpt only)** — use excerpts.
- **No (Full content)** — use the full content.

The appropriate choice depends on how much content you want to expose through your site's feeds.

## 5. Discussion Settings

The Discussion group exposes two default comment and ping settings.

| Setting | What it controls |
|---|---|
| Default Ping Status | The default status for pings on new content. |
| Default Comment Status | The default comment status for new content. |

Both settings offer:

- **Open**
- **Closed**

### Example: Disable comments by default

1. Expand **Discussion**.
2. Set **Default Comment Status** to **Closed**.
3. Configure **Default Ping Status** according to your requirements.
4. Click **Save**.

These are default settings. Do not assume that changing them automatically updates the status of all existing content.

## 6. Media Settings

The Media group controls the configured dimensions for generated image sizes and thumbnail cropping.

| Setting | What it controls | Allowed range |
|---|---|---|
| Thumbnail Width | Thumbnail width in pixels. | 0–2000 |
| Thumbnail Height | Thumbnail height in pixels. | 0–2000 |
| Crop Thumbnails | Whether thumbnails are cropped to the exact configured dimensions. | Yes / No |
| Medium Size Width | Medium image width in pixels. | 0–4000 |
| Medium Size Height | Medium image height in pixels. | 0–4000 |
| Large Size Width | Large image width in pixels. | 0–8000 |
| Large Size Height | Large image height in pixels. | 0–8000 |

### Crop Thumbnails

Choose between:

- **Yes (Crop to exact size)** — configures thumbnails to be cropped to the specified dimensions.
- **No (Proportional scaling)** — configures proportional scaling instead of exact-size cropping.

### Example: Configure thumbnail dimensions

Suppose you want thumbnails configured for a compact card layout.

1. Expand **Media**.
2. Set **Thumbnail Width** to `300`.
3. Set **Thumbnail Height** to `200`.
4. Choose the appropriate **Crop Thumbnails** option.
5. Configure the medium and large image sizes if needed.
6. Click **Save**.

These settings configure WordPress image-size behavior. They do not automatically resize every existing image file or change the CSS dimensions of images in your page design.

## 7. Permalink Settings

The Permalinks group controls the configured URL structure for posts and the base paths used for category and tag archives.

| Setting | What it controls |
|---|---|
| Permalink Structure | Selects the configured permalink pattern. |
| Category Base | Configures the category URL base. |
| Tag Base | Configures the tag URL base. |

### Permalink Structure

The configured options include:

| Option | Pattern |
|---|---|
| Plain | `?p=123` |
| Day and name | `/%year%/%monthnum%/%day%/%postname%/` |
| Month and name | `/%year%/%monthnum%/%postname%/` |
| Post name | `/%postname%/` |
| Numeric | `/archives/%post_id%` |

The pattern determines how post URLs are structured.

### Category Base

Enter the base path you want to use for category URLs. The configured placeholder is `category`.

### Tag Base

Enter the base path you want to use for tag URLs. The configured placeholder is `tag`.

### Example: Use post-name permalinks

1. Expand **Permalinks**.
2. Set **Permalink Structure** to **Post name**.
3. Adjust **Category Base** or **Tag Base** only if you need custom archive paths.
4. Click **Save**.

**Caution:** Changing permalink settings can affect existing URLs and incoming links. Review the site's URL structure before saving changes on a live website.

## 8. Search for a Setting

The Settings panel includes a search control.

To find a setting:

1. Open **Settings**.
2. Enter a word such as `timezone`, `posts`, or `thumbnail`.
3. Review the matching settings.
4. Change the required value.
5. Click **Save**.

Search matches setting titles, group names, and setting keys.

Clear the search to restore the complete settings list.

## 9. Reload Settings

Use the reload control in the Settings panel when you need to refresh the displayed settings from WordPress.

Wait for the reload to finish before editing or saving values. The panel displays a loading state while settings are being loaded, refreshed, or saved.

## 10. Save Changes

After editing the settings:

1. Review the changed values.
2. Click **Save** at the bottom of the panel.
3. Wait for the operation to finish.
4. Confirm that the success notification appears.

If saving fails, the panel displays an error notification.

**Important:** A successful save confirms that the settings update operation completed. For settings that affect the public site, verify the result on the WordPress site itself.

## 11. Troubleshooting

### A setting is missing

- Expand the relevant settings group.
- Clear the search field.
- Search using the setting's title or key.
- Reload the settings if the expected value is still missing.

### A page selector has no options

The Page On Front, Page For Posts, and Default Category selectors retrieve their options from WordPress.

Check that the connected site contains pages or categories and that they can be retrieved successfully.

### Changes disappear after reloading

- Make sure you clicked **Save**.
- Wait for the save operation to finish.
- Check for a failure notification.
- Reload the settings and verify whether the new values persisted.

### The Site URL cannot be edited

The Site URL field is configured as read-only in Infinitely Studio's settings definition.

### Image sizes do not look different on existing images

The settings configure WordPress image-size behavior. Existing image files may require separate regeneration or processing, depending on the site's configuration.

### Permalink changes affect URLs

Review the selected permalink structure and test the resulting URLs on the connected WordPress site. Update affected links or redirects where necessary.

## Related Features

- **WordPress Queries** — Configure saved queries for retrieving WordPress content.
- **WordPress Conditions** — Create reusable conditional rules.
- **WordPress Traits** — Configure WordPress-specific element behavior.
- **Infinitely Storage** — Understand how project data is stored locally in Infinitely Studio.
````

## File: wordpress-tokens.md
````markdown
# WordPress Tokens

WordPress tokens let you reference values provided by your connected WordPress site using the `{{...}}` syntax. Infinitely Studio provides a token picker and code-editor suggestions to help you find available token paths and insert them into supported fields.

## 1. Token Syntax

A WordPress token uses double curly braces around its key:

```text
{{token.path}}
```

For example:

```text
{{post.meta._price}}
{{user.display_name}}
```

These examples demonstrate the token syntax and dot notation. The available token keys depend on the data exposed by your connected WordPress site and the context in which you are editing.

A token is a reference to a value; it is not the value itself and does not create the underlying WordPress data.

## 2. Understand Token Paths

A token key can identify a value nested inside a data object. Dot notation separates the parts of that path.

For example:

```text
{{post.meta._price}}
```

The path is `post.meta._price`. It references the `_price` metadata value associated with the post data exposed to the token system.

Another example:

```text
{{user.display_name}}
```

The path is `user.display_name`, which references the user's display name when that token is available in the current context.

**Important:** These are example paths shown in Infinitely Studio's WordPress-related controls. Do not assume that every possible path exists or is available for every post, template, or field. Use the token list supplied by your connected WordPress site.

## 3. Insert Tokens with the Token Picker

Infinitely Studio provides a WordPress token picker for supported text inputs and text areas.

1. Open your WordPress project.
2. Focus a supported field that accepts token insertion.
3. Type `{{` to open the WordPress token suggestions.
4. Search for the token you need.
5. Select the matching result to insert its key surrounded by `{{` and `}}`.

The picker can search by token key, label, or type. It also provides a refresh action when you need to refresh the available token list.

### Example

Suppose you are editing a supported field and want to reference the current user's display name.

1. Type `{{`.
2. Search for `user.display_name` or part of its label.
3. Choose the matching token if it is available.
4. The field receives:

```text
{{user.display_name}}
```

You can then combine the token with ordinary text, provided the field supports the resulting content.

### Where the picker works

The picker is designed for supported text inputs and text areas. It does not open for every type of control: disabled fields, read-only fields, certain special input types, and fields explicitly excluded from token insertion are not supported.

If typing `{{` does not open the picker, confirm that the field supports token insertion. You can also use the code-editor suggestions described below where available.

## 4. Use Tokens in Code Editors

Infinitely Studio also provides token suggestions in supported code-editor contexts.

When editing a supported code field, type the opening braces and begin entering a token key. The suggestions can match the key as you type, including paths that use dot notation, hyphens, or bracket notation.

For example, start with:

```text
{{post.
```

Then continue typing to narrow the available suggestions.

When a matching token is available, the suggestion provides information about it before you insert it.

The token suggestions are registered for the JavaScript, TypeScript, and HTML code-editor languages. This does not mean that every editor or every field automatically supports token insertion; the editor must use the relevant token suggestions.

## 5. Understand Token Suggestions

A token suggestion can show the following information:

| Information | Meaning |
|---|---|
| Key | The token path that you insert into your content. |
| Label | A description of what the token represents. |
| Type | The value type reported for the token. |
| Live Value | A preview of the current value, when available. |
| Resolves | Whether the token is reported as resolving successfully. |
| Items | An item count when the token provides this information. |

### Token types

The suggestions distinguish several value types:

- **String** — text data.
- **Number** — integer or floating-point data.
- **Boolean** — a true-or-false value.
- **Array** — a collection of values.
- **Null** — a value that is currently null.

These types describe the values reported by the token source. They do not guarantee that every content field can display every type in the same way.

### Live Value and Resolves

Use **Live Value** to inspect the value currently reported for a token. Use **Resolves** to check whether the token is reported as resolving.

For example, a token may be listed but show a null live value. This does not necessarily mean the token syntax is invalid; the referenced data may be empty or unavailable in the current context.

## 6. Write Content with Tokens

You can combine ordinary text and token references in a supported content field.

### Example 1: User greeting

```text
Welcome, {{user.display_name}}!
```

The sentence contains ordinary text and a token reference for the user's display name.

### Example 2: Post metadata

```text
Price: {{post.meta._price}}
```

The `Price:` label is literal text. The token references the post metadata value.

### Example 3: Use multiple references

You can include multiple tokens in one field when the field and its content-processing context support them:

```text
Author: {{user.display_name}}
Price: {{post.meta._price}}
```

This example illustrates the syntax. Whether both references resolve depends on the token data available to the current WordPress context.

**Do not assume that inserting a token automatically fetches or creates missing data.** The token must be available and its referenced value must be supplied by the WordPress token source.

## 7. Tokens Depend on WordPress Context

Infinitely Studio requests WordPress tokens for the current project and the currently configured WordPress item. The returned token list can therefore depend on the active context.

Keep the following in mind:

- Different WordPress items or contexts may expose different token values.
- A token that is available in one context may not be available in another.
- Post metadata references require the corresponding metadata to be available.
- User-related references require the relevant user data to be exposed.
- Array tokens represent collections, so their use may differ from a token that represents a single text value.

When changing the selected WordPress item, verify that the tokens you use are available for that item's context.

## 8. Troubleshooting

### The token picker does not open

- Confirm that you are working in a WordPress project.
- Focus a supported text input or text area.
- Type `{{` without spaces inside the opening delimiter.
- Check whether the field is disabled, read-only, or excluded from token insertion.
- In a supported code editor, try typing `{{` to trigger suggestions.

### I cannot find the token I need

- Search by part of the token key or label.
- Check the available token list rather than guessing the path.
- Refresh the token picker if the available list may have changed.
- Confirm that the relevant data is available in the current WordPress context.

### A token is listed but has an empty value

- Inspect its **Live Value** when available.
- Check the **Resolves** status.
- Verify that the referenced WordPress data or metadata exists.
- Confirm that you are editing the intended post or template context.

### The token appears as literal text

The `{{...}}` syntax identifies a token, but its evaluation depends on the field and content-processing context. Not every field automatically evaluates tokens. Confirm that the field supports WordPress token processing instead of assuming that the braces will be interpreted everywhere.

### An array token does not display as expected

Check the token's reported type. An array represents a collection, not necessarily a single text value. Use it only in a context that supports the way you intend to consume that collection.

## Related Guides

- **WordPress Content** — create and edit WordPress posts and templates.
- **WordPress Queries** — configure WordPress data queries.
- **WordPress Conditions** — configure conditions using WordPress data.
- **WordPress Traits** — configure WordPress-specific element settings.
- **Code Editor** — work with supported code-editing features.
````

## File: wordpress-traits.md
````markdown
# WordPress Traits

WordPress Traits provide controls for connecting elements to data sources, saved queries, server requests, conditions, and pagination.

They are available on regular elements in **WordPress mode**, except for the page wrapper. The available fields depend on the selected element and its configuration.

## 1. Where to find WordPress Traits

1. Open your project in **WordPress mode**.
2. Select the element you want to configure on the canvas.
3. Open the **Traits** panel.
4. Find the WordPress-specific sections:
   - **Inf For**
   - **Inf Query**
   - **Inf SSR**
   - **Inf Pagination**
   - **Inf If**

Choose the section that matches what you want the element to do.

## 2. Inf For

**Inf For** configures a data source for an element and defines the variable names associated with its current item and index.

### How to use Inf For

1. Select the element that needs a data source.
2. Open **Traits** and find **Inf For**.
3. Click the **Inf For** field.
4. Type `{{` to display available token suggestions.
5. Choose a token that represents the data source you want to use.
6. Set **Inf For Item** to a meaningful name for the current item.
7. Set **Inf For Index Value** to a name for the current item's index, if you need one.
8. Use the configured tokens when working with the element's data.

### Field guide

**Inf For**

Enter or select the data-source expression. Type `{{` to open token suggestions rather than guessing a token name.

**Inf For Item**

Enter the variable name associated with the current item. For example, use `product` when the source represents products.

**Inf For Index Value**

Enter the variable name associated with the current item's index. For example, use `productIndex`.

### Example: Configuring a product data source

Suppose your project already provides a token for the products you want to use.

1. Select the element that should use the product data.
2. In **Inf For**, type `{{` and select the appropriate available token.
3. Set **Inf For Item** to `product`.
4. Set **Inf For Index Value** to `productIndex`.

Your configuration would look like this:

```text
Inf For: {{select an available products token}}
Inf For Item: product
Inf For Index Value: productIndex
```

The token expression above is a placeholder, not a built-in token. Select the actual token offered by your project.

**When to use it:** Use Inf For when an element needs a data-source expression and named variables associated with the current item and index.

## 3. Inf Query

**Inf Query** connects an element to a query already defined in your project's WordPress configuration.

### How to use Inf Query

1. Make sure the query you need has been created and saved in the project.
2. Select the element you want to connect to that query.
3. Open **Traits** and find **Inf Query**.
4. Open the query selector and choose the saved query.
5. Enter a name in **Inf Query Item** to identify the current query item.
6. Repeat this configuration for other elements that need to reference the query or its item.

### Field guide

**Inf Query**

Select the saved query from the available options. The list is populated from the project's saved query definitions.

**Inf Query Item**

Enter a variable name associated with the query item. Choose a meaningful name that describes the data.

### Example: Connecting an element to a Products query

Suppose you have already saved a query named `Products`.

1. Select the element that should be associated with the query.
2. Open **Traits**.
3. Under **Inf Query**, select `Products`.
4. Under **Inf Query Item**, enter `product`.

The configuration should look like this:

```text
Inf Query: Products
Inf Query Item: product
```

Here, `Products` must be an actual saved query in your project. `product` is the item variable name you chose.

**When to use it:** Use Inf Query when the data you need is represented by an existing saved query.

## 4. Inf SSR

**Inf SSR** configures a server request and the response information associated with it. You can specify the endpoint, request method, headers, body, response variable name, data path, and timeout.

### How to use Inf SSR

1. Select the element that needs the server response.
2. Open **Traits** and find **Inf SSR**.
3. Enter the endpoint in **Url**.
4. Choose the required **Method**.
5. Add any required request headers.
6. If you select a supported write method, configure the **Body** using the JSON expected by the endpoint.
7. Set **Item Var Name** to the name you want associated with the response.
8. If the required data is nested in the response, enter its location in **Data path**.
9. Set **Timeout** if you need a different wait period.
10. Check the endpoint's actual response structure before choosing a data path.

### 4.1 Url

Enter the URL of the endpoint you want to request.

**Example:** To request WordPress posts from a site, enter:

```text
https://example.com/wp-json/wp/v2/posts
```

Replace `example.com` with your actual WordPress site's domain.

**How to use it:** Select the element, open **Inf SSR**, and paste your endpoint into **Url**. The endpoint must be accessible and support the request you configure.

### 4.2 Method

Choose the HTTP method supported by your endpoint.

**Example:** For a request that retrieves WordPress posts, select `GET` if that endpoint supports GET requests.

For an endpoint that creates a resource, select the appropriate supported write method instead.

**How to use it:** Open **Method** and select the method required by your endpoint. Do not choose a write method for a read-only endpoint.

### 4.3 headers

Use the **headers** property controls to configure the headers required by the endpoint.

**Example:** If the endpoint expects JSON, a relevant header may be:

```json
{
  "Accept": "application/json"
}
```

**How to use it:**

1. Open **headers**.
2. Add the header name and its value using the available property controls.
3. Add any other headers required by the endpoint.

Only include headers that your endpoint needs. If authentication is required, follow the endpoint's authentication requirements and avoid exposing private credentials in public page content.

### 4.4 Body

**Body** is a JSON text field shown for supported write methods.

**Example:** An endpoint that accepts a request to create a draft post might expect a body such as:

```json
{
  "title": "My Example Post",
  "status": "draft"
}
```

**How to use it:**

1. Select a supported write method under **Method**.
2. Enter the JSON expected by the endpoint in **Body**.
3. Make sure the property names and values match the endpoint's requirements.

This is an illustrative request body. Entering it into the field does not, by itself, create a post.

### 4.5 Item Var Name

Enter the variable name associated with the response data.

**Example:**

```text
Item Var Name: postsResponse
```

**How to use it:** Choose a descriptive name that makes the returned data easy to identify when working with the response's associated tokens.

### 4.6 Data path

Use **Data path** to identify the relevant data inside a nested response.

**Example A: The response contains a nested products array**

Suppose the endpoint returns:

```json
{
  "data": {
    "products": [
      {
        "name": "Example Product"
      }
    ]
  }
}
```

To identify the products array, enter:

```text
Data path: data.products
```

**Example B: The response is already an array**

If the endpoint returns the posts array directly, you may not need a nested data path. Leave it empty unless your response structure requires one.

**How to use it:** Inspect the actual response, identify the property containing the data you need, and enter its path. Do not copy `data.products` unless that path exists in your response.

### 4.7 Timeout

**Timeout** configures how long the request should wait. Its field hint specifies a default wait of 20 seconds.

**Example:** If you need to allow a slow endpoint more time, enter a suitable timeout value for your use case.

**How to use it:** Select the element, open **Inf SSR**, and adjust **Timeout** when necessary. Avoid changing it without a reason.

### Complete example: Requesting WordPress posts

Suppose you want to configure an element to request posts from your WordPress site.

1. Select the element.
2. Open **Inf SSR**.
3. Enter your posts endpoint.
4. Select `GET`.
5. Add the headers your endpoint requires.
6. Set **Item Var Name** to `postsResponse`.
7. Inspect the response. If it is a direct array, you may not need a data path.
8. Adjust the timeout if necessary.

Example configuration:

```text
Url: https://example.com/wp-json/wp/v2/posts
Method: GET
headers: Accept = application/json
Body: Not applicable for this GET example
Item Var Name: postsResponse
Data path: Leave empty if the response is a direct array
Timeout: Use the default unless adjustment is needed
```

Replace the example domain with your site. Configure the request to match the endpoint's actual requirements and response structure.

**When to use it:** Use Inf SSR when you need to configure a server request and specify how its response should be identified or accessed.

## 5. Inf Pagination

**Inf Pagination** connects a pagination element to a saved query and configures which pagination controls and page indicators are allowed.

### How to use Inf Pagination

1. Create and save the query whose results you want to paginate.
2. Select the pagination element on the canvas.
3. Open **Traits** and find **Inf Pagination**.
4. Under **Query ID**, select the saved query.
5. Set **Pagination Query Var** to a meaningful variable name.
6. Configure **Mid Size** and **End Size**.
7. Enable or disable **Allow Numbers** and **Allow Prev Next** according to the navigation you want.
8. Choose whether to show dots or all pages.
9. Review the pagination element to make sure it is connected to the intended query.

### Field guide

**Query ID**

Select the saved query that the pagination element should control.

**Pagination Query Var**

Enter the variable name associated with pagination for that query.

**Mid Size**

Set the middle size of the pagination display.

**End Size**

Set the end size of the pagination display.

**Allow Numbers**

Enable this setting if numeric page navigation should be allowed.

**Allow Prev Next**

Enable this setting if previous and next navigation should be allowed.

**Show Dots**

Choose whether pagination dots are displayed. This setting is enabled by default.

**Show All Pages**

Choose whether all pages are displayed. This setting is disabled by default.

### Example: Paginating a Products query

Suppose your project contains a saved query named `Products`, and you want a pagination element connected to it.

1. Select the pagination element.
2. Open **Traits** and locate **Inf Pagination**.
3. Choose `Products` under **Query ID**.
4. Set **Pagination Query Var** to `productsPage`.
5. Set **Mid Size** to `2`.
6. Set **End Size** to `1`.
7. Enable **Allow Numbers**.
8. Enable **Allow Prev Next**.
9. Keep **Show Dots** enabled and **Show All Pages** disabled.

Example configuration:

```text
Query ID: Products
Pagination Query Var: productsPage
Mid Size: 2
End Size: 1
Allow Numbers: Enabled
Allow Prev Next: Enabled
Show Dots: Enabled
Show All Pages: Disabled
```

The query name must match an available saved query. The sizes and display options are example settings; adjust them to suit your pagination layout.

**When to use it:** Use Inf Pagination when a pagination element needs to be associated with a particular saved query.

## 6. Inf If

**Inf If** associates an element with a saved condition from your project's configuration.

### How to use Inf If

1. Make sure the condition you want to use has already been created in the project.
2. Select the element to which you want to associate the condition.
3. Open **Traits** and find **Inf If**.
4. Open the **Condition** selector.
5. Choose the required saved condition.

### Field guide

**Condition**

Select the saved condition by its displayed name. The available options come from the project's saved condition definitions.

### Example: Selecting a featured-content condition

Suppose your project contains a saved condition named `Show Featured Content`.

1. Select the element that you want to associate with that condition.
2. Open **Traits**.
3. Find **Inf If**.
4. Under **Condition**, select `Show Featured Content`.

Example configuration:

```text
Condition: Show Featured Content
```

The condition must already exist in your project. Selecting it associates the element with that saved condition; configure the condition itself in the appropriate project settings.

**When to use it:** Use Inf If when an element needs to reference a condition that has already been saved in your project.

## 7. Which WordPress Trait should I use?

| What you want to do | Use |
|---|---|
| Configure a data-source expression and item variable names | **Inf For** |
| Connect an element to a saved query | **Inf Query** |
| Configure a server request and its response | **Inf SSR** |
| Connect pagination to a saved query | **Inf Pagination** |
| Associate an element with a saved condition | **Inf If** |

### Example workflow

Imagine you are building a WordPress page that displays products.

1. Use **Inf Query** to associate an element with your saved `Products` query.
2. Use **Inf For** when you need a data-source expression and item or index variable names.
3. Use **Inf Pagination** to connect a pagination element to the saved query.
4. Use **Inf SSR** when you need to configure a separate server request.
5. Use **Inf If** when an element should be associated with an existing saved condition.

These traits serve different purposes. Choose the one that matches the configuration you need rather than assuming one trait automatically configures the others.

## 8. Troubleshooting

**The query I need is missing.**

Check that the query has been created and saved in the current project's WordPress configuration.

**The condition I need is missing.**

Check that the condition exists in the project's saved condition definitions.

**Token suggestions do not appear in Inf For.**

Type `{{` in the **Inf For** field and check which tokens are available in your project.

**The server request does not return the expected data.**

Verify the URL, method, headers, body where applicable, and actual response structure. Check **Data path** if the required data is nested.

**The data path does not work.**

Compare the path with the response returned by the endpoint. For example, `data.products` only applies when the response actually contains a `data` property with a nested `products` property.

**Pagination is associated with the wrong query.**

Check **Query ID** and select the intended saved query. Review **Pagination Query Var** and the display settings.

**I selected a condition, but the element does not behave as expected.**

Verify that you selected the intended saved condition and that the condition itself has been configured appropriately in the project.

## Related Features

- **Traits** — learn how to configure general element properties.
- **Global Traits** — configure shared element behavior.
- **Looper** — learn about repeated content.
- **Symbols** — reuse shared elements.
- **Templates** — save and reuse element structures.
````

## File: workspace.md
````markdown
# Workspace

The **Workspace** is the main dashboard of Infinitely Studio. It is where you access your website projects, create new sites, import existing projects, and manage projects before opening the editor.

## 1. Understanding the Workspace

When you open the Workspace, you'll see your available projects displayed as cards. Each card provides a preview of the project, its name, and actions for managing it.

The Workspace is the starting point for organizing your work in Infinitely Studio.

## 2. Project Cards

Each project card contains the following elements:

### Project Preview

The preview image helps you recognize a project visually. If a custom preview isn't available, a default placeholder image may be displayed.

### Project Name

The project name appears below its preview.

To rename a project:

1. Double-click the project name.
2. Edit the text.
3. Click or move focus away from the field to save the new name.

Use descriptive names to make projects easier to identify, especially when working on multiple websites.

### Project Actions

Each project card provides three main actions.

- **Edit:** Open the project's management workflow.
- **Delete:** Remove the project after confirming the deletion.
- **Export:** Export the project as a downloadable package.

Deleting a project is a destructive action. For WordPress projects, the deletion workflow may also ask you to confirm removal of the associated WordPress configuration.

Export important projects before deleting them if you need a backup.

## 3. Creating a New Site

Use **New site** in the Workspace header to start creating a project.

Infinitely Studio supports different project types, including regular website projects and WordPress-connected projects.

The available setup options depend on the selected project type.

For the complete process, see [Creating Projects](creating-projects.md).

When no projects exist, the Workspace displays an empty state with an **Add New** button. Use it to open the project creation workflow.

## 4. Loading an Existing Site

Use **Load site** to import an existing Infinitely Studio project from a supported ZIP package.

This is useful when you want to restore a previously exported project or bring an existing project into your Workspace.

After selecting a file, Infinitely Studio processes the package and loads its project data.

**Important:** Use a compatible project export that contains the required Infinitely Studio project configuration. An arbitrary website ZIP is not necessarily a valid project package.

## 5. Dropbox Integration

The Workspace includes Dropbox integration for working with supported project files stored in your Dropbox account.

Depending on your connection state, you can:

- **Sign in to Dropbox** to connect your account.
- Browse available Dropbox project files.
- Load a project from Dropbox into the Workspace.
- Use the Dropbox sign-out action to disconnect your account.

Dropbox-related project cards can display a Dropbox indicator so you can recognize connected projects.

If Dropbox isn't connected, sign in before attempting to access its files.

## 6. Managing Your Projects

Use the Workspace to keep your projects organized.

Recommended practices:

- Give every project a clear, recognizable name.
- Export important projects before making destructive changes.
- Keep imported projects organized alongside your other work.
- Confirm the project name before deleting it.
- Use the project preview and name to identify the correct site before opening or managing it.

Project creation, page management, editing, and publishing have their own workflows and are covered in their respective documentation pages.

## 7. Infinitely Storage

Infinitely Studio manages project data through **Infinitely Storage**. Your projects are managed within the application, allowing you to return to your work from the Workspace.

For information about saving, exporting, and sharing projects, see [Saving, Exporting, and Sharing](saving-exporting-and-sharing.md).

## Next Steps

- [Getting Started](getting-started.md) — learn the basic workflow.
- [Editor Overview](overview.md) — understand the website editor.
- [Saving, Exporting, and Sharing](saving-exporting-and-sharing.md) — learn how to preserve and distribute your work.
````

## File: PLUGIN_ARCHITECTURE.md
````markdown
# Infinitely Studio — WordPress Plugin Architecture (condensed aggregate entry)

Full source: `/docs/PLUGIN_ARCHITECTURE.md`

Use this document for the plugin render pipeline, `inf_meta` states (`saved` and
`before_save`), token groups, hook filters, CPTs, and add-ons.

Important verification note: the bundled `infinitely-1.3.1.zip` snippet surface uses
`eval()`, arbitrary hook strings, and `inf_query_permission`. The hardened
nonce/catalog/validate/sandbox snippet design is **target architecture**, not verified
shipped behaviour. See the WordPress REST reference for snippets and route discovery.
````

## File: wordpress-rest-reference.md
````markdown
# WordPress REST Reference (condensed aggregate entry)

Full source: `/docs/wordpress-rest-reference.md`

- WordPress REST base: `/wp-json`; plugin namespace: `/wp-json/infinitely-api/v1`.
- Core routes live under `/wp-json/wp/v2/*`; discover the connected site before use.
- Known anomaly: `/wp-json/infinitley-api/v1/editor/write` uses the misspelled namespace.
- The plugin exposes REST only; there is no plugin-hosted MCP endpoint. The local MCP server is a separate builder extension; the desktop app exposes it on loopback HTTP/HTTPS and can create a temporary public HTTPS tunnel, all gated by the session token. Page edits must use the editor canvas or `editor/pages/<page>.html`, never generated preview files.
- Snippet CRUD/execute routes exist in bundled 1.3.1, but nonce/catalog/validate/sandbox are target architecture. Use dedicated snippet tools, not generic REST calls.
- Dynamic route discovery is authoritative; never invent a route.
````

## File: INFINITELY_WORDPRES_PLUGIN_COMPONENTS.md
````markdown
# Infinitely Studio — Component Builder Reference (condensed aggregate entry)

Full source: `/docs/INFINITELY_WORDPRES_PLUGIN_COMPONENTS.md`

Use this reference for component JSON, the `{{ }}` token syntax, context groups,
`inf-if-json`, `inf-for`, `inf-query`, `inf-pagination`, motions, interactions,
symbols, and complete examples. Token paths must be confirmed from the connected
site's token schema; the examples in this guide are not guarantees.
````

## File: wordpress-code-snippets.md
````markdown
# WordPress Code Snippets Builder (condensed aggregate entry)

Full source: `/docs/builder/wordpress-code-snippets.md`

Snippets are managed from the WordPress panel with dedicated snippet tools. In the
builder AI, use those tools and the plugin markdown; do not infer snippet behaviour
from generic REST routes. Generic MCP REST calls do not expose snippet routes so that
nonce bootstrap and validation cannot be bypassed.
````
