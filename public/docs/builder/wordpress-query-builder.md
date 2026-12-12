# Query Builder

The **Query Builder** lets you create and configure saved WordPress queries in Infinitely Studio. A query defines which WordPress posts to retrieve and how to filter, order, and limit the results.

Saved queries can be selected by **Inf Query** and connected to **Inf Pagination** so you can display query results and provide navigation between pages.

## 1. Open Query Builder

1. Open a project in **WordPress mode**.
2. Open the **WordPress** panel.
3. Open **Query Builder**.
4. Select an existing query to edit it, or create a query if the creation option is available.

Each saved query has a name and an ID. The name helps you identify the query, while the ID connects it to other features.

## 2. Create a query

When no queries exist, Query Builder provides a **Query name** field and an **Add query** button.

1. Enter a descriptive name, such as `Latest Posts`.
2. Click **Add query**.
3. Open the newly created query.
4. Configure its settings.
5. Click **Save**.

Choose names that describe the results you want, such as `Latest Posts`, `Featured Products`, or `News by Category`.

## 3. Configure query settings

Query Builder organizes its settings into groups. Available settings include the following.

### General

Control which content types are retrieved and how many results are returned.

| Setting | Purpose |
|---|---|
| Post Type | Select the WordPress content types to query. |
| Post Status | Include published, draft, scheduled, private, or other supported statuses. |
| Posts Per Page | Set the number of results to retrieve. The description indicates that `-1` requests all posts. |
| Offset | Skip a specified number of results. |
| Paged | Set the requested page number. |
| Ignore Sticky Posts | Choose whether sticky posts should be ignored. |
| No Pagination | Configure whether the query disables pagination. |

**Example: Display recent published posts**

1. Set **Post Type** to `post`.
2. Set **Post Status** to `Published`.
3. Set **Posts Per Page** to `10`.
4. Set **Paged** to `1`.
5. Save the query.

This configures a query for ten published posts on the first page. The actual results depend on the WordPress site's content.

### Ordering

Control the order in which results are returned.

| Setting | Purpose |
|---|---|
| Order | Choose ascending (`ASC`) or descending (`DESC`) order. |
| Order By | Choose the field or method used to order results. |

Available ordering options include date, last modified, title, slug, post ID, author, parent, menu order, comment count, relevance, random order, metadata values, included-post order, and no ordering.

**Example: Show the newest posts first**

1. Set **Order By** to `Date`.
2. Set **Order** to `Descending`.
3. Save the query.

### Search

Filter results using a search term.

| Setting | Purpose |
|---|---|
| Search | Enter the text to search for. |
| Exact Search | Configure exact-match searching. |
| Sentence Search | Configure sentence-based searching. |
| Search Columns | Select the fields to search, such as title, excerpt, content, or slug. |

**Example: Search post titles and content**

1. Enter `website design` in **Search**.
2. Select `Title` and `Content` in **Search Columns**.
3. Configure exact or sentence searching if needed.
4. Save the query.

### Author

Filter results by authors.

| Setting | Purpose |
|---|---|
| Author ID | Select an author by ID. |
| Author Username | Select an author by username. |
| Include Authors | Include selected authors. |
| Exclude Authors | Exclude selected authors. |

Author options are populated from the available WordPress authors.

**Example: Show posts by selected authors**

1. Open the **Author** group.
2. Select the desired authors under **Include Authors**.
3. Save the query.

### Posts

Target specific posts or filter by post relationships.

| Setting | Purpose |
|---|---|
| Post ID | Select a specific post. |
| Post Slug | Select a post by its slug. |
| Include Posts | Include selected posts. |
| Exclude Posts | Exclude selected posts. |
| Post Parent | Filter by a parent post. |
| Include Parents | Include selected parent posts. |
| Exclude Parents | Exclude selected parent posts. |

**Example: Exclude specific posts**

1. Open the **Posts** group.
2. Select the posts under **Exclude Posts**.
3. Save the query.

The selected posts are configured to be excluded from the query results.

### Categories

Filter posts by categories.

| Setting | Purpose |
|---|---|
| Category ID | Select category IDs. |
| Category Slug | Enter category slugs. |
| Include Categories | Include selected categories. |
| Exclude Categories | Exclude selected categories. |

The **Category Slug** field supports comma-separated values for OR matching and `+` for AND matching.

**Example: Filter by category**

1. Open the **Categories** group.
2. Select a category under **Category ID**, or enter its slug under **Category Slug**.
3. Save the query.

### Tags

Filter posts by tags.

| Setting | Purpose |
|---|---|
| Tag ID | Select tag IDs. |
| Tag Slug | Enter tag slugs. |
| Include Tags | Include selected tags. |
| Exclude Tags | Exclude selected tags. |

The **Tag Slug** field supports comma-separated values for OR matching and `+` for AND matching.

**Example: Include selected tags**

1. Open the **Tags** group.
2. Select tags under **Include Tags**.
3. Save the query.

### Date

Filter posts using date components.

Available settings include **Year**, **Month**, **Day**, **Week**, **Hour**, **Minute**, and **Second**.

**Example: Filter posts by year**

1. Open the **Date** group.
2. Set **Year** to `2026`.
3. Save the query.

Use the other date fields when you need more specific date-based filtering.

### Meta Query

The **Meta Query** control lets you configure filters based on custom field values, including AND/OR logic.

**Example: Filter by a custom field**

1. Open the **Meta Query** group.
2. Configure the custom-field conditions in the Meta Query builder.
3. Choose the appropriate condition logic.
4. Save the query.

Use this when your WordPress content relies on custom fields rather than only standard post properties.

### Taxonomy Query

The **Taxonomy Query** control lets you configure taxonomy-based filtering, including categories, tags, and custom taxonomies.

**Example: Filter by a custom taxonomy**

1. Open the **Taxonomy Query** group.
2. Configure the taxonomy conditions.
3. Save the query.

Use this when a standard category or tag filter does not cover your requirements.

### Performance

The **Performance** group provides these settings:

- **Cache Results**
- **Update Post Meta Cache**
- **Update Post Term Cache**
- **No Found Rows**
- **Suppress Filters**

These options control aspects of query caching and execution. Change them only when you understand the effect on your query and the data your page requires.

### Results

The **Results** group contains:

| Setting | Purpose |
|---|---|
| Return Fields | Choose full post objects, post IDs only, or post ID-to-parent ID results. |
| Permission | Choose `Readable` or `Editable`. |

**Example: Return post IDs only**

1. Open the **Results** group.
2. Set **Return Fields** to `Post IDs Only`.
3. Save the query.

Use this when your intended workflow requires IDs rather than full post objects.

### Attachments

The **Post MIME Type** field filters attachments by MIME type.

**Example: Filter JPEG attachments**

1. Open the **Attachments** group.
2. Enter `image/jpeg` in **Post MIME Type**.
3. Save the query.

## 4. Save your changes

After configuring a query:

1. Click **Save** in the query editor.
2. Wait for the success notification.
3. If saving fails, check the WordPress connection and try again.

Unsaved changes are indicated in the query editor. The Save button is disabled when there are no pending changes or while a save operation is in progress.

In WordPress mode, saving also updates the project's `inf_config` WordPress option with the project configuration.

## 5. Manage saved queries

The saved-query list provides several actions.

- **Open a query:** Select its entry to edit its settings.
- **Copy Query ID:** Use the copy action to copy the query identifier.
- **Export Query:** Export the selected query as a JSON file named after the query.
- **Delete Query:** Remove the query after confirming the deletion.
- **Upload Query:** Import a previously exported query JSON file through the upload control available in the empty-query view.

Keep an exported copy before deleting a query you may need later.

## 6. Use a query with Inf Query

After saving a query, you can select it in the **Inf Query** traits of an element.

1. Select the element that should use the query.
2. Open its **Traits** panel.
3. Find **Inf Query**.
4. Select the saved query.
5. Configure **Inf Query Item** with the variable name you want to use for each query item.
6. Use the appropriate WordPress token settings to reference the content in your design.

For example, if you saved a query named `Latest Posts`, select it in **Inf Query** and use `post` as the item variable when that is the variable name you want to reference in your setup.

The query defines the content selection; the element's WordPress traits determine how that selection is connected to the page.

## 7. Connect a query to Inf Pagination

Use **Inf Pagination** when a page needs navigation for a saved query.

1. Select the element used for pagination.
2. Open its **Traits** panel.
3. Find **Inf Pagination**.
4. Set **Query ID** to the saved query you want to paginate.
5. Configure the pagination display settings.
6. Save your page.

For example, if the query is named `Latest Posts`, select that query under **Query ID**. This connects the pagination configuration to the saved query.

For the pagination controls to work correctly, ensure the query and pagination configuration refer to the same saved query.

## 8. Troubleshooting

**My query does not appear in Inf Query or Inf Pagination.**

- Confirm that the query has been created and saved.
- Check that you are editing the correct project.
- Reopen the trait selector after saving.

**My query changes are not saved.**

- Look for the unsaved-changes indicator.
- Click **Save** and wait for confirmation.
- Check the WordPress connection if saving fails.

**My query returns unexpected content.**

- Review Post Type and Post Status.
- Check search terms, author filters, categories, tags, and date conditions.
- Review the ordering and pagination settings.
- Check any Meta Query or Taxonomy Query conditions.

**I cannot find the Add Query option.**

The current implementation displays the Add query control in the empty-query view. If queries already exist and you need another one, check the available query-management controls in your current version.

## Related Features

- **WordPress Traits** — Configure Inf Query, Inf Pagination, and other WordPress-specific element traits.
- **Inf Query** — Connect an element to a saved query.
- **Inf Pagination** — Configure navigation for a saved query.
- **Inf For** — Configure WordPress content iteration and item variables.
- **Inf If** — Apply saved conditions to elements.