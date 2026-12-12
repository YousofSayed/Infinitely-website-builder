# WordPress Traits

WordPress Traits provide controls for connecting elements to data sources, saved queries, server requests, conditions, and pagination.

They are available on regular elements in **WordPress mode**, except for the page wrapper. The available fields depend on the selected element and its configuration.

## 1. Where to find WordPress Traits

1. Open your project in **WordPress mode**.
2. Select the element you want to configure on the canvas.
3. Open the **Traits** panel.
4. Find the WordPress-specific sections:
   - **Inf For**
   - **Inf Query**
   - **Inf SSR**
   - **Inf Pagination**
   - **Inf If**

Choose the section that matches what you want the element to do.

## 2. Inf For

**Inf For** configures a data source for an element and defines the variable names associated with its current item and index.

### How to use Inf For

1. Select the element that needs a data source.
2. Open **Traits** and find **Inf For**.
3. Click the **Inf For** field.
4. Type `{{` to display available token suggestions.
5. Choose a token that represents the data source you want to use.
6. Set **Inf For Item** to a meaningful name for the current item.
7. Set **Inf For Index Value** to a name for the current item's index, if you need one.
8. Use the configured tokens when working with the element's data.

### Field guide

**Inf For**

Enter or select the data-source expression. Type `{{` to open token suggestions rather than guessing a token name.

**Inf For Item**

Enter the variable name associated with the current item. For example, use `product` when the source represents products.

**Inf For Index Value**

Enter the variable name associated with the current item's index. For example, use `productIndex`.

### Example: Configuring a product data source

Suppose your project already provides a token for the products you want to use.

1. Select the element that should use the product data.
2. In **Inf For**, type `{{` and select the appropriate available token.
3. Set **Inf For Item** to `product`.
4. Set **Inf For Index Value** to `productIndex`.

Your configuration would look like this:

```text
Inf For: {{select an available products token}}
Inf For Item: product
Inf For Index Value: productIndex
```

The token expression above is a placeholder, not a built-in token. Select the actual token offered by your project.

**When to use it:** Use Inf For when an element needs a data-source expression and named variables associated with the current item and index.

## 3. Inf Query

**Inf Query** connects an element to a query already defined in your project's WordPress configuration.

### How to use Inf Query

1. Make sure the query you need has been created and saved in the project.
2. Select the element you want to connect to that query.
3. Open **Traits** and find **Inf Query**.
4. Open the query selector and choose the saved query.
5. Enter a name in **Inf Query Item** to identify the current query item.
6. Repeat this configuration for other elements that need to reference the query or its item.

### Field guide

**Inf Query**

Select the saved query from the available options. The list is populated from the project's saved query definitions.

**Inf Query Item**

Enter a variable name associated with the query item. Choose a meaningful name that describes the data.

### Example: Connecting an element to a Products query

Suppose you have already saved a query named `Products`.

1. Select the element that should be associated with the query.
2. Open **Traits**.
3. Under **Inf Query**, select `Products`.
4. Under **Inf Query Item**, enter `product`.

The configuration should look like this:

```text
Inf Query: Products
Inf Query Item: product
```

Here, `Products` must be an actual saved query in your project. `product` is the item variable name you chose.

**When to use it:** Use Inf Query when the data you need is represented by an existing saved query.

## 4. Inf SSR

**Inf SSR** configures a server request and the response information associated with it. You can specify the endpoint, request method, headers, body, response variable name, data path, and timeout.

### How to use Inf SSR

1. Select the element that needs the server response.
2. Open **Traits** and find **Inf SSR**.
3. Enter the endpoint in **Url**.
4. Choose the required **Method**.
5. Add any required request headers.
6. If you select a supported write method, configure the **Body** using the JSON expected by the endpoint.
7. Set **Item Var Name** to the name you want associated with the response.
8. If the required data is nested in the response, enter its location in **Data path**.
9. Set **Timeout** if you need a different wait period.
10. Check the endpoint's actual response structure before choosing a data path.

### 4.1 Url

Enter the URL of the endpoint you want to request.

**Example:** To request WordPress posts from a site, enter:

```text
https://example.com/wp-json/wp/v2/posts
```

Replace `example.com` with your actual WordPress site's domain.

**How to use it:** Select the element, open **Inf SSR**, and paste your endpoint into **Url**. The endpoint must be accessible and support the request you configure.

### 4.2 Method

Choose the HTTP method supported by your endpoint.

**Example:** For a request that retrieves WordPress posts, select `GET` if that endpoint supports GET requests.

For an endpoint that creates a resource, select the appropriate supported write method instead.

**How to use it:** Open **Method** and select the method required by your endpoint. Do not choose a write method for a read-only endpoint.

### 4.3 headers

Use the **headers** property controls to configure the headers required by the endpoint.

**Example:** If the endpoint expects JSON, a relevant header may be:

```json
{
  "Accept": "application/json"
}
```

**How to use it:**

1. Open **headers**.
2. Add the header name and its value using the available property controls.
3. Add any other headers required by the endpoint.

Only include headers that your endpoint needs. If authentication is required, follow the endpoint's authentication requirements and avoid exposing private credentials in public page content.

### 4.4 Body

**Body** is a JSON text field shown for supported write methods.

**Example:** An endpoint that accepts a request to create a draft post might expect a body such as:

```json
{
  "title": "My Example Post",
  "status": "draft"
}
```

**How to use it:**

1. Select a supported write method under **Method**.
2. Enter the JSON expected by the endpoint in **Body**.
3. Make sure the property names and values match the endpoint's requirements.

This is an illustrative request body. Entering it into the field does not, by itself, create a post.

### 4.5 Item Var Name

Enter the variable name associated with the response data.

**Example:**

```text
Item Var Name: postsResponse
```

**How to use it:** Choose a descriptive name that makes the returned data easy to identify when working with the response's associated tokens.

### 4.6 Data path

Use **Data path** to identify the relevant data inside a nested response.

**Example A: The response contains a nested products array**

Suppose the endpoint returns:

```json
{
  "data": {
    "products": [
      {
        "name": "Example Product"
      }
    ]
  }
}
```

To identify the products array, enter:

```text
Data path: data.products
```

**Example B: The response is already an array**

If the endpoint returns the posts array directly, you may not need a nested data path. Leave it empty unless your response structure requires one.

**How to use it:** Inspect the actual response, identify the property containing the data you need, and enter its path. Do not copy `data.products` unless that path exists in your response.

### 4.7 Timeout

**Timeout** configures how long the request should wait. Its field hint specifies a default wait of 20 seconds.

**Example:** If you need to allow a slow endpoint more time, enter a suitable timeout value for your use case.

**How to use it:** Select the element, open **Inf SSR**, and adjust **Timeout** when necessary. Avoid changing it without a reason.

### Complete example: Requesting WordPress posts

Suppose you want to configure an element to request posts from your WordPress site.

1. Select the element.
2. Open **Inf SSR**.
3. Enter your posts endpoint.
4. Select `GET`.
5. Add the headers your endpoint requires.
6. Set **Item Var Name** to `postsResponse`.
7. Inspect the response. If it is a direct array, you may not need a data path.
8. Adjust the timeout if necessary.

Example configuration:

```text
Url: https://example.com/wp-json/wp/v2/posts
Method: GET
headers: Accept = application/json
Body: Not applicable for this GET example
Item Var Name: postsResponse
Data path: Leave empty if the response is a direct array
Timeout: Use the default unless adjustment is needed
```

Replace the example domain with your site. Configure the request to match the endpoint's actual requirements and response structure.

**When to use it:** Use Inf SSR when you need to configure a server request and specify how its response should be identified or accessed.

## 5. Inf Pagination

**Inf Pagination** connects a pagination element to a saved query and configures which pagination controls and page indicators are allowed.

### How to use Inf Pagination

1. Create and save the query whose results you want to paginate.
2. Select the pagination element on the canvas.
3. Open **Traits** and find **Inf Pagination**.
4. Under **Query ID**, select the saved query.
5. Set **Pagination Query Var** to a meaningful variable name.
6. Configure **Mid Size** and **End Size**.
7. Enable or disable **Allow Numbers** and **Allow Prev Next** according to the navigation you want.
8. Choose whether to show dots or all pages.
9. Review the pagination element to make sure it is connected to the intended query.

### Field guide

**Query ID**

Select the saved query that the pagination element should control.

**Pagination Query Var**

Enter the variable name associated with pagination for that query.

**Mid Size**

Set the middle size of the pagination display.

**End Size**

Set the end size of the pagination display.

**Allow Numbers**

Enable this setting if numeric page navigation should be allowed.

**Allow Prev Next**

Enable this setting if previous and next navigation should be allowed.

**Show Dots**

Choose whether pagination dots are displayed. This setting is enabled by default.

**Show All Pages**

Choose whether all pages are displayed. This setting is disabled by default.

### Example: Paginating a Products query

Suppose your project contains a saved query named `Products`, and you want a pagination element connected to it.

1. Select the pagination element.
2. Open **Traits** and locate **Inf Pagination**.
3. Choose `Products` under **Query ID**.
4. Set **Pagination Query Var** to `productsPage`.
5. Set **Mid Size** to `2`.
6. Set **End Size** to `1`.
7. Enable **Allow Numbers**.
8. Enable **Allow Prev Next**.
9. Keep **Show Dots** enabled and **Show All Pages** disabled.

Example configuration:

```text
Query ID: Products
Pagination Query Var: productsPage
Mid Size: 2
End Size: 1
Allow Numbers: Enabled
Allow Prev Next: Enabled
Show Dots: Enabled
Show All Pages: Disabled
```

The query name must match an available saved query. The sizes and display options are example settings; adjust them to suit your pagination layout.

**When to use it:** Use Inf Pagination when a pagination element needs to be associated with a particular saved query.

## 6. Inf If

**Inf If** associates an element with a saved condition from your project's configuration.

### How to use Inf If

1. Make sure the condition you want to use has already been created in the project.
2. Select the element to which you want to associate the condition.
3. Open **Traits** and find **Inf If**.
4. Open the **Condition** selector.
5. Choose the required saved condition.

### Field guide

**Condition**

Select the saved condition by its displayed name. The available options come from the project's saved condition definitions.

### Example: Selecting a featured-content condition

Suppose your project contains a saved condition named `Show Featured Content`.

1. Select the element that you want to associate with that condition.
2. Open **Traits**.
3. Find **Inf If**.
4. Under **Condition**, select `Show Featured Content`.

Example configuration:

```text
Condition: Show Featured Content
```

The condition must already exist in your project. Selecting it associates the element with that saved condition; configure the condition itself in the appropriate project settings.

**When to use it:** Use Inf If when an element needs to reference a condition that has already been saved in your project.

## 7. Which WordPress Trait should I use?

| What you want to do | Use |
|---|---|
| Configure a data-source expression and item variable names | **Inf For** |
| Connect an element to a saved query | **Inf Query** |
| Configure a server request and its response | **Inf SSR** |
| Connect pagination to a saved query | **Inf Pagination** |
| Associate an element with a saved condition | **Inf If** |

### Example workflow

Imagine you are building a WordPress page that displays products.

1. Use **Inf Query** to associate an element with your saved `Products` query.
2. Use **Inf For** when you need a data-source expression and item or index variable names.
3. Use **Inf Pagination** to connect a pagination element to the saved query.
4. Use **Inf SSR** when you need to configure a separate server request.
5. Use **Inf If** when an element should be associated with an existing saved condition.

These traits serve different purposes. Choose the one that matches the configuration you need rather than assuming one trait automatically configures the others.

## 8. Troubleshooting

**The query I need is missing.**

Check that the query has been created and saved in the current project's WordPress configuration.

**The condition I need is missing.**

Check that the condition exists in the project's saved condition definitions.

**Token suggestions do not appear in Inf For.**

Type `{{` in the **Inf For** field and check which tokens are available in your project.

**The server request does not return the expected data.**

Verify the URL, method, headers, body where applicable, and actual response structure. Check **Data path** if the required data is nested.

**The data path does not work.**

Compare the path with the response returned by the endpoint. For example, `data.products` only applies when the response actually contains a `data` property with a nested `products` property.

**Pagination is associated with the wrong query.**

Check **Query ID** and select the intended saved query. Review **Pagination Query Var** and the display settings.

**I selected a condition, but the element does not behave as expected.**

Verify that you selected the intended saved condition and that the condition itself has been configured appropriately in the project.

## Related Features

- **Traits** — learn how to configure general element properties.
- **Global Traits** — configure shared element behavior.
- **Looper** — learn about repeated content.
- **Symbols** — reuse shared elements.
- **Templates** — save and reuse element structures.
