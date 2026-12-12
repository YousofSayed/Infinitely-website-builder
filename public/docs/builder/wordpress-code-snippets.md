# WordPress Code Snippets Builder

The **WordPress Code Snippets Builder** manages small pieces of PHP code on a connected WordPress site. It is available in the left panel for WordPress projects, next to the Queries and Conditions builders.

## Open the panel

1. Open a WordPress project.
2. In the left panel, switch to the WordPress view.
3. Select **WordPress Code Snippets Builder**.

Snippets are loaded from the site's `infinitely-api/v1/snippets` REST endpoints using the project's saved WordPress credentials. A REST nonce is fetched automatically and attached to mutating requests as `X-WP-Nonce`.

## Create a snippet

1. Type a name in the **Snippet name** field and choose **Add Snippet**.
2. Fill in the details:
   - **Name / Description** — identify the snippet.
   - **WordPress Hook** — pick a hook from the site catalog (`type`, `is_filter`, `args`, `accepted_args`, `source`, `description`). The panel also shows allowed variables, functions and constants, plus safety rules and limits from the catalog.
   - **Priority / Accepted Args** — control when the callback runs and how many arguments it receives. For non-manual hooks the server sets `accepted_args` from the catalog; only manual hooks allow an arbitrary count.
   - **Enabled** — disabled snippets stay stored but do not run.
   - **Is Filter** — enable filter return behavior. For non-manual hooks the server sets this from the catalog; only manual hooks allow you to change it.
   - **PHP Code** — edit the PHP body in the Monaco editor (`php` language). Do not include opening or closing PHP tags; the validator rejects them. Local variables created by assignment or `foreach` are allowed; superglobals, `$GLOBALS` and `$this` are blocked.
3. Choose **Validate** to check the code, then **Save**.

Saving always validates first. If validation reports errors, the snippet is not saved and the errors are shown in the panel.

## Manage snippets

The list view shows each snippet as a card with validation and enabled badges. Use the card actions to:

- Open a snippet for editing.
- Execute a saved snippet and inspect its output/return value.
- Delete a snippet (a confirmation is required first).

The **Back** button in the detail view returns to the list. Unsaved edits are indicated with an **Unsaved Changes** badge.

## Safety

Only snippet metadata and PHP source are stored. The builder never stores or renders generated HTML from the WordPress site. Execution results are displayed as plain text.

## Related

- [WordPress Query Builder](./wordpress-query-builder.md)
- [WordPress Conditions](./wordpress-conditions.md)
- [WordPress Tokens](./wordpress-tokens.md)
