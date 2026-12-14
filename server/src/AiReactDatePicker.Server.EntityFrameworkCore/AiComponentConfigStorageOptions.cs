namespace AiReactDatePicker.Server.EntityFrameworkCore;

/// <summary>
/// Names of the storage tables, for databases whose naming rules differ from the defaults. Set them in
/// <c>AddAiComponentConfigStorage(..., storage =&gt; ...)</c> before creating the migration: a change later
/// needs a new migration, like any model change.
/// </summary>
public sealed class AiComponentConfigStorageOptions
{
    /// <summary>The database schema of both tables, or <see langword="null"/> (the default) for the provider's default schema.</summary>
    public string? Schema { get; set; }

    /// <summary>The table with one row per component: its saved config. Default <c>ComponentConfigs</c>.</summary>
    public string ConfigsTable { get; set; } = "ComponentConfigs";

    /// <summary>The table with one row per history version, only ever added to. Default <c>ComponentConfigVersions</c>.</summary>
    public string VersionsTable { get; set; } = "ComponentConfigVersions";
}
