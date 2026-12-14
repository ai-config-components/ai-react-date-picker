using System.Net;
using Anthropic;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.AI;

// A minimal app that hosts the AI component config handler, for local development with the web app.
// The API key comes from user secrets (Anthropic:ApiKey) or the ANTHROPIC_API_KEY environment variable;
// it is never in this repository and never sent to the browser.
var builder = WebApplication.CreateBuilder(args);

var model = builder.Configuration["Anthropic:Model"] is { Length: > 0 } configured ? configured : "claude-sonnet-5-5";
var apiKey = builder.Configuration["Anthropic:ApiKey"] ?? builder.Configuration["ANTHROPIC_API_KEY"];

builder.Services.AddProblemDetails();
builder.Services
    .AddChatClient(_ => new AnthropicClient { ApiKey = apiKey ?? string.Empty }.AsIChatClient(model, defaultMaxOutputTokens: 8192))
    .UseLogging();

builder.Services.AddAiComponentConfig(options =>
{
    // Demo only: allow requests from this machine. Never copy this into a real app: behind a reverse proxy on the
    // same machine every request comes from this machine, so it would let anyone change settings and spend the key.
    // A real app checks its own login, e.g. http.User.IsInRole("Admin").
    options.Authorize = http => http.Connection.RemoteIpAddress is { } address && IPAddress.IsLoopback(address);
}).AddDatePicker();

// Optional storage for configs and version history, on SQLite, as a customer would set it up. Off unless a connection string is set,
// e.g. dotnet user-secrets set "ConnectionStrings:ComponentConfigs" "Data Source=component-configs.db" --project samples/SampleHost.
// Create the tables with: dotnet dotnet-ef database update --project samples/SampleHost
var storageConnection = builder.Configuration.GetConnectionString("ComponentConfigs");
if (!string.IsNullOrEmpty(storageConnection))
{
    builder.Services.AddAiComponentConfigStorage(options =>
        options.UseSqlite(storageConnection, sqlite => sqlite.MigrationsAssembly(typeof(Program).Assembly.GetName().Name)));
}

var app = builder.Build();

if (string.IsNullOrEmpty(apiKey))
{
    app.Logger.LogWarning(
        "No Anthropic API key is set, so chat requests will fail with 502. Set one with: dotnet user-secrets set \"Anthropic:ApiKey\" \"<your key>\" --project samples/SampleHost");
}

app.Logger.LogInformation("Using model {Model}.", model);

app.UseExceptionHandler();
app.MapAiComponentConfig("/api/ai-config");
if (!string.IsNullOrEmpty(storageConnection))
{
    app.MapAiComponentConfigStorage("/api/ai-config/storage");
    app.Logger.LogInformation("Storage is on: GET and PUT /api/ai-config/storage/<componentType>/<componentId>.");
}

app.Run();

/// <summary>Visible to the tests' WebApplicationFactory.</summary>
public partial class Program;
