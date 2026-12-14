# AiReactDatePicker.Server

An ASP.NET Core handler that lets a chat agent change the configuration of a UI component (react-datepicker first). The model only produces a settings object; it never writes component code. Every change is validated against the component's JSON Schema before it is returned. If the component cannot do what was asked, the answer is "not supported".

The package is a preview under the MIT licence: while its version is `0.x`, a minor version may include breaking changes, listed in its release notes. Use the same version as the npm package `ai-react-date-picker`; the two are released together. Not affiliated with react-datepicker or Meta.

## Install

```bash
dotnet add package AiReactDatePicker.Server
```

Requires .NET 10 and ASP.NET Core. The setup methods (`AddAiComponentConfig`, `MapAiComponentConfig`) and the `AiComponentConfig` settings section keep a generic name, because they will be shared by later components; `.AddDatePicker()` adds the date picker to them. They sit in the standard ASP.NET Core namespaces, so no `using` line is needed.

## Use

```csharp
using Microsoft.Extensions.AI;

var builder = WebApplication.CreateBuilder(args);

// Any IChatClient. Your app holds the API key; the handler never reads it.
builder.Services.AddChatClient(services => CreateYourChatClient(services));

builder.Services.AddAiComponentConfig(options =>
{
    // Required: who may change component settings (and spend your LLM key).
    options.Authorize = http => http.User.IsInRole("Admin");
}).AddDatePicker(); // the components it may configure

var app = builder.Build();

app.MapAiComponentConfig("/api/ai-config")
   .RequireRateLimiting("ai-config"); // your own policy: each request can cost up to two model calls

app.Run();
```

- `Authorize` is required. Without it the app fails at startup. When it returns false the endpoint answers 401 for an anonymous user and 403 otherwise.
- `MapAiComponentConfig` maps `POST <pattern>` and returns the endpoint builder, so you can add rate limiting, CORS or other policies.
- The JSON Schema for each component is embedded in the assembly; nothing is read from disk.

## Options

Set them in `AddAiComponentConfig(options => ...)`, or the number and time settings in the `AiComponentConfig` configuration section.

| Option | Default | Meaning |
| --- | --- | --- |
| `Authorize` | none (required) | Decides who may use the endpoint. |
| `MaxRequestLength` | 500 | Longest request text accepted, in characters (1 to 2000). |
| `MaxFixAttempts` | 1 | How often invalid model output is sent back with the errors before the change is rejected (0 to 3). |
| `LlmTimeout` | 60 seconds | How long one model call may take before the endpoint answers 504. |
| `RequireToolCall` | false | Forces the model to call a tool. Leave it off for models that reject forced tool calls. |
| `TimeProvider` | system clock | Source of today's date and of the timeout clock. |

## Responses

| Status | Meaning |
| --- | --- |
| 200 | A validated config, or a "not supported" answer. |
| 400 | The request is malformed. |
| 401 / 403 | `Authorize` returned false. |
| 422 | The model's config still failed validation after the fix attempts. |
| 502 | The model call failed. |
| 504 | The model call timed out. |
