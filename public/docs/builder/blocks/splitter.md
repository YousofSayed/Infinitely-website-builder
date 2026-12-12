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