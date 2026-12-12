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