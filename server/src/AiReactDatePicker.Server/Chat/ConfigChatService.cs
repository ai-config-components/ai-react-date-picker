using System.Text.Json;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Validation;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.Chat;

/// <summary>
/// The config chat flow: check the current config, call the model with two tools (set_config, not_supported) through
/// the customer's IChatClient, validate its config, send the errors back for a fix, and decide the outcome.
/// </summary>
internal sealed partial class ConfigChatService(
    IChatClient chatClient,
    IOptions<AiComponentConfigOptions> options,
    ILogger<ConfigChatService> logger) : IConfigChatService
{
    private readonly AiComponentConfigOptions settings = options.Value;

    public async Task<ConfigChangeResult> ChangeConfigAsync(ConfigChangeCommand command, CancellationToken cancellationToken)
    {
        var componentType = command.Component.ComponentType;
        var current = command.Component.Validator.Validate(command.CurrentConfig);
        if (!current.IsValid)
        {
            LogInvalidCurrentConfig(componentType, current.Errors.Count);
            return new ConfigChangeResult.InvalidCurrentConfig(current.Errors);
        }

        var chatOptions = CreateChatOptions(command);
        List<ChatMessage> messages = [ConfigChatPrompt.Request(command)];
        LogPrompt(componentType, chatOptions.Instructions, messages[0].Text);

        var maxAttempts = 1 + settings.MaxFixAttempts;
        for (var attempt = 1; ; attempt++)
        {
            var (response, failure) = await CallModelAsync(messages, chatOptions, componentType, attempt, cancellationToken);
            if (failure is not null || response is null)
            {
                return failure ?? new ConfigChangeResult.LlmUnavailable();
            }

            var reply = ReadReply(response.Messages, command.Component.Validator);
            LogReply(componentType, attempt, reply.Call?.Name);

            switch (reply)
            {
                case { NotSupportedMessage: { } message }:
                    LogOutcome(componentType, attempt, "not supported");
                    return new ConfigChangeResult.NotSupported(message);

                case { Config: { } config, Summary: { } summary, Errors.Count: 0 }:
                    LogOutcome(componentType, attempt, "changed");
                    return new ConfigChangeResult.Changed(config, summary);
            }

            LogInvalidOutput(componentType, attempt, string.Join(" ", reply.Errors));
            if (attempt >= maxAttempts)
            {
                LogOutcome(componentType, attempt, "rejected");
                return new ConfigChangeResult.Rejected(reply.Errors);
            }

            messages.AddRange(response.Messages);
            messages.Add(reply.Call is { } call
                ? new ChatMessage(ChatRole.Tool, [new FunctionResultContent(call.CallId, ConfigChatPrompt.FixRequest(reply.Errors))])
                : new ChatMessage(ChatRole.User, ConfigChatPrompt.ToolCallRequired));
        }
    }

    /// <summary>One model call with the timeout. Returns the response, or the failure outcome when the model fails.</summary>
    private async Task<(ChatResponse? Response, ConfigChangeResult? Failure)> CallModelAsync(
        List<ChatMessage> messages,
        ChatOptions chatOptions,
        string componentType,
        int attempt,
        CancellationToken cancellationToken)
    {
        using var timeout = new CancellationTokenSource(settings.LlmTimeout, settings.TimeProvider);
        using var linked = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, timeout.Token);
        try
        {
            return (await chatClient.GetResponseAsync(messages, chatOptions, linked.Token), null);
        }
        catch (Exception ex) when (IsTimeout(ex, cancellationToken))
        {
            LogTimedOut(ex, componentType, attempt, settings.LlmTimeout);
            return (null, new ConfigChangeResult.LlmTimedOut());
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogUnavailable(ex, componentType, attempt);
            return (null, new ConfigChangeResult.LlmUnavailable());
        }
    }

    /// <summary>Our timeout, the client's own (HttpClient throws TaskCanceledException) or a TimeoutException; never the caller's cancellation.</summary>
    private static bool IsTimeout(Exception ex, CancellationToken cancellationToken) =>
        !cancellationToken.IsCancellationRequested && ex is OperationCanceledException or TimeoutException;

    // The tools are declarations only: the client is called as is, without FunctionInvokingChatClient, and this loop
    // reads the call, validates it and asks for one fix, which automatic invocation cannot do.
    private ChatOptions CreateChatOptions(ConfigChangeCommand command) => new()
    {
        Instructions = ConfigChatPrompt.Instructions(command.Component, settings.TimeProvider.GetLocalNow()),
        Tools = ConfigChatTools.Create(command.Component.Schema),
        ToolMode = settings.RequireToolCall ? ChatToolMode.RequireAny : ChatToolMode.Auto,
        AllowMultipleToolCalls = false,
    };

    private static ModelReply ReadReply(IList<ChatMessage> messages, ConfigValidator validator)
    {
        var call = messages.SelectMany(message => message.Contents).OfType<FunctionCallContent>().FirstOrDefault();
        switch (call?.Name)
        {
            case ConfigChatTools.NotSupported:
                var message = ReadText(call, "message");
                return string.IsNullOrWhiteSpace(message)
                    ? new ModelReply(call, Errors: [new ValidationIssue("message", "must say in plain English what is not possible.")])
                    : new ModelReply(call, NotSupportedMessage: message.Trim());

            case ConfigChatTools.SetConfig:
                var errors = new List<ValidationIssue>();
                var config = ReadConfig(call, errors, validator);
                var summary = ReadText(call, "summary");
                if (string.IsNullOrWhiteSpace(summary))
                {
                    errors.Add(new ValidationIssue("summary", "must be one or two sentences saying what changed."));
                }

                return new ModelReply(call, config, summary?.Trim(), Errors: errors);

            default:
                var problem = call is null
                    ? "The answer did not call a tool."
                    : $"\"{call.Name}\" is not a tool; call {ConfigChatTools.SetConfig} or {ConfigChatTools.NotSupported}.";
                return new ModelReply(call, Errors: [new ValidationIssue(string.Empty, problem)]);
        }
    }

    /// <summary>The config argument, validated. Unknown keys, bad values and broken rules all end up in <paramref name="errors"/>.</summary>
    private static JsonObject? ReadConfig(FunctionCallContent call, List<ValidationIssue> errors, ConfigValidator validator)
    {
        var node = ReadArgument(call, "config");

        // Some models send the object as a JSON string; read it, then validate as usual.
        if (node is JsonValue value && value.TryGetValue(out string? text))
        {
            try
            {
                node = JsonNode.Parse(text);
            }
            catch (JsonException)
            {
                // Left as the string; the schema check below reports it.
            }
        }

        if (node is null)
        {
            errors.Add(new ValidationIssue("config", "is missing; pass the whole config."));
            return null;
        }

        // The model never sets the settings version; the browser stamps it on Keep, so an older server works with a newer browser package.
        if (node is JsonObject settings)
        {
            node = ConfigVersion.WithoutVersion(settings);
        }

        var result = validator.Validate(node);
        errors.AddRange(result.Errors);
        return result.IsValid ? node.AsObject() : null;
    }

    private static string? ReadText(FunctionCallContent call, string name) =>
        ReadArgument(call, name) is JsonValue value && value.TryGetValue(out string? text) ? text : null;

    private static JsonNode? ReadArgument(FunctionCallContent call, string name) =>
        call.Arguments?.TryGetValue(name, out var argument) == true && argument is not null
            ? argument as JsonNode ?? JsonSerializer.SerializeToNode(argument)
            : null;

    /// <summary>What the model answered: the tool call and what was read from it.</summary>
    private sealed record ModelReply(
        FunctionCallContent? Call,
        JsonObject? Config = null,
        string? Summary = null,
        string? NotSupportedMessage = null,
        IReadOnlyList<ValidationIssue>? Errors = null)
    {
        public IReadOnlyList<ValidationIssue> Errors { get; } = Errors ?? [];
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Config chat for {ComponentType}: the current config is invalid ({ErrorCount} errors); the model was not called.")]
    private partial void LogInvalidCurrentConfig(string componentType, int errorCount);

    [LoggerMessage(Level = LogLevel.Information, Message = "Config chat for {ComponentType}: {Outcome} after {Attempt} model call(s).")]
    private partial void LogOutcome(string componentType, int attempt, string outcome);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Config chat for {ComponentType}: model output on call {Attempt} is invalid: {Errors}")]
    private partial void LogInvalidOutput(string componentType, int attempt, string errors);

    [LoggerMessage(Level = LogLevel.Error, Message = "Config chat for {ComponentType}: model call {Attempt} timed out after {Timeout}.")]
    private partial void LogTimedOut(Exception exception, string componentType, int attempt, TimeSpan timeout);

    [LoggerMessage(Level = LogLevel.Error, Message = "Config chat for {ComponentType}: model call {Attempt} failed.")]
    private partial void LogUnavailable(Exception exception, string componentType, int attempt);

    // Prompts and replies can contain the admin's text, so they are logged only at Debug level.
    [LoggerMessage(Level = LogLevel.Debug, Message = "Config chat for {ComponentType}: instructions:\n{Instructions}\nrequest:\n{Request}")]
    private partial void LogPrompt(string componentType, string? instructions, string request);

    [LoggerMessage(Level = LogLevel.Debug, Message = "Config chat for {ComponentType}: model call {Attempt} called tool {Tool}.")]
    private partial void LogReply(string componentType, int attempt, string? tool);
}
