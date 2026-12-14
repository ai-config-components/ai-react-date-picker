using AiReactDatePicker.Server.EntityFrameworkCore;
using AiReactDatePicker.Server.EntityFrameworkCore.Storage;
using Microsoft.EntityFrameworkCore;

// In this namespace so AddAiComponentConfigStorage is found next to the other AddXxx calls.
namespace Microsoft.Extensions.DependencyInjection;

/// <summary>Registers the optional EF Core storage for configs and version history. Customers who store configs themselves do not need it.</summary>
public static class AiComponentConfigStorageServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="AiComponentConfigDbContext"/> and <see cref="IComponentConfigStore"/>. Pick your provider and
    /// connection string in <paramref name="configureDbContext"/>, with the migrations in your own assembly, e.g.
    /// <c>options =&gt; options.UseNpgsql(connectionString, npgsql =&gt; npgsql.MigrationsAssembly("YourApp"))</c>.
    /// Also call <c>AddAiComponentConfig</c>: its <c>Authorize</c> hook guards the storage endpoints too.
    /// Nothing creates or migrates tables; use <c>dotnet ef</c> in your project.
    /// </summary>
    public static IServiceCollection AddAiComponentConfigStorage(
        this IServiceCollection services,
        Action<DbContextOptionsBuilder> configureDbContext,
        Action<AiComponentConfigStorageOptions>? configureStorage = null)
    {
        ArgumentNullException.ThrowIfNull(configureDbContext);

        services.AddOptions<AiComponentConfigStorageOptions>()
            .Configure(storage => configureStorage?.Invoke(storage))
            .Validate(
                storage => !string.IsNullOrWhiteSpace(storage.ConfigsTable)
                    && !string.IsNullOrWhiteSpace(storage.VersionsTable)
                    && storage.ConfigsTable != storage.VersionsTable
                    && (storage.Schema is null || storage.Schema.Trim().Length > 0),
                "AiComponentConfigStorage: ConfigsTable and VersionsTable must be two different names, and Schema null or a name.")
            .ValidateOnStart();

        services.AddDbContext<AiComponentConfigDbContext>(configureDbContext);
        services.AddScoped<IComponentConfigStore, ComponentConfigStore>();
        return services;
    }
}
