using System.Text.Json;
using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.Validation;

/// <summary>
/// A config records the version of the settings it was written for in its top-level <c>version</c>, so a later breaking change can migrate saved configs.
/// The schema declares the current version as <c>properties.version.enum</c> with that one value (<c>enum</c> rather
/// than <c>const</c>, because NJsonSchema does not check <c>const</c>). The browser sets it on Keep; the model never
/// sees it. A config without it is version 1. The server twin of the browser's <c>schema-version.ts</c>.
/// </summary>
internal static class ConfigVersion
{
    /// <summary>The config key that holds the version.</summary>
    public const string PropertyName = "version";

    /// <summary>The version a schema declares, or <see langword="null"/> when it declares none.</summary>
    public static int? Declared(JsonElement schema) =>
        schema.ValueKind == JsonValueKind.Object
        && schema.TryGetProperty("properties", out var properties)
        && properties.ValueKind == JsonValueKind.Object
        && properties.TryGetProperty(PropertyName, out var version)
        && version.ValueKind == JsonValueKind.Object
        && version.TryGetProperty("enum", out var values)
        && values.ValueKind == JsonValueKind.Array
        && values.GetArrayLength() == 1
        && values[0].ValueKind == JsonValueKind.Number
        && values[0].TryGetInt32(out var number)
            ? number
            : null;

    /// <summary>
    /// The issue for a config written for a newer version than <paramref name="currentVersion"/>, or
    /// <see langword="null"/>. Such a config is reported on "version" alone: its other settings may mean
    /// something this package does not know.
    /// </summary>
    public static ValidationIssue? NewerVersionIssue(JsonNode? config, int currentVersion)
    {
        if (config is not JsonObject settings
            || settings[PropertyName] is not JsonValue value
            || value.GetValueKind() != JsonValueKind.Number
            || !value.TryGetValue(out decimal version)
            || version != decimal.Truncate(version)
            || version <= currentVersion)
        {
            return null;
        }

        return new ValidationIssue(
            PropertyName,
            $"is {version:0}: these settings were saved by a newer version of the package, which reads up to version {currentVersion}. Update the server to use them.");
    }

    /// <summary>A copy of the config without <c>version</c>, as the model sees it.</summary>
    public static JsonObject WithoutVersion(JsonObject config)
    {
        var copy = config.DeepClone().AsObject();
        copy.Remove(PropertyName);
        return copy;
    }

    /// <summary>A copy of the schema without the <c>version</c> setting, as the model sees it.</summary>
    public static JsonElement SchemaWithoutVersion(JsonElement schema)
    {
        var copy = JsonNode.Parse(schema.GetRawText())!.AsObject();
        (copy["properties"] as JsonObject)?.Remove(PropertyName);
        return JsonSerializer.SerializeToElement(copy);
    }
}
