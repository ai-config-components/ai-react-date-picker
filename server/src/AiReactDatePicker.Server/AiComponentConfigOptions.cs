using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace AiReactDatePicker.Server;

/// <summary>
/// Settings of the AI component config handler. Set them in code through
/// <c>AddAiComponentConfig(options =&gt; ...)</c>; the number and time settings can
/// also come from the <c>AiComponentConfig</c> configuration section.
/// </summary>
public sealed class AiComponentConfigOptions
{
    /// <summary>The configuration section the handler binds, e.g. <c>AiComponentConfig:MaxFixAttempts</c>.</summary>
    public const string Section = "AiComponentConfig";

    /// <summary>
    /// Required. Decides who may change component settings (and spend the LLM key), for example
    /// <c>http =&gt; http.User.IsInRole("Admin")</c>. Runs before the body is read. When it returns
    /// false the handler answers 401 for an anonymous user and 403 otherwise. An app that does not
    /// set it fails at startup.
    /// </summary>
    public Func<HttpContext, bool>? Authorize { get; set; }

    /// <summary>The longest request text accepted, in characters. Default 500.</summary>
    [Range(1, 2000)]
    public int MaxRequestLength { get; set; } = 500;

    /// <summary>
    /// How many times invalid model output is sent back to the model with the validation errors
    /// before the change is rejected (422). Default 1, so at most two model calls per request.
    /// </summary>
    [Range(0, 3)]
    public int MaxFixAttempts { get; set; } = 1;

    /// <summary>How long one model call may take before the handler answers 504. Default 60 seconds.</summary>
    [Range(typeof(TimeSpan), "00:00:01", "00:10:00")]
    public TimeSpan LlmTimeout { get; set; } = TimeSpan.FromSeconds(60);

    /// <summary>
    /// When true, the model is forced to call one of the tools (<c>ChatToolMode.RequireAny</c>, the API's
    /// <c>tool_choice: any</c>). Default false: the model is only told to call one, and an answer
    /// without a tool call is asked once more (it counts as a fix attempt). Newer Claude models
    /// (Claude Sonnet 5.5, Claude Opus 5.5, Claude Fable 5.1 and later) reject forced tool calls with a 400,
    /// so turn this on only for a model that accepts it.
    /// </summary>
    public bool RequireToolCall { get; set; }

    /// <summary>Source of today's date (given to the model for relative dates) and of the timeout clock.</summary>
    public TimeProvider TimeProvider { get; set; } = TimeProvider.System;
}
