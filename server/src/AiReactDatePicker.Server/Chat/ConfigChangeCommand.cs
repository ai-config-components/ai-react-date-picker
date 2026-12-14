using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Components;

namespace AiReactDatePicker.Server.Chat;

/// <summary>One admin request to change a component's config.</summary>
/// <param name="Component">The component being configured.</param>
/// <param name="Request">What the admin typed, e.g. "block weekends".</param>
/// <param name="CurrentConfig">The config currently shown; it is checked before the model is called.</param>
public sealed record ConfigChangeCommand(ComponentDefinition Component, string Request, JsonObject CurrentConfig);
