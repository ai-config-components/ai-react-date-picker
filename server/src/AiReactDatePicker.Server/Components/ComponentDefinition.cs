using System.Text.Json;
using AiReactDatePicker.Server.Validation;

namespace AiReactDatePicker.Server.Components;

/// <summary>Everything the handler needs to know about one kind of component.</summary>
public sealed class ComponentDefinition
{
    /// <summary>Value of <c>componentType</c> in the chat contract, e.g. <c>datepicker</c>.</summary>
    public required string ComponentType { get; init; }

    /// <summary>What the model is told it is configuring, e.g. "date picker (react-datepicker)".</summary>
    public required string DisplayName { get; init; }

    /// <summary>
    /// The config schema as the model sees it: every setting the model may change, with descriptions. It leaves out
    /// <c>version</c>, which only our code sets; <see cref="Validator"/> checks against the full schema.
    /// </summary>
    public required JsonElement Schema { get; init; }

    /// <summary>Schema check plus the component's extra rules.</summary>
    public required ConfigValidator Validator { get; init; }

    /// <summary>Component-specific guidance added to the model's instructions.</summary>
    public required string Instructions { get; init; }
}
