using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Contracts;

/// <summary>Body of <c>PUT {componentType}/{componentId}</c>: the <c>onSave</c> arguments plus the revision that was loaded.</summary>
/// <param name="Config">The config to save; must be a JSON object.</param>
/// <param name="NewVersions">The versions to add, oldest first. Missing means none.</param>
/// <param name="Revision">The revision from the last load or save; 0 for a component with nothing saved.</param>
public sealed record ComponentConfigSaveRequest(JsonNode? Config, IReadOnlyList<ComponentConfigVersionContract?>? NewVersions, int? Revision);
