using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Storage;

/// <summary>A Keep from config mode: the arguments of <c>onSave</c> plus the revision that was loaded.</summary>
/// <param name="ComponentType">A registered component type, e.g. <c>datepicker</c>.</param>
/// <param name="ComponentId">The component's <c>id</c>, 1 to 200 characters.</param>
/// <param name="Config">The config to save.</param>
/// <param name="NewVersions">The versions to add to the history, oldest first; may be empty.</param>
/// <param name="ExpectedRevision">The revision the admin loaded: 0 for a component with nothing saved.</param>
public sealed record ComponentConfigSaveCommand(
    string ComponentType,
    string ComponentId,
    JsonObject Config,
    IReadOnlyList<ComponentConfigVersion> NewVersions,
    int ExpectedRevision);
