using System.Runtime.CompilerServices;
using System.Text.Json;
using Microsoft.Extensions.AI;

namespace AiReactDatePicker.Server.Tests;

/// <summary>An IChatClient that answers from a script and records every call. No real LLM.</summary>
internal sealed class FakeChatClient : IChatClient
{
    private readonly Queue<Func<CancellationToken, Task<ChatResponse>>> replies = new();

    public List<RecordedCall> Calls { get; } = [];

    public FakeChatClient Reply(ChatResponse response) => Then(_ => Task.FromResult(response));

    public FakeChatClient Throw(Exception exception) => Then(_ => Task.FromException<ChatResponse>(exception));

    public FakeChatClient Then(Func<CancellationToken, Task<ChatResponse>> reply)
    {
        replies.Enqueue(reply);
        return this;
    }

    public async Task<ChatResponse> GetResponseAsync(IEnumerable<ChatMessage> messages, ChatOptions? options = null, CancellationToken cancellationToken = default)
    {
        Calls.Add(new RecordedCall([.. messages], options, cancellationToken));
        if (!replies.TryDequeue(out var reply))
        {
            throw new InvalidOperationException($"The fake model was called {Calls.Count} times; no reply is scripted for that call.");
        }

        return await reply(cancellationToken);
    }

    public async IAsyncEnumerable<ChatResponseUpdate> GetStreamingResponseAsync(
        IEnumerable<ChatMessage> messages,
        ChatOptions? options = null,
        [EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        var response = await GetResponseAsync(messages, options, cancellationToken);
        foreach (var update in response.ToChatResponseUpdates())
        {
            yield return update;
        }
    }

    public object? GetService(Type serviceType, object? serviceKey = null) => serviceType.IsInstanceOfType(this) ? this : null;

    public void Dispose()
    {
    }

    /// <summary>A reply that calls one tool. Arguments arrive as JsonElements, as from real providers.</summary>
    public static ChatResponse ToolCall(string name, object arguments, string callId = "call_1")
    {
        var element = JsonSerializer.SerializeToElement(arguments, JsonSerializerOptions.Web);
        var dictionary = element.EnumerateObject().ToDictionary(p => p.Name, p => (object?)p.Value.Clone());
        return new ChatResponse(new ChatMessage(ChatRole.Assistant, [new FunctionCallContent(callId, name, dictionary)]));
    }

    public static ChatResponse SetConfig(object config, string summary = "Done.", string callId = "call_1") =>
        ToolCall("set_config", new { config, summary }, callId);

    public static ChatResponse NotSupported(string message) => ToolCall("not_supported", new { message });

    public static ChatResponse Text(string text) => new(new ChatMessage(ChatRole.Assistant, text));

    public sealed record RecordedCall(List<ChatMessage> Messages, ChatOptions? Options, CancellationToken CancellationToken);
}
