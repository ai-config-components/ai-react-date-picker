using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Tests;

/// <summary>Registration and mapping: the storage never runs without the Authorize hook, and creates no tables.</summary>
public sealed class StorageSetupTests
{
    private const string Route = "/api/ai-config/storage";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static WebApplicationBuilder Builder()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        return builder;
    }

    [Fact]
    public async Task An_app_that_maps_the_storage_without_Authorize_fails_at_startup()
    {
        var builder = Builder();
        builder.Services.AddAiComponentConfig(_ => { }).AddDatePicker();
        builder.Services.AddAiComponentConfigStorage(options => options.UseSqlite("Data Source=:memory:"));
        await using var app = builder.Build();
        app.MapAiComponentConfigStorage(Route);

        var error = await Assert.ThrowsAsync<OptionsValidationException>(() => app.StartAsync(Ct));

        Assert.Contains("options.Authorize", error.Message);
    }

    [Fact]
    public async Task Mapping_the_storage_without_AddAiComponentConfig_fails()
    {
        var builder = Builder();
        builder.Services.AddAiComponentConfigStorage(options => options.UseSqlite("Data Source=:memory:"));
        await using var app = builder.Build();

        var error = Assert.Throws<InvalidOperationException>(() => app.MapAiComponentConfigStorage(Route));

        Assert.Contains("AddAiComponentConfig(", error.Message);
    }

    [Fact]
    public async Task Mapping_the_storage_without_AddAiComponentConfigStorage_fails()
    {
        var builder = Builder();
        builder.Services.AddAiComponentConfig(options => options.Authorize = _ => true).AddDatePicker();
        await using var app = builder.Build();

        var error = Assert.Throws<InvalidOperationException>(() => app.MapAiComponentConfigStorage(Route));

        Assert.Contains("AddAiComponentConfigStorage(", error.Message);
    }

    [Fact]
    public async Task Starting_the_app_creates_no_tables_and_a_request_fails_with_EFs_own_error()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync(Ct);
        var builder = Builder();
        builder.Services.AddAiComponentConfig(options => options.Authorize = _ => true).AddDatePicker();
        builder.Services.AddAiComponentConfigStorage(options => options.UseSqlite(connection));
        await using var app = builder.Build();
        app.MapAiComponentConfigStorage(Route);

        await app.StartAsync(Ct);
        // TestServer passes the unhandled exception through; a real app's exception handler turns it into a 500.
        var error = await Assert.ThrowsAsync<SqliteException>(() => app.GetTestClient().GetAsync(Route + "/datepicker/booking-date", Ct));
        Assert.Contains("no such table", error.Message);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT count(*) FROM sqlite_master WHERE type = 'table'";
        Assert.Equal(0L, await command.ExecuteScalarAsync(Ct));
    }

    [Fact]
    public void Table_names_that_clash_fail_at_startup()
    {
        var services = new ServiceCollection();
        services.AddAiComponentConfigStorage(
            options => options.UseSqlite("Data Source=:memory:"),
            storage => storage.VersionsTable = storage.ConfigsTable);

        using var provider = services.BuildServiceProvider();

        Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<AiComponentConfigStorageOptions>>().Value);
    }
}
