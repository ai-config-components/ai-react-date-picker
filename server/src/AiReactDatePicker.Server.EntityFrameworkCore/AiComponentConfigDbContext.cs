using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.EntityFrameworkCore;

/// <summary>
/// The storage tables. No migrations ship with the package, so you control every schema change: create them in your own project with
/// <c>dotnet ef migrations add AddComponentConfigStorage --context AiComponentConfigDbContext</c>, then
/// <c>dotnet ef database update</c>. Nothing here creates or changes tables at startup.
/// </summary>
public sealed class AiComponentConfigDbContext(
    DbContextOptions<AiComponentConfigDbContext> options,
    IOptions<AiComponentConfigStorageOptions> storageOptions) : DbContext(options)
{
    /// <summary>The table names this context maps to; part of EF's model cache key.</summary>
    internal AiComponentConfigStorageOptions Names { get; } = storageOptions.Value;

    /// <summary>One row per component: its saved config.</summary>
    public DbSet<ComponentConfigEntity> ComponentConfigs => Set<ComponentConfigEntity>();

    /// <summary>One row per history version.</summary>
    public DbSet<ComponentConfigVersionEntity> ComponentConfigVersions => Set<ComponentConfigVersionEntity>();

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // JSON is plain text on every provider (no jsonb): we never query inside it, and one model serves every provider.
        modelBuilder.Entity<ComponentConfigEntity>(config =>
        {
            config.ToTable(Names.ConfigsTable, Names.Schema);
            config.HasKey(c => new { c.ComponentType, c.ComponentId });
            config.Property(c => c.ComponentType).HasMaxLength(ComponentConfigEntity.MaxComponentTypeLength);
            config.Property(c => c.ComponentId).HasMaxLength(ComponentConfigEntity.MaxComponentIdLength);
            config.Property(c => c.Config).IsRequired();
            // App-managed, so it works the same on every provider (not rowversion or xmin).
            config.Property(c => c.Revision).IsConcurrencyToken();
            config.HasMany(c => c.Versions)
                .WithOne()
                .HasForeignKey(v => new { v.ComponentType, v.ComponentId })
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ComponentConfigVersionEntity>(version =>
        {
            version.ToTable(Names.VersionsTable, Names.Schema);
            version.HasKey(v => v.Id);
            version.Property(v => v.Id).ValueGeneratedOnAdd();
            version.Property(v => v.ComponentType).HasMaxLength(ComponentConfigEntity.MaxComponentTypeLength);
            version.Property(v => v.ComponentId).HasMaxLength(ComponentConfigEntity.MaxComponentIdLength);
            version.Property(v => v.SavedAt).HasMaxLength(ComponentConfigVersionEntity.MaxSavedAtLength);
            version.Property(v => v.Summary).IsRequired();
            version.Property(v => v.Config).IsRequired();
            version.HasIndex(v => new { v.ComponentType, v.ComponentId, v.SavedAt });
        });
    }

    /// <inheritdoc />
    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder) =>
        // Two apps (or tests) in one process may use different table names; EF caches one model per key.
        optionsBuilder.ReplaceService<IModelCacheKeyFactory, StorageModelCacheKeyFactory>();
}

/// <summary>Builds a separate model for each set of table names.</summary>
internal sealed class StorageModelCacheKeyFactory : IModelCacheKeyFactory
{
    public object Create(DbContext context, bool designTime) =>
        context is AiComponentConfigDbContext storage
            ? (context.GetType(), storage.Names.Schema, storage.Names.ConfigsTable, storage.Names.VersionsTable, designTime)
            : (context.GetType(), designTime);
}
