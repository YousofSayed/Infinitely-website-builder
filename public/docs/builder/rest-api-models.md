# REST API Models

**REST API Models** let you configure HTTP requests and keep their JSON responses in your Infinitely Studio project. Each model has a name, a variable name, a request URL, a method, and its response data.

You can use the model variables in supported code-editor contexts, including JavaScript expressions used by the editor's directives.

## 1. Open REST API Models

1. Open your project in Infinitely Studio.
2. Open the editor's main sidebar.
3. Select **REST API Models**.
4. Create a model or select an existing one to inspect its configuration and response.

## 2. Create a REST API Model

Each model has the following fields:

- **Name:** A readable name to identify the model in the manager.
- **Variable Name:** The JavaScript variable name used to reference the model's response in supported code contexts.
- **URL:** The endpoint to request.
- **Method:** The HTTP request method.
- **Headers:** Optional request headers.
- **Body:** Optional request body, depending on the method.
- **Response:** The JSON data returned by the endpoint. Infinitely Studio fetches and stores this response when the model is created or imported if a response is not already present.

For example, imagine you want to retrieve a list of posts from an endpoint that returns JSON:

```json
[
  {
    "title": "Getting Started",
    "content": "Learn the basics."
  },
  {
    "title": "Working with Projects",
    "content": "Organize your work."
  }
]
```

You could configure a model like this:

| Field | Example |
|---|---|
| Name | Posts |
| Variable Name | `posts` |
| URL | `https://example.com/api/posts` |
| Method | `GET` |

Use a real endpoint that returns JSON when configuring your own model. The example domain above is illustrative.

## 3. Understanding the response data

The response is important because it contains the actual data returned by the request. The variable name gives supported code contexts a way to refer to that data.

For the example above, the model variable is `posts`. In a supported JavaScript code-editor context, you can access the first post's title with:

```js
posts[0].title
```

You can access its content with:

```js
posts[0].content
```

And you can access the second post's title with:

```js
posts[1].title
```

These expressions assume the response is an array of objects with the properties shown in the example. Your property names and access pattern must match the JSON returned by your own endpoint.

**Important:** The Variable Name is `posts`, not `$posts`. Use the model's configured variable name in the supported code-editor context. Do not add `$` merely because an older feature used that prefix.

## 4. Request methods, headers, and body

Choose the request method appropriate for your endpoint.

- **GET:** Retrieve data from an endpoint.
- **Other supported methods:** Choose the method required by your API. Methods that send data may also require headers or a request body.

Headers can be used for values required by the endpoint, such as an authorization header or a content type.

For example, an endpoint might require a JSON content type:

```json
{
  "Content-Type": "application/json"
}
```

Only add headers that your endpoint actually requires. Follow the API's documentation for authentication and request-body formatting.

## 5. Using REST API Model variables in code

The code editor can make REST API Model variables available in its JavaScript context when the relevant context option is enabled.

For example, with a model whose Variable Name is `posts`, a JavaScript expression can read its first item's title:

```js
posts[0].title
```

A directive that accepts a JavaScript expression can use a model variable when its editor context is configured to allow REST API Model variables. The exact expression depends on the directive and the data returned by the endpoint.

Do not assume every input, code field, or editor feature automatically has access to model variables. Availability depends on the context enabled for that field.

## 6. REST API Models and the Looper

REST API Models are also connected to the Looper functionality. The Looper can use a URL and optional headers to fetch JSON data and associate the resulting data with a model.

When configuring a loop, ensure the endpoint returns the collection your design needs. The data structure determines which properties are available to the elements inside the loop.

For example, if the endpoint returns an array of posts, each item might contain `title` and `content`. Those properties can be used according to the loop's supported data-binding and directive configuration.

See **Looper** for instructions on configuring loop URLs, headers, names, and child elements.

## 7. Import and export a model

REST API Models can be exported as JSON files and imported again.

### Export

1. Open **REST API Models**.
2. Select the model.
3. Use its export option to save the model as a JSON file.

The exported data includes the model configuration and its parsed response, along with the `rest-model` type marker.

### Import

1. Open **REST API Models**.
2. Choose the model import option.
3. Select a previously exported model JSON file.

Infinitely Studio validates that the file has the expected `rest-model` type marker. When importing a model without an existing response, the editor attempts to fetch its response from the configured endpoint.

Imported models still depend on the endpoint being reachable and returning valid JSON.

## 8. Delete a model

1. Open **REST API Models**.
2. Find the model you want to remove.
3. Use the model's delete action.

Before deleting a model, check whether your code or Looper configuration depends on its variable name or data. Removing a model can leave those references without the data they expect.

## 9. Troubleshooting

**The model has no response**

- Check that the URL is correct.
- Verify that the endpoint is reachable.
- Check whether the endpoint requires headers or a request body.
- Ensure the endpoint returns valid JSON.

**The request fails while offline**

The editor checks connectivity before fetching model responses. Create or refresh the response while online.

**A property evaluates to an unexpected value**

Inspect the actual JSON response. Make sure the property exists and that the response has the structure your expression expects. For example, `posts[0].title` requires an array whose first object contains a `title` property.

**The variable is unavailable in a code field**

Check whether that field enables REST API Model context. Not every code editor field enables it automatically.

**The endpoint changes but the stored response does not**

The model-fetching code skips a model when it already has a response. If you need fresh data, verify the model's current response and the refresh behavior available in your workflow.

## Recommended workflow

1. Configure the model's name, variable name, URL, and method.
2. Add the headers or body required by the endpoint.
3. Confirm that the response contains the expected JSON structure.
4. Use the configured variable name in a supported code-editor context.
5. Test the relevant directives or Looper configuration with the actual response data.
6. Export the model if you need to reuse its configuration in another project.