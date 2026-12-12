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

