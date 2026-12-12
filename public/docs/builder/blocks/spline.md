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
