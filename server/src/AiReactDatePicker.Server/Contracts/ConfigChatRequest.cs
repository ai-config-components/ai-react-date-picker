using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.Contracts;

/// <summary>
/// Body the chat component POSTs (docs/design.md, "Chat contract"; web type
/// <c>web/src/engine/chat-contract/chat-contract.ts</c>). Change all three together.
/// </summary>
public sealed record ConfigChatRequest
{
    /// <summary>Which component's schema applies, e.g. <c>datepicker</c>.</summary>
    public string? ComponentType { get; init; }

    /// <summary>What the admin typed, e.g. "block weekends".</summary>
    public string? Request { get; init; }

    /// <summary>The config currently shown in the preview; must be a JSON object that passes validation.</summary>
    public JsonNode? CurrentConfig { get; init; }
}
