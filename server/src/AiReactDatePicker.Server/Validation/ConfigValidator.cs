using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using NJsonSchema;
using NJsonSchema.Validation;

namespace AiReactDatePicker.Server.Validation;

/// <summary>
/// Checks a config against a component's JSON Schema and its extra rules. A config is valid only if
/// it matches the schema and breaks no rule; rules run only after the schema check passes. This is
/// the server twin of the browser's <c>createConfigValidator</c> and must give the same verdict and
/// error paths (see <c>schemas/*.cases.json</c>).
/// </summary>
public sealed class ConfigValidator
{
    private readonly JsonSchema schema;
    private readonly IReadOnlyList<ConfigRule> rules;
    private readonly IReadOnlyList<ConfigRule> warningRules;
    private readonly int? currentVersion;

    /// <summary>
    /// Builds a validator from the schema's JSON text and the component's rules. Issues from
    /// <paramref name="rules"/> are errors; issues from <paramref name="warningRules"/> are warnings,
    /// reported only when the config is valid.
    /// </summary>
    public ConfigValidator(string schemaJson, IReadOnlyList<ConfigRule> rules, IReadOnlyList<ConfigRule>? warningRules = null)
    {
        // Loaded once at startup; the schema has no external references, so this does no I/O.
        schema = JsonSchema.FromJsonAsync(schemaJson).GetAwaiter().GetResult();
        this.rules = rules;
        this.warningRules = warningRules ?? [];
        using var document = JsonDocument.Parse(schemaJson);
        currentVersion = ConfigVersion.Declared(document.RootElement);
    }

    /// <summary>Validates a config; <see langword="null"/> stands for JSON <c>null</c>.</summary>
    public ConfigValidationResult Validate(JsonNode? config)
    {
        // A config from a newer version is not checked further: its settings may mean something this release does not know.
        if (currentVersion is { } current && ConfigVersion.NewerVersionIssue(config, current) is { } newer)
        {
            return new ConfigValidationResult([newer]);
        }

        var schemaErrors = schema.Validate(config?.ToJsonString() ?? "null");
        if (schemaErrors.Count > 0)
        {
            return new ConfigValidationResult(ToIssues(schemaErrors));
        }

        // The schema passed, so the config is an object.
        var settings = config!.AsObject();
        var errors = rules.SelectMany(rule => rule(settings)).ToList();
        if (errors.Count > 0)
        {
            return new ConfigValidationResult(errors);
        }

        var warnings = warningRules.SelectMany(rule => rule(settings)).ToList();
        return warnings.Count == 0 ? ConfigValidationResult.Valid : ConfigValidationResult.Valid with { Warnings = warnings };
    }

    private static List<ValidationIssue> ToIssues(IEnumerable<ValidationError> errors)
    {
        var issues = new List<ValidationIssue>();
        var seenPaths = new HashSet<string>(StringComparer.Ordinal);
        foreach (var error in errors.Select(Innermost))
        {
            var path = error.Kind == ValidationErrorKind.PropertyRequired ? ParentPath(error) : ToPath(error.Path);
            if (seenPaths.Add(path))
            {
                issues.Add(new ValidationIssue(path, Describe(error)));
            }
        }

        return issues;
    }

    /// <summary>NJsonSchema writes "#/theme.accentColor" and "#/excludeDates[1]"; the root is "#/".</summary>
    private static string ToPath(string? path) =>
        path is null ? string.Empty : path.StartsWith("#/", StringComparison.Ordinal) ? path[2..] : path.TrimStart('#');

    /// <summary>
    /// "Item 2 is wrong" carries no detail; its inner error says what is wrong with the item, and
    /// where (for example <c>excludeDateIntervals[0].end</c>), as the browser validator reports it.
    /// </summary>
    private static ValidationError Innermost(ValidationError error) =>
        error is ChildSchemaValidationError child && child.Errors.Values.SelectMany(e => e).FirstOrDefault() is { } inner
            ? Innermost(inner)
            : error;

    /// <summary>A missing setting is reported on the object that lacks it, as the browser does.</summary>
    private static string ParentPath(ValidationError error)
    {
        var path = ToPath(error.Path);
        var suffix = "." + error.Property;
        return error.Property is not null && path.EndsWith(suffix, StringComparison.Ordinal) ? path[..^suffix.Length]
            : path == error.Property ? string.Empty
            : path;
    }

    /// <summary>Schema keywords that may carry their own message in <c>"x-messages"</c>, as the browser reads them.</summary>
    private static readonly Dictionary<ValidationErrorKind, string> KeywordOf = new()
    {
        [ValidationErrorKind.TooManyItems] = "maxItems",
        [ValidationErrorKind.TooFewItems] = "minItems",
        [ValidationErrorKind.ItemsNotUnique] = "uniqueItems",
        [ValidationErrorKind.PatternMismatch] = "pattern",
        [ValidationErrorKind.NotInEnumeration] = "enum",
    };

    /// <summary>
    /// A schema may word its own message per keyword with <c>"x-messages": { "maxItems": "..." }</c>, when the
    /// generated one would not say what the limit is for (for example "must leave at least one weekday pickable").
    /// </summary>
    private static string? CustomMessage(ValidationError error)
    {
        if (!KeywordOf.TryGetValue(error.Kind, out var keyword)
            || error.Schema?.ExtensionData?.TryGetValue("x-messages", out var messages) != true)
        {
            return null;
        }

        // NJsonSchema keeps unknown keywords as raw (Newtonsoft) values.
        var message = messages switch
        {
            Newtonsoft.Json.Linq.JObject json => json[keyword] is Newtonsoft.Json.Linq.JValue { Value: string text } ? text : null,
            IDictionary<string, object?> map => map.TryGetValue(keyword, out var value) ? value as string : null,
            _ => null,
        };
        return string.IsNullOrEmpty(message) ? null : message;
    }

    private static string Describe(ValidationError error)
    {
        if (CustomMessage(error) is { } custom)
        {
            return custom;
        }

        var s = error.Schema;
        return error.Kind switch
        {
            ValidationErrorKind.NoAdditionalPropertiesAllowed => "is not a supported setting.",
            ValidationErrorKind.DateExpected => "must be a real date written as YYYY-MM-DD.",
            ValidationErrorKind.NotInEnumeration => $"must be one of: {string.Join(", ", s?.Enumeration ?? [])}.",
            ValidationErrorKind.IntegerExpected or ValidationErrorKind.NumberTooBig or ValidationErrorKind.NumberTooSmall
                => $"must be {DescribeWholeNumber(s)}.",
            ValidationErrorKind.StringExpected => s?.Format == "date" ? "must be a date written as YYYY-MM-DD." : "must be text.",
            ValidationErrorKind.BooleanExpected => "must be true or false.",
            ValidationErrorKind.ObjectExpected => "must be an object.",
            ValidationErrorKind.ArrayExpected => "must be a list.",
            ValidationErrorKind.PatternMismatch => FirstExample(s) is { } example ? $"must look like {example}." : "does not have the expected format.",
            ValidationErrorKind.StringTooLong => $"must be at most {s?.MaxLength} characters long.",
            ValidationErrorKind.StringTooShort => s?.MinLength == 1 ? "must not be empty." : $"must be at least {s?.MinLength} characters long.",
            ValidationErrorKind.PropertyRequired => $"is missing the required setting \"{error.Property}\".",
            ValidationErrorKind.TooManyItems => $"must list at most {s?.MaxItems} items.",
            ValidationErrorKind.ItemsNotUnique => "must not list the same value twice.",
            _ => $"is not valid ({error.Kind}).",
        };
    }

    private static string DescribeWholeNumber(JsonSchema? s) => (s?.Minimum, s?.Maximum) switch
    {
        ({ } min, { } max) => string.Create(CultureInfo.InvariantCulture, $"a whole number from {min} to {max}"),
        ({ } min, null) => string.Create(CultureInfo.InvariantCulture, $"a whole number of at least {min}"),
        (null, { } max) => string.Create(CultureInfo.InvariantCulture, $"a whole number of at most {max}"),
        _ => "a whole number",
    };

    private static string? FirstExample(JsonSchema? s)
    {
        if (s?.ExtensionData?.TryGetValue("examples", out var examples) != true)
        {
            return null;
        }

        // NJsonSchema keeps unknown keywords such as "examples" as raw (Newtonsoft) values.
        return examples is System.Collections.IEnumerable items and not string
            ? items.Cast<object?>().FirstOrDefault()?.ToString()
            : null;
    }
}
