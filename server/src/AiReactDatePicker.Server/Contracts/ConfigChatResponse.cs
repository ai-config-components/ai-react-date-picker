using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.Contracts;

/// <summary>The model produced a config that passed validation.</summary>
/// <param name="Config">The whole new config.</param>
/// <param name="Summary">One or two sentences describing the change, e.g. "Weekends are now blocked."</param>
public sealed record ConfigChatResponse(JsonObject Config, string Summary);
