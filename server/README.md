# Server

The server side of AI React Date Picker: an ASP.NET Core handler that turns an admin's chat request into a validated settings object. Config mode in the browser posts each request here. The handler calls the LLM, checks its answer against the same JSON Schema the browser uses, and answers with the new settings or "not supported". It holds the LLM API key, so the browser never sees it.

Everything here is one .NET 10 solution, `AiReactDatePicker.Server.slnx`.

## What's in it

| Project | What it is | Who uses it |
|---|---|---|
| [`src/AiReactDatePicker.Server`](src/AiReactDatePicker.Server/README.md) | The handler: `AddAiComponentConfig` and `MapAiComponentConfig`, the chat flow, schema validation. NuGet package `AiReactDatePicker.Server`. | .NET customers |
| [`src/AiReactDatePicker.Server.EntityFrameworkCore`](src/AiReactDatePicker.Server.EntityFrameworkCore/README.md) | Optional storage: tables for saved configs and version history, and load and save endpoints. NuGet package `AiReactDatePicker.Server.EntityFrameworkCore`. | .NET customers who want ready-made storage |
| [`src/AiReactDatePicker.Server.Container`](src/AiReactDatePicker.Server.Container/README.md) | The handler as a container image, set up with environment variables. Image `ai-react-date-picker-server`; not a NuGet package. | Customers whose backend is not .NET |
| `samples/SampleHost` | A small app that hosts the handler (and, optionally, the storage) with Claude as the model, for local development. | Contributors, and the demo app |
| `tests/AiReactDatePicker.Server.Tests` | Unit and endpoint tests of the handler, including the validation cases shared with the browser. | Contributors |
| `tests/AiReactDatePicker.Server.EntityFrameworkCore.Tests` | Tests of the storage package. | Contributors |
| `tests/AiReactDatePicker.Server.Container.Tests` | Tests of the container's settings and authorization, without Docker. | Contributors |
| `postman/` | Live checks of the sample host's endpoints. | Contributors |

Each project has one name for its folder, project file, assembly, root namespace and (when packed) package, and namespaces follow folders. Inside `src/AiReactDatePicker.Server`, generic code (chat, validation, endpoint, the component registry) is in `Chat/`, `Validation/`, `Contracts/` and `Components/`, and the date picker is in `DatePicker/` (namespace `AiReactDatePicker.Server.DatePicker`). A host adds each component explicitly: `AddAiComponentConfig(...).AddDatePicker()`. The setup methods, the `AiComponentConfig` settings section and the storage keep generic names, because they will be shared by later components; the generic code moves into a core package with a neutral name once a second component is built.

## How it connects

```text
demo app (npm run dev) ──/api──▶ SampleHost :5180 ──▶ AiReactDatePicker.Server ──▶ LLM (IChatClient)
                                     │                     │
                                     └─▶ ...EntityFrameworkCore (optional)
                                                           └─ embeds schemas/react-datepicker.config.schema.json

customer's .NET app ──▶ AiReactDatePicker.Server (NuGet), optionally ...EntityFrameworkCore
customer's other backend ──▶ AiReactDatePicker.Server.Container (Docker image, built from AiReactDatePicker.Server)
```

- The handler embeds the config schema from the repository's [`schemas/`](../schemas/README.md) folder, the same file the npm package uses, so browser and server validate alike.
- The handler never chooses the model. The host registers any `IChatClient`, which holds the API key; SampleHost registers Claude.
- The handler does not start without an `Authorize` hook supplied by the host.

## Run the tests

Requires the .NET 10 SDK. In this folder:

```bash
dotnet test        # all three test projects; no API key needed (the tests use a fake chat client)
```

## Run the sample host

```bash
# once: store your Anthropic API key (it stays outside the repository)
dotnet user-secrets set "Anthropic:ApiKey" "<your key>" --project samples/SampleHost

# optional: use another model (default claude-sonnet-5-5)
dotnet user-secrets set "Anthropic:Model" "claude-opus-5-5" --project samples/SampleHost

dotnet run --project samples/SampleHost       # http://localhost:5180, POST /api/ai-config
```

- The model is `Anthropic:Model`, read like the key: user secrets or an environment variable (`Anthropic__Model`) override the default in `samples/SampleHost/appsettings.json`. The host logs `Using model ...` at start-up.
- Without a key the host still starts; chat requests then answer 502.
- `AiComponentConfig:RequireToolCall` (default `false`) forces the model to call a tool. Leave it off for Claude Sonnet 5.5, Claude Opus 5.5 and Claude Fable 5.1 and later: they reject forced tool calls, and every request would answer 502.
- The sample's `Authorize` hook allows requests from this machine only. A real app uses its own login check, for example `http => http.User.IsInRole("Admin")`.
- With the host running, `npm run dev` at the repository root starts the demo, which forwards `/api` here.
- Live checks: `postman collection run server/postman/ai-config.postman_collection.json` from the repository root. The "Live model" folder needs the key, and the "Storage" folder needs the storage below.

### With the optional storage

Give the sample a SQLite connection string and create its tables with `dotnet ef` (pinned as a local tool), as a customer would:

```bash
dotnet tool restore
dotnet user-secrets set "ConnectionStrings:ComponentConfigs" "Data Source=component-configs.db" --project samples/SampleHost
dotnet dotnet-ef database update --project samples/SampleHost
dotnet run --project samples/SampleHost       # adds GET and PUT /api/ai-config/storage/{componentType}/{componentId}
```

The sample's migration is in `samples/SampleHost/Migrations`; the package itself ships none. Remove the user secret to turn the storage off again. The demo app keeps its configs in local storage either way.

## Build the packages and the image

```bash
dotnet pack -c Release -o ../artifacts/nuget   # AiReactDatePicker.Server and AiReactDatePicker.Server.EntityFrameworkCore, 0.1.0
```

Each package holds its DLL, XML docs and its README; debug symbols are in the matching `.snupkg`.

Released versions of `AiReactDatePicker.Server` come from nuget.org (see [Releasing](../CONTRIBUTING.md#releasing)). To try an unreleased change, or the storage package, which is not released yet, in another app, add that folder as a package source, then add the package. This changes your user NuGet config; remove it later with `dotnet nuget remove source ai-react-date-picker-local`.

```bash
dotnet nuget add source <path to artifacts/nuget> --name ai-react-date-picker-local
dotnet add package AiReactDatePicker.Server --version 0.1.0
```

The container image is built from the repository root, because it needs `schemas/`. Docker is needed to build it:

```bash
docker build -f server/src/AiReactDatePicker.Server.Container/Dockerfile -t ai-react-date-picker-server .
```

How to use each package and the image, including rate limiting, is in its own README (linked in the table above). All are MIT-licensed. `AiReactDatePicker.Server` is published to nuget.org; the storage package and the container image are not published yet.

## Shared settings

`Directory.Build.props` sets .NET 10, nullable reference types and warnings as errors for every project, and makes projects not packable unless they opt in. `global.json` pins the SDK and the test runner, and `dotnet-tools.json` pins `dotnet-ef`. They apply to everything under `server/`, which is why the sample and the tests live here rather than in `apps/`.
