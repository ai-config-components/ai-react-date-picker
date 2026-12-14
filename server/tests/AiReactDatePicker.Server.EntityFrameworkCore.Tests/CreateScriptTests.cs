using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Tests;

/// <summary>
/// The model builds a create script on each provider customers are likely to use, without a database,
/// so a provider-specific mapping mistake fails here rather than in a customer's <c>dotnet ef</c> run.
/// </summary>
public sealed class CreateScriptTests
{
    public static TheoryData<string> Providers => ["SqlServer", "PostgreSQL", "SQLite"];

    private static AiComponentConfigDbContext Context(string provider, AiComponentConfigStorageOptions? names = null)
    {
        var builder = new DbContextOptionsBuilder<AiComponentConfigDbContext>();
        _ = provider switch
        {
            "SqlServer" => builder.UseSqlServer("Server=unused;Database=unused"),
            "PostgreSQL" => builder.UseNpgsql("Host=unused;Database=unused"),
            "SQLite" => builder.UseSqlite("Data Source=unused.db"),
            _ => throw new ArgumentOutOfRangeException(nameof(provider)),
        };
        return new AiComponentConfigDbContext(builder.Options, Options.Create(names ?? new AiComponentConfigStorageOptions()));
    }

    [Theory]
    [MemberData(nameof(Providers))]
    public void The_model_builds_a_create_script(string provider)
    {
        using var db = Context(provider);

        var script = db.Database.GenerateCreateScript();

        Assert.Contains("ComponentConfigs", script);
        Assert.Contains("ComponentConfigVersions", script);
        Assert.Contains("IX_ComponentConfigVersions_ComponentType_ComponentId_SavedAt", script);
        Assert.Contains("FOREIGN KEY", script);
    }

    [Theory]
    [MemberData(nameof(Providers))]
    public void The_create_script_uses_the_configured_table_names(string provider)
    {
        var names = new AiComponentConfigStorageOptions
        {
            Schema = provider == "SQLite" ? null : "components",
            ConfigsTable = "component_configs",
            VersionsTable = "component_config_versions",
        };
        using var db = Context(provider, names);

        var script = db.Database.GenerateCreateScript();

        Assert.Contains("component_configs", script);
        Assert.Contains("component_config_versions", script);
        Assert.DoesNotContain("ComponentConfigs", script);
        if (names.Schema is not null)
        {
            Assert.Contains("components", script.Replace("component_", string.Empty, StringComparison.Ordinal));
        }
    }

    [Fact]
    public void Keys_and_lengths_match_the_ADR_on_SQL_Server()
    {
        using var db = Context("SqlServer");

        var script = db.Database.GenerateCreateScript();

        Assert.Contains("[ComponentId] nvarchar(200) NOT NULL", script);
        Assert.Contains("[SavedAt] nvarchar(32) NOT NULL", script);
        Assert.Contains("[Config] nvarchar(max) NOT NULL", script);
        Assert.Contains("[UpdatedAt] datetimeoffset NOT NULL", script);
        Assert.Contains("[Id] bigint NOT NULL IDENTITY", script);
        Assert.Contains("PRIMARY KEY ([ComponentType], [ComponentId])", script);
    }

    [Fact]
    public void Json_is_plain_text_on_PostgreSQL()
    {
        using var db = Context("PostgreSQL");

        var script = db.Database.GenerateCreateScript();

        Assert.DoesNotContain("json", script.Replace("ComponentConfigs", string.Empty, StringComparison.Ordinal), StringComparison.OrdinalIgnoreCase);
        Assert.Contains("\"Config\" text NOT NULL", script);
    }
}
