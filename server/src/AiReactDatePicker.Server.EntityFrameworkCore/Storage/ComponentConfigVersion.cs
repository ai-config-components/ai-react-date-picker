using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Storage;

/// <summary>One version of a component's history, <c>{ savedAt, summary, config }</c> as config mode builds it. History is only ever added to.</summary>
/// <param name="SavedAt">ISO 8601 UTC timestamp from the browser's <c>toISOString()</c>, e.g. <c>2026-12-11T14:03:00.000Z</c>.</param>
/// <param name="Summary">What changed.</param>
/// <param name="Config">The config of that version.</param>
public sealed record ComponentConfigVersion(string SavedAt, string Summary, JsonObject Config);
