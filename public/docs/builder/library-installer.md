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

**Defer and Async are independent checkboxes** — you can enable both at the same time (a deferred async script starts downloading early but keeps its execution order). Avoid async when a script must execute after another library has initialized.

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