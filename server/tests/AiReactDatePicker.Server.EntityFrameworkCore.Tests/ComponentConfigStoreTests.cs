using AiReactDatePicker.Server.EntityFrameworkCore.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Tests;

/// <summary><see cref="IComponentConfigStore"/> on SQLite in memory.</summary>
public sealed class ComponentConfigStoreTests : IAsyncLifetime
{
    private const string DatePicker = "datepicker";
    private const string ComponentId = "booking-date";

    private StorageApp app = null!;

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => app = await StorageApp.StartAsync();

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private Task<StoredComponentConfig> LoadAsync(string componentId = ComponentId) =>
        app.WithStoreAsync(store => store.LoadAsync(DatePicker, componentId, Ct));

    private Task<ComponentConfigSaveResult> SaveAsync(int revision, int monthsShown = 2, params ComponentConfigVersion[] versions) =>
        app.WithStoreAsync(store => store.SaveAsync(new ComponentConfigSaveCommand(DatePicker, ComponentId, StorageApp.Config(monthsShown), versions, revision), Ct));

    [Fact]
    public async Task A_component_with_nothing_saved_loads_as_empty()
    {
        var stored = await LoadAsync();

        Assert.Null(stored.Config);
        Assert.Empty(stored.Versions);
        Assert.Equal(0, stored.Revision);
    }

    [Fact]
    public async Task A_save_loads_back_exactly_with_the_versions_oldest_first()
    {
        var first = await SaveAsync(0, 2,
            StorageApp.Version("2026-12-11T09:00:00.000Z", "Starting settings", 1),
            StorageApp.Version("2026-12-11T09:05:00.000Z", "Two months are shown."));
        var second = await SaveAsync(1, 3, StorageApp.Version("2026-12-11T09:10:00.000Z", "Three months are shown.", 3));

        Assert.Equal(new ComponentConfigSaveResult.Saved(1), first);
        Assert.Equal(new ComponentConfigSaveResult.Saved(2), second);

        var stored = await LoadAsync();
        Assert.Equal("""{"version":1,"monthsShown":3}""", stored.Config!.ToJsonString());
        Assert.Equal(2, stored.Revision);
        Assert.Equal(
            [("2026-12-11T09:00:00.000Z", "Starting settings", 1), ("2026-12-11T09:05:00.000Z", "Two months are shown.", 2), ("2026-12-11T09:10:00.000Z", "Three months are shown.", 3)],
            stored.Versions.Select(v => (v.SavedAt, v.Summary, (int)v.Config["monthsShown"]!)));
    }

    [Fact]
    public async Task Versions_load_in_time_order_whatever_order_they_were_saved_in()
    {
        await SaveAsync(0, 2, StorageApp.Version("2026-12-11T10:00:00.000Z", "Later"));
        await SaveAsync(1, 2, StorageApp.Version("2026-12-11T08:00:00.000Z", "Earlier"));

        Assert.Equal(["Earlier", "Later"], (await LoadAsync()).Versions.Select(v => v.Summary));
    }

    [Fact]
    public async Task A_save_records_when_it_happened()
    {
        await SaveAsync(0);

        var row = await ReadRowAsync();
        Assert.Equal(app.Clock.GetUtcNow(), row!.UpdatedAt);
    }

    [Fact]
    public async Task Components_are_kept_apart_by_id()
    {
        await SaveAsync(0, 3);

        Assert.Null((await LoadAsync("another-component")).Config);
    }

    [Fact]
    public async Task A_save_from_a_stale_revision_is_a_conflict_and_changes_nothing()
    {
        await SaveAsync(0, 2);
        await SaveAsync(1, 3); // another admin's Keep

        var result = await SaveAsync(1, 4, StorageApp.Version("2026-12-11T09:10:00.000Z", "Four months are shown.", 4));

        Assert.Equal(new ComponentConfigSaveResult.Conflict(2), result);
        var stored = await LoadAsync();
        Assert.Equal(3, (int)stored.Config!["monthsShown"]!);
        Assert.Empty(stored.Versions);
    }

    [Fact]
    public async Task A_first_save_for_a_component_someone_else_already_saved_is_a_conflict()
    {
        await SaveAsync(0, 2);

        Assert.Equal(new ComponentConfigSaveResult.Conflict(1), await SaveAsync(0, 3));
    }

    [Fact]
    public async Task A_save_with_a_revision_for_a_component_with_nothing_saved_is_a_conflict()
    {
        Assert.Equal(new ComponentConfigSaveResult.Conflict(0), await SaveAsync(4));
        Assert.Null((await LoadAsync()).Config);
    }

    [Fact]
    public async Task The_config_and_its_versions_are_written_in_one_transaction()
    {
        await SaveAsync(0, 2, StorageApp.Version("2026-12-11T09:00:00.000Z", "Two months are shown."));
        await app.ExecuteSqlAsync("CREATE TRIGGER fail_versions BEFORE INSERT ON ComponentConfigVersions BEGIN SELECT RAISE(ABORT, 'disk full'); END;");

        await Assert.ThrowsAsync<DbUpdateException>(() => SaveAsync(1, 3, StorageApp.Version("2026-12-11T09:10:00.000Z", "Three months are shown.", 3)));

        var stored = await LoadAsync();
        Assert.Equal(2, (int)stored.Config!["monthsShown"]!);
        Assert.Equal(1, stored.Revision);
        Assert.Single(stored.Versions);
    }

    [Fact]
    public async Task An_invalid_config_is_not_saved()
    {
        var result = await SaveAsync(0, 9);

        var invalid = Assert.IsType<ComponentConfigSaveResult.Invalid>(result);
        Assert.Equal("config.monthsShown", Assert.Single(invalid.Errors).Path);
        Assert.Null((await LoadAsync()).Config);
    }

    [Fact]
    public async Task An_invalid_version_is_not_saved_and_neither_is_the_config()
    {
        var result = await SaveAsync(0, 2,
            StorageApp.Version("2026-12-11T09:00:00.000Z", "Fine"),
            StorageApp.Version("11/12/2026", "Bad time"),
            StorageApp.Version("2026-12-11T09:10:00.000Z", "Bad config", 0));

        var invalid = Assert.IsType<ComponentConfigSaveResult.Invalid>(result);
        Assert.Equal(["newVersions[1].savedAt", "newVersions[2].config.monthsShown"], invalid.Errors.Select(e => e.Path));
        Assert.Null((await LoadAsync()).Config);
    }

    [Fact]
    public async Task A_config_from_a_newer_settings_version_is_not_saved()
    {
        var config = StorageApp.Config();
        config["version"] = 2;

        var result = await app.WithStoreAsync(store => store.SaveAsync(new ComponentConfigSaveCommand(DatePicker, ComponentId, config, [], 0), Ct));

        Assert.Equal("config.version", Assert.Single(Assert.IsType<ComponentConfigSaveResult.Invalid>(result).Errors).Path);
    }

    [Fact]
    public async Task An_unknown_component_type_is_not_saved()
    {
        var result = await app.WithStoreAsync(store => store.SaveAsync(new ComponentConfigSaveCommand("carousel", ComponentId, [], [], 0), Ct));

        Assert.IsType<ComponentConfigSaveResult.UnknownComponentType>(result);
    }

    [Fact]
    public async Task A_component_id_over_200_characters_is_refused()
    {
        await Assert.ThrowsAsync<ArgumentException>(() => LoadAsync(new string('a', 201)));
        Assert.Null((await LoadAsync(new string('a', 200))).Config);
    }

    private async Task<ComponentConfigEntity?> ReadRowAsync()
    {
        await using var scope = app.App.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AiComponentConfigDbContext>();
        return await db.ComponentConfigs.AsNoTracking().SingleOrDefaultAsync(Ct);
    }
}
