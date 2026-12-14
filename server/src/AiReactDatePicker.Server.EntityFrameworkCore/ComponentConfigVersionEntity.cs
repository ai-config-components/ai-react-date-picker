namespace AiReactDatePicker.Server.EntityFrameworkCore;

/// <summary>A row of <c>ComponentConfigVersions</c>: one version of a component's history, as the browser sent it. Rows are only ever added.</summary>
public sealed class ComponentConfigVersionEntity
{
    /// <summary>The longest <see cref="SavedAt"/>, in characters (<c>toISOString()</c> writes 24, or 27 for six-digit years).</summary>
    public const int MaxSavedAtLength = 32;

    /// <summary>The row's own id.</summary>
    public long Id { get; set; }

    /// <summary>The component type; with <see cref="ComponentId"/>, the key of its <c>ComponentConfigs</c> row.</summary>
    public required string ComponentType { get; set; }

    /// <summary>The component's <c>id</c>.</summary>
    public required string ComponentId { get; set; }

    /// <summary>The browser's ISO 8601 UTC timestamp, stored as text and never parsed, so text order is time order.</summary>
    public required string SavedAt { get; set; }

    /// <summary>What changed, e.g. "Weekends are now blocked."</summary>
    public required string Summary { get; set; }

    /// <summary>The version's config as JSON text, validated before it was written.</summary>
    public required string Config { get; set; }
}
