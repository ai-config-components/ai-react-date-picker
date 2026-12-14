using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Contracts;

/// <summary>One version, <c>{ savedAt, summary, config }</c> as config mode builds it, as sent and returned by the storage endpoints.</summary>
public sealed record ComponentConfigVersionContract(string? SavedAt, string? Summary, JsonNode? Config);
