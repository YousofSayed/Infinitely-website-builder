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