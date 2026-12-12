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

Open the **Files Manager** (Media Manager) to manage project assets.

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
| Manage project files | Files Manager (Media Manager) |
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