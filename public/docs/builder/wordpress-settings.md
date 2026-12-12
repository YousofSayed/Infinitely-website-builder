# WordPress Settings

WordPress Settings lets you view and modify supported settings for the connected WordPress site directly from Infinitely Studio.

The settings are organized into groups, making it easier to manage general site information, writing defaults, reading preferences, discussion behavior, image sizes, and permalink structure.

## 1. Open WordPress Settings

1. Open your project in WordPress mode.
2. Open the WordPress panel navigation.
3. Select **Settings**.
4. Wait for the settings to load.
5. Expand a settings group to view its options.
6. Change the values you want to update.
7. Click **Save** to submit your changes.

The panel also includes search and reload controls. Use search to find a setting by its title, group, or setting key.

**Important:** Changing a field updates the values shown in the panel, but you must click **Save** to submit your changes.

## 2. General Settings

The General group contains the site's basic information and regional preferences.

| Setting | What it controls |
|---|---|
| Site Title | The site's name. |
| Tagline | The site's short description. |
| Site URL | Displays the site's URL. This field is marked read-only in the configuration. |
| Admin Email | The site's administration email address. |
| Timezone | The timezone used for site date and time settings. |
| Date Format | The format used to display dates. |
| Time Format | The format used to display times. |
| Week Starts On | The day considered the first day of the week. |
| Language | The site's configured language. |

### Example: Configure site information

1. Expand **General**.
2. Enter your preferred **Site Title**.
3. Update the **Tagline**.
4. Check the **Admin Email**.
5. Select the appropriate timezone.
6. Choose the date and time formats you want.
7. Click **Save**.

### Timezone options

The configured options include UTC and selected timezones from the Americas, Europe, Asia, Australia, and the Pacific.

Choose the timezone appropriate for your site's audience and publishing schedule.

### Date and time formats

The available date formats include:

- `F j, Y`
- `Y-m-d`
- `m/d/Y`
- `d/m/Y`
- `jS F Y`

The available time formats include:

- `g:i a`
- `g:i A`
- `H:i`

For example, `H:i` uses a 24-hour time format.

### Language options

The configured choices include English (default), Arabic, French, German, Spanish, Italian, Japanese, Korean, Brazilian Portuguese, Russian, and Simplified Chinese.

The exact options available in the panel are determined by the configuration and the connected site's supported settings.

## 3. Writing Settings

The Writing group controls selected defaults used when creating content.

| Setting | What it controls |
|---|---|
| Use Smilies | Whether supported text emoticons are converted into graphical smilies. |
| Default Category | The default category assigned to new posts. |
| Default Post Format | The default post format for new posts. |

### Use Smilies

Choose **Yes** to enable the configured smilies behavior, or **No** to disable it.

### Default Category

The category selector retrieves categories from the connected WordPress site.

To change the default category:

1. Expand **Writing**.
2. Open **Default Category**.
3. Select the category you want to use.
4. Click **Save**.

### Default Post Format

The available choices include:

- Standard
- Aside
- Chat
- Gallery
- Link
- Image
- Quote
- Status
- Video
- Audio

Select the format that best matches the type of content you publish most frequently.

### Example: Configure writing defaults

For a blog that publishes standard articles in a particular category:

1. Set **Use Smilies** according to your preference.
2. Choose the appropriate **Default Category**.
3. Set **Default Post Format** to Standard.
4. Click **Save**.

These settings configure defaults; they do not automatically change the format or category of every existing post.

## 4. Reading Settings

The Reading group controls the site's front-page configuration and selected content-display defaults.

| Setting | What it controls |
|---|---|
| Show On Front | Chooses between displaying the latest posts and using a static page as the front page. |
| Page On Front | Selects the page used as the front page when a static page is selected. |
| Page For Posts | Selects the page used to display posts when a static page is selected. |
| Posts Per Page | Configures the number of posts displayed per page. |
| Posts Per RSS | Configures the number of items included in RSS feeds. |
| RSS Use Excerpt | Chooses between excerpts and full content in RSS feeds. |

### Show On Front

The configured options are:

- **Your latest posts** — uses the latest posts as the front page.
- **A static page** — uses a selected page as the front page.

### Page On Front

Use this setting to select the page displayed as the site's front page when **Show On Front** is set to a static page.

The selector retrieves available pages from WordPress.

### Page For Posts

Use this setting to select the page assigned to display the posts listing when using a static front page configuration.

This selector also retrieves available pages from WordPress.

### Example: Use a static front page

1. Expand **Reading**.
2. Set **Show On Front** to **A static page**.
3. Select the desired page under **Page On Front**.
4. Select the desired posts page under **Page For Posts**.
5. Configure **Posts Per Page** if needed.
6. Click **Save**.

Choose the front page and posts page according to your site's structure.

### Posts Per Page

Enter a value between `1` and `100`.

For example, enter `10` to configure ten posts per page.

### Posts Per RSS

Enter a value between `1` and `100` to configure the number of items included in RSS feeds.

### RSS Use Excerpt

Choose between:

- **Yes (Excerpt only)** — use excerpts.
- **No (Full content)** — use the full content.

The appropriate choice depends on how much content you want to expose through your site's feeds.

## 5. Discussion Settings

The Discussion group exposes two default comment and ping settings.

| Setting | What it controls |
|---|---|
| Default Ping Status | The default status for pings on new content. |
| Default Comment Status | The default comment status for new content. |

Both settings offer:

- **Open**
- **Closed**

### Example: Disable comments by default

1. Expand **Discussion**.
2. Set **Default Comment Status** to **Closed**.
3. Configure **Default Ping Status** according to your requirements.
4. Click **Save**.

These are default settings. Do not assume that changing them automatically updates the status of all existing content.

## 6. Media Settings

The Media group controls the configured dimensions for generated image sizes and thumbnail cropping.

| Setting | What it controls | Allowed range |
|---|---|---|
| Thumbnail Width | Thumbnail width in pixels. | 0–2000 |
| Thumbnail Height | Thumbnail height in pixels. | 0–2000 |
| Crop Thumbnails | Whether thumbnails are cropped to the exact configured dimensions. | Yes / No |
| Medium Size Width | Medium image width in pixels. | 0–4000 |
| Medium Size Height | Medium image height in pixels. | 0–4000 |
| Large Size Width | Large image width in pixels. | 0–8000 |
| Large Size Height | Large image height in pixels. | 0–8000 |

### Crop Thumbnails

Choose between:

- **Yes (Crop to exact size)** — configures thumbnails to be cropped to the specified dimensions.
- **No (Proportional scaling)** — configures proportional scaling instead of exact-size cropping.

### Example: Configure thumbnail dimensions

Suppose you want thumbnails configured for a compact card layout.

1. Expand **Media**.
2. Set **Thumbnail Width** to `300`.
3. Set **Thumbnail Height** to `200`.
4. Choose the appropriate **Crop Thumbnails** option.
5. Configure the medium and large image sizes if needed.
6. Click **Save**.

These settings configure WordPress image-size behavior. They do not automatically resize every existing image file or change the CSS dimensions of images in your page design.

## 7. Permalink Settings

The Permalinks group controls the configured URL structure for posts and the base paths used for category and tag archives.

| Setting | What it controls |
|---|---|
| Permalink Structure | Selects the configured permalink pattern. |
| Category Base | Configures the category URL base. |
| Tag Base | Configures the tag URL base. |

### Permalink Structure

The configured options include:

| Option | Pattern |
|---|---|
| Plain | `?p=123` |
| Day and name | `/%year%/%monthnum%/%day%/%postname%/` |
| Month and name | `/%year%/%monthnum%/%postname%/` |
| Post name | `/%postname%/` |
| Numeric | `/archives/%post_id%` |

The pattern determines how post URLs are structured.

### Category Base

Enter the base path you want to use for category URLs. The configured placeholder is `category`.

### Tag Base

Enter the base path you want to use for tag URLs. The configured placeholder is `tag`.

### Example: Use post-name permalinks

1. Expand **Permalinks**.
2. Set **Permalink Structure** to **Post name**.
3. Adjust **Category Base** or **Tag Base** only if you need custom archive paths.
4. Click **Save**.

**Caution:** Changing permalink settings can affect existing URLs and incoming links. Review the site's URL structure before saving changes on a live website.

## 8. Search for a Setting

The Settings panel includes a search control.

To find a setting:

1. Open **Settings**.
2. Enter a word such as `timezone`, `posts`, or `thumbnail`.
3. Review the matching settings.
4. Change the required value.
5. Click **Save**.

Search matches setting titles, group names, and setting keys.

Clear the search to restore the complete settings list.

## 9. Reload Settings

Use the reload control in the Settings panel when you need to refresh the displayed settings from WordPress.

Wait for the reload to finish before editing or saving values. The panel displays a loading state while settings are being loaded, refreshed, or saved.

## 10. Save Changes

After editing the settings:

1. Review the changed values.
2. Click **Save** at the bottom of the panel.
3. Wait for the operation to finish.
4. Confirm that the success notification appears.

If saving fails, the panel displays an error notification.

**Important:** A successful save confirms that the settings update operation completed. For settings that affect the public site, verify the result on the WordPress site itself.

## 11. Troubleshooting

### A setting is missing

- Expand the relevant settings group.
- Clear the search field.
- Search using the setting's title or key.
- Reload the settings if the expected value is still missing.

### A page selector has no options

The Page On Front, Page For Posts, and Default Category selectors retrieve their options from WordPress.

Check that the connected site contains pages or categories and that they can be retrieved successfully.

### Changes disappear after reloading

- Make sure you clicked **Save**.
- Wait for the save operation to finish.
- Check for a failure notification.
- Reload the settings and verify whether the new values persisted.

### The Site URL cannot be edited

The Site URL field is configured as read-only in Infinitely Studio's settings definition.

### Image sizes do not look different on existing images

The settings configure WordPress image-size behavior. Existing image files may require separate regeneration or processing, depending on the site's configuration.

### Permalink changes affect URLs

Review the selected permalink structure and test the resulting URLs on the connected WordPress site. Update affected links or redirects where necessary.

## Related Features

- **WordPress Queries** — Configure saved queries for retrieving WordPress content.
- **WordPress Conditions** — Create reusable conditional rules.
- **WordPress Traits** — Configure WordPress-specific element behavior.
- **Infinitely Storage** — Understand how project data is stored locally in Infinitely Studio.