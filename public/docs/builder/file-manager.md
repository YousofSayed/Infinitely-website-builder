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