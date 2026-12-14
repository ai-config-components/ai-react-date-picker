using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Contracts;

/// <summary>Answer of <c>GET {componentType}/{componentId}</c>: <c>config</c> is null, <c>versions</c> empty and <c>revision</c> 0 when nothing is saved.</summary>
public sealed record ComponentConfigLoadResponse(JsonObject? Config, IReadOnlyList<ComponentConfigVersionContract> Versions, int Revision);
