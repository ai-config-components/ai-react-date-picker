using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Validation;

namespace AiReactDatePicker.Server.Chat;

/// <summary>The outcomes of a config change request. Exactly one applies.</summary>
public abstract record ConfigChangeResult
{
    private ConfigChangeResult()
    {
    }

    /// <summary>The model produced a config that passed validation.</summary>
    public sealed record Changed(JsonObject Config, string Summary) : ConfigChangeResult;

    /// <summary>The component cannot do what was asked.</summary>
    public sealed record NotSupported(string Message) : ConfigChangeResult;

    /// <summary>The config sent in was itself invalid, so the model was not called.</summary>
    public sealed record InvalidCurrentConfig(IReadOnlyList<ValidationIssue> Errors) : ConfigChangeResult;

    /// <summary>The model's output was still invalid after the fix attempts; nothing is returned.</summary>
    public sealed record Rejected(IReadOnlyList<ValidationIssue> Errors) : ConfigChangeResult;

    /// <summary>The model could not be reached or failed.</summary>
    public sealed record LlmUnavailable : ConfigChangeResult;

    /// <summary>The model did not answer within <see cref="AiComponentConfigOptions.LlmTimeout"/>.</summary>
    public sealed record LlmTimedOut : ConfigChangeResult;
}
