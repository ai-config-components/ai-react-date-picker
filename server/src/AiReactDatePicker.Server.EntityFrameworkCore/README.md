# AiReactDatePicker.Server.EntityFrameworkCore

Optional storage for the `AiReactDatePicker.Server` handler: ready-made tables for each component's saved config and its version history, and load and save endpoints behind the same `Authorize` hook as the chat endpoint. It works like ASP.NET Identity: the package ships the model and the endpoints, and you create the tables in your own database with `dotnet ef`.

You don't need it. If you already store configs yourself, keep doing that: the components take `config` and `versions` from you and hand changes to `onSave`, whatever your storage.

The package is a preview under the MIT licence. Not affiliated with react-datepicker or Meta.

## Install

It is not on nuget.org yet: it will be released once its tables are settled, because after you create them with `dotnet ef`, a change to them means a migration in your app. Until then, build it from this repository (see the [server README](../../README.md#build-the-packages-and-the-image)) and add it from a local package source. The commands below are how it will be installed once released.

```bash
dotnet add package AiReactDatePicker.Server.EntityFrameworkCore
dotnet add package Npgsql.EntityFrameworkCore.PostgreSQL   # or your provider: SQL Server, SQLite, MySQL...
dotnet add package Microsoft.EntityFrameworkCore.Design     # for dotnet ef
```

The package depends on EF Core's relational layer only, never on a database provider. Requires .NET 10 and ASP.NET Core.

## Register

```csharp
builder.Services.AddAiComponentConfig(options =>
{
    options.Authorize = http => http.User.IsInRole("Admin"); // also guards the storage endpoints
}).AddDatePicker(); // the components it may configure

builder.Services.AddAiComponentConfigStorage(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("ComponentConfigs"),
        npgsql => npgsql.MigrationsAssembly("YourApp"))); // the migrations live in your project

var app = builder.Build();

app.MapAiComponentConfig("/api/ai-config");
app.MapAiComponentConfigStorage("/api/ai-config/storage");
```

- Keep the connection string in your configuration, user secrets or environment, never in source control.
- `AddAiComponentConfig` is required too: its `Authorize` hook guards both storage endpoints, and the app fails at startup without it.
- Set `MigrationsAssembly` to your own project, because the migrations are yours, not the package's.

## Create the tables

No migrations ship with the package, and nothing creates or changes tables when it is installed or when your app starts. Create them in your project:

```bash
dotnet ef migrations add AddComponentConfigStorage --context AiComponentConfigDbContext
dotnet ef database update --context AiComponentConfigDbContext
```

Or write a script for a DBA to review:

```bash
dotnet ef migrations script --context AiComponentConfigDbContext
```

If the tables are missing, the endpoints fail with EF Core's own error. When a new version of this package changes the model, its release notes say so: add a migration as you would for your own model.

### Tables

| Table | Key | Columns |
| --- | --- | --- |
| `ComponentConfigs` | `ComponentType`, `ComponentId` | `Config` (JSON as text), `UpdatedAt` (UTC), `Revision` (concurrency token) |
| `ComponentConfigVersions` | `Id` (64-bit identity) | `ComponentType`, `ComponentId` (foreign key to `ComponentConfigs`), `SavedAt`, `Summary`, `Config` (JSON as text) |

- JSON is plain text on every provider, never `jsonb` or another JSON type. Every config is validated against the component's schema before it is written.
- `SavedAt` is the browser's ISO 8601 UTC string (`2026-12-11T14:03:00.000Z`), stored as it came, so text order is time order. `ComponentConfigVersions` is indexed on `(ComponentType, ComponentId, SavedAt)`.
- `ComponentId` is up to 200 characters. There is one shared config per component id, for every user.

To use other names, set them before you create the migration:

```csharp
builder.Services.AddAiComponentConfigStorage(
    options => options.UseSqlServer(connectionString, sql => sql.MigrationsAssembly("YourApp")),
    storage =>
    {
        storage.Schema = "components";
        storage.ConfigsTable = "component_configs";
        storage.VersionsTable = "component_config_versions";
    });
```

## Endpoints

`MapAiComponentConfigStorage(pattern)` maps two endpoints and returns the route group, so you can add rate limiting, CORS or other policies.

**`GET {pattern}/{componentType}/{componentId}`** returns the component's config, its versions (oldest first) and its revision:

```json
{ "config": { "version": 1, "monthsShown": 2 }, "versions": [ { "savedAt": "2026-12-11T14:03:00.000Z", "summary": "Two months are shown.", "config": { "version": 1, "monthsShown": 2 } } ], "revision": 1 }
```

A component with nothing saved returns `{ "config": null, "versions": [], "revision": 0 }`, not a 404.

**`PUT {pattern}/{componentType}/{componentId}`** takes the `onSave` arguments plus the revision you loaded, and returns the new revision:

```json
{ "config": { "version": 1, "monthsShown": 3 }, "newVersions": [ { "savedAt": "2026-12-11T14:05:00.000Z", "summary": "Three months are shown.", "config": { "version": 1, "monthsShown": 3 } } ], "revision": 1 }
```

```json
{ "revision": 2 }
```

The config is written and the new versions are appended in one transaction: both or neither.

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ config, versions, revision }` or `{ revision }` | Loaded, or saved. |
| 400 | ProblemDetails | Unknown `componentType`, component id over 200 characters, a body that is not a save, or a config or version that is not valid (`errors` lists the problems, with paths such as `config.monthsShown` or `newVersions[0].savedAt`). |
| 401 / 403 | ProblemDetails | The `Authorize` hook said no (401 when not signed in). Checked before the body is read. |
| 409 | ProblemDetails | Someone else saved since this revision was loaded. Nothing was written; reload and make the change again. |

## In your own code

`IComponentConfigStore` is the same load and save as a service. Use it, for example, to load the config for a render-mode page on the server, without the admin-only endpoints:

```csharp
app.MapGet("/booking", async (IComponentConfigStore store, CancellationToken ct) =>
{
    var stored = await store.LoadAsync("datepicker", "booking-date", ct);
    return Results.Ok(new { datePickerConfig = stored.Config });
});
```

`SaveAsync` returns `Saved`, `Invalid`, `UnknownComponentType` or `Conflict`, and writes nothing unless it is `Saved`.

## Pruning old versions

The history is only ever added to, and the package never deletes it. To keep fewer versions, prune with your own SQL, for example on PostgreSQL:

```sql
DELETE FROM "ComponentConfigVersions" v
WHERE v."Id" NOT IN (
  SELECT "Id" FROM "ComponentConfigVersions" k
  WHERE k."ComponentType" = v."ComponentType" AND k."ComponentId" = v."ComponentId"
  ORDER BY k."SavedAt" DESC LIMIT 50);
```

## Not included

- Tenant or per-user columns. With tenants, put each tenant in its own database or schema, or store configs yourself.
- Storage in the container image for backends that are not .NET: the image stays stateless.
