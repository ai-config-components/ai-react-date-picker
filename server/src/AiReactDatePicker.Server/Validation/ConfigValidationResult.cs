namespace AiReactDatePicker.Server.Validation;

/// <summary>The outcome of checking a config: valid when there are no errors.</summary>
public sealed record ConfigValidationResult(IReadOnlyList<ValidationIssue> Errors)
{
    /// <summary>A result with no errors and no warnings.</summary>
    public static ConfigValidationResult Valid { get; } = new([]);

    /// <summary>True when the config matches the schema and breaks no rule.</summary>
    public bool IsValid => Errors.Count == 0;

    /// <summary>
    /// Settings that are allowed but have no effect, such as a listed date outside the pickable range.
    /// Only a valid config has warnings. They match the browser validator's warnings.
    /// </summary>
    public IReadOnlyList<ValidationIssue> Warnings { get; init; } = [];
}
