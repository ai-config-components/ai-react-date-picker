using AiReactDatePicker.Server.Validation;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Storage;

/// <summary>The outcome of a save. Nothing is written unless it is <see cref="Saved"/>.</summary>
public abstract record ComponentConfigSaveResult
{
    private ComponentConfigSaveResult()
    {
    }

    /// <summary>The config and the new versions were written together.</summary>
    /// <param name="Revision">The new revision, to send with the next save.</param>
    public sealed record Saved(int Revision) : ComponentConfigSaveResult;

    /// <summary>The config, a new version or its config is not valid.</summary>
    /// <param name="Errors">
    /// The problems, with paths from the save's own shape: <c>config.minDate</c>, <c>newVersions[0].savedAt</c>,
    /// <c>newVersions[1].config.monthsShown</c>.
    /// </param>
    public sealed record Invalid(IReadOnlyList<ValidationIssue> Errors) : ComponentConfigSaveResult;

    /// <summary>The component type is not registered.</summary>
    public sealed record UnknownComponentType : ComponentConfigSaveResult;

    /// <summary>Someone else saved since the given revision was loaded.</summary>
    /// <param name="CurrentRevision">The stored revision now.</param>
    public sealed record Conflict(int CurrentRevision) : ComponentConfigSaveResult;
}
