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