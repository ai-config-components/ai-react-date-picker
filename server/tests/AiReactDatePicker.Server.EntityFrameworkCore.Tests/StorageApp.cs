using System.Text.Json.Nodes;
using AiReactDatePicker.Server.EntityFrameworkCore.Storage;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Tests;

/// <summary>
/// An app with the storage on SQLite in memory, as a customer would set it up. The tables are created with
/// <c>EnsureCreated</c> here only: the package itself never creates tables.
/// </summary>
internal sealed class StorageApp : IAsyncDisposable
{
    public const string Route = "/api/ai-config/storage";

    /// <summary>The header that makes the test user signed in, so a denied request gets 403 rather than 401.</summary>
    public const string SignedInHeader = "X-Test-Signed-In";

    private readonly SqliteConnection connection;

    private StorageApp(WebApplication app, SqliteConnection connection)
    {
        App = app;
        this.connection = connection;
    }

    public WebApplication App { get; }

    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 11, 9, 30, 0, TimeSpan.Zero));

    public static async Task<StorageApp> StartAsync(Func<HttpContext, bool>? authorize = null)
    {
        // An in-memory database lives as long as its connection is open.
        var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync(TestContext.Current.CancellationToken);

        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        StorageApp? self = null;
        builder.Services.AddAiComponentConfig(options =>
        {
            options.Authorize = authorize ?? (_ => true);
            options.TimeProvider = self!.Clock;
        }).AddDatePicker();
        builder.Services.AddAiComponentConfigStorage(options => options.UseSqlite(connection));

        var app = builder.Build();
        self = new StorageApp(app, connection);
        app.Use((http, next) =>
        {
            if (http.Request.Headers.ContainsKey(SignedInHeader))
            {
                http.User = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity("Test"));
            }

            return next(http);
        });
        app.MapAiComponentConfigStorage(Route);

        await using (var scope = app.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<AiComponentConfigDbContext>().Database.EnsureCreatedAsync(TestContext.Current.CancellationToken);
        }

        await app.StartAsync(TestContext.Current.CancellationToken);
        return self;
    }

    public HttpClient CreateClient() => App.GetTestClient();

    /// <summary>Runs <paramref name="work"/> with a store in its own scope (its own DbContext), as one request would.</summary>
    public async Task<T> WithStoreAsync<T>(Func<IComponentConfigStore, Task<T>> work)
    {
        await using var scope = App.Services.CreateAsyncScope();
        return await work(scope.ServiceProvider.GetRequiredService<IComponentConfigStore>());
    }

    /// <summary>Runs raw SQL against the database, for example to add a trigger that makes a write fail.</summary>
    public async Task ExecuteSqlAsync(string sql)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    public async ValueTask DisposeAsync()
    {
        await App.DisposeAsync();
        await connection.DisposeAsync();
    }

    /// <summary>A valid date picker config.</summary>
    public static JsonObject Config(int monthsShown = 2) => new() { ["version"] = 1, ["monthsShown"] = monthsShown };

    public static ComponentConfigVersion Version(string savedAt, string summary, int monthsShown = 2) => new(savedAt, summary, Config(monthsShown));
}
