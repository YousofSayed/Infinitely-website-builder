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