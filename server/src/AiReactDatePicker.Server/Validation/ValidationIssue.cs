namespace AiReactDatePicker.Server.Validation;

/// <summary>
/// One problem with a config, in plain English. <paramref name="Path"/> looks like
/// <c>theme.accentColor</c> or <c>excludeDates[2]</c>; an empty path means the whole config.
/// The paths match the browser validator's (see <c>schemas/*.cases.json</c>). An error's
/// <paramref name="Message"/> follows the path (see <see cref="ToString"/>); a warning's is a whole
/// sentence with no setting names, because config mode shows it to the admin as it is.
/// </summary>
public sealed record ValidationIssue(string Path, string Message)
{
    /// <summary>The issue as one sentence, e.g. <c>"monthsShown" must be a whole number from 1 to 4.</c></summary>
    public override string ToString() => Path.Length == 0 ? Message : $"\"{Path}\" {Message}";
}
