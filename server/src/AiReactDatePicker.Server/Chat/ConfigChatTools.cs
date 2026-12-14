using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.AI;

namespace AiReactDatePicker.Server.Chat;

/// <summary>
/// The two tools the model must choose between: <c>set_config</c>, whose
/// <c>config</c> parameter is the component's config schema, and <c>not_supported</c>. They are
/// declarations only: the service reads the call, nothing is invoked.
/// </summary>
internal static class ConfigChatTools
{
    public const string SetConfig = "set_config";
    public const string NotSupported = "not_supported";

    public static IList<AITool> Create(JsonElement configSchema) =>
    [
        AIFunctionFactory.CreateDeclaration(
            SetConfig,
            "Apply new settings. Pass the whole config (every setting to keep, not only the changed ones) and a short summary of the change.",
            ToElement(new JsonObject
            {
                ["type"] = "object",
                ["properties"] = new JsonObject
                {
                    ["config"] = WithoutMetaKeywords(configSchema),
                    ["summary"] = new JsonObject
                    {
                        ["type"] = "string",
                        ["description"] = "One or two plain-English sentences for the admin saying what changed, e.g. \"Weekends are now blocked.\"",
                    },
                },
                ["required"] = new JsonArray("config", "summary"),
                ["additionalProperties"] = false,
            })),
        AIFunctionFactory.CreateDeclaration(
            NotSupported,
            "Say that the request cannot be done with these settings, or is not about this component.",
            ToElement(new JsonObject
            {
                ["type"] = "object",
                ["properties"] = new JsonObject
                {
                    ["message"] = new JsonObject
                    {
                        ["type"] = "string",
                        ["description"] = "One or two plain-English sentences for the admin saying what is not possible, and the closest thing that is, if any.",
                    },
                },
                ["required"] = new JsonArray("message"),
                ["additionalProperties"] = false,
            })),
    ];

    /// <summary>
    /// The config schema as a nested parameter schema: "$schema" belongs only at a document's root, and
    /// "x-messages" (wording for validation messages) means nothing to the model.
    /// </summary>
    private static JsonObject WithoutMetaKeywords(JsonElement schema)
    {
        var copy = JsonNode.Parse(schema.GetRawText())!.AsObject();
        copy.Remove("$schema");
        RemoveMessages(copy);
        return copy;
    }

    private static void RemoveMessages(JsonNode? node)
    {
        switch (node)
        {
            case JsonObject obj:
                obj.Remove("x-messages");
                foreach (var (_, child) in obj)
                {
                    RemoveMessages(child);
                }

                break;
            case JsonArray array:
                foreach (var child in array)
                {
                    RemoveMessages(child);
                }

                break;
        }
    }

    private static JsonElement ToElement(JsonObject schema) => JsonSerializer.SerializeToElement(schema);
}
