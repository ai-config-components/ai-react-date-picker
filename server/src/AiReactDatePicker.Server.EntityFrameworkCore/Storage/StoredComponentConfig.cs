using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Storage;

/// <summary>What is stored for one component.</summary>
/// <param name="Config">The saved config, or <see langword="null"/> when nothing is saved yet.</param>
/// <param name="Versions">The history, oldest first; empty when nothing is saved yet.</param>
/// <param name="Revision">Pass it back to save; 0 when nothing is saved yet.</param>
public sealed record StoredComponentConfig(JsonObject? Config, IReadOnlyList<ComponentConfigVersion> Versions, int Revision)
{
    /// <summary>A component with nothing saved.</summary>
    public static StoredComponentConfig Empty { get; } = new(null, [], 0);
}
