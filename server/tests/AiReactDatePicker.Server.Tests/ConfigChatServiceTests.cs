using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Chat;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.DatePicker;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace AiReactDatePicker.Server.Tests;

public sealed class ConfigChatServiceTests
{
    private static readonly ComponentDefinition DatePicker = DatePickerComponent.Create();

    private readonly FakeChatClient model = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 10, 9, 0, 0, TimeSpan.Zero)) { };
    private readonly AiComponentConfigOptions options = new() { Authorize = _ => true };

    public ConfigChatServiceTests()
    {
        clock.SetLocalTimeZone(TimeZoneInfo.Utc);
        options.TimeProvider = clock;
    }

    private ConfigChatService CreateService() =>
        new(model, Options.Create(options), NullLogger<ConfigChatService>.Instance);

    private Task<ConfigChangeResult> ChangeAsync(string request = "block weekends", string currentConfig = """{ "monthsShown": 2 }""", CancellationToken? cancellationToken = null) =>
        CreateService().ChangeConfigAsync(new ConfigChangeCommand(DatePicker, request, JsonNode.Parse(currentConfig)!.AsObject()), cancellationToken ?? TestContext.Current.CancellationToken);

    [Fact]
    public async Task Valid_first_time_returns_the_config_and_summary_after_one_call()
    {
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 2, blockedWeekdays = new[] { "saturday", "sunday" } }, "Weekends are now blocked."));

        var result = await ChangeAsync();

        var changed = Assert.IsType<ConfigChangeResult.Changed>(result);
        Assert.Equal("""{"monthsShown":2,"blockedWeekdays":["saturday","sunday"]}""", changed.Config.ToJsonString());
        Assert.Equal("Weekends are now blocked.", changed.Summary);
        Assert.Single(model.Calls);
    }

    public static TheoryData<string, string> SupportedRequests => new()
    {
        { "show week numbers", """{ "monthsShown": 2, "showWeekNumbers": true }""" },
        { "add a Today button", """{ "monthsShown": 2, "todayButton": "Today" }""" },
        { "block the July school holidays", """{ "monthsShown": 2, "excludeDateIntervals": [{ "start": "2027-07-03", "end": "2027-07-18" }] }""" },
    };

    [Theory]
    [MemberData(nameof(SupportedRequests))]
    public async Task Requests_the_library_can_do_produce_a_valid_config(string request, string config)
    {
        model.Reply(FakeChatClient.ToolCall("set_config", new { config = JsonNode.Parse(config), summary = "Done." }));

        var result = await ChangeAsync(request);

        var changed = Assert.IsType<ConfigChangeResult.Changed>(result);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(config), changed.Config));
        Assert.Single(model.Calls);
        var configSchema = Assert.IsAssignableFrom<AIFunctionDeclaration>(model.Calls[0].Options!.Tools![0])
            .JsonSchema.GetProperty("properties").GetProperty("config").GetProperty("properties");
        Assert.True(configSchema.TryGetProperty("showWeekNumbers", out _));
        Assert.True(configSchema.TryGetProperty("todayButton", out _));
        Assert.True(configSchema.TryGetProperty("excludeDateIntervals", out _));
    }

    [Fact]
    public async Task Offers_the_two_tools_without_forcing_a_call_by_default()
    {
        model.Reply(FakeChatClient.NotSupported("No."));

        await ChangeAsync();

        var chatOptions = model.Calls[0].Options!;
        Assert.Equal(ChatToolMode.Auto, chatOptions.ToolMode);
        Assert.False(chatOptions.AllowMultipleToolCalls);
        Assert.Equal(["set_config", "not_supported"], chatOptions.Tools!.Select(t => t.Name));

        var setConfig = Assert.IsAssignableFrom<AIFunctionDeclaration>(chatOptions.Tools![0]);
        var configSchema = setConfig.JsonSchema.GetProperty("properties").GetProperty("config");
        Assert.False(configSchema.GetProperty("additionalProperties").GetBoolean());
        Assert.True(configSchema.GetProperty("properties").TryGetProperty("blockedWeekdays", out _));
        Assert.False(configSchema.TryGetProperty("$schema", out _));
        Assert.DoesNotContain("x-messages", configSchema.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task RequireToolCall_forces_a_call_for_models_that_accept_it()
    {
        options.RequireToolCall = true;
        model.Reply(FakeChatClient.NotSupported("No."));

        await ChangeAsync();

        Assert.Equal(ChatToolMode.RequireAny, model.Calls[0].Options!.ToolMode);
    }

    [Fact]
    public async Task Tells_the_model_today_the_settings_and_the_current_config_as_data()
    {
        model.Reply(FakeChatClient.NotSupported("No."));

        await ChangeAsync("from next monday", """{ "monthsShown": 2 }""");

        var call = model.Calls[0];
        var instructions = call.Options!.Instructions!;
        Assert.Contains("Today is Thursday, 2026-12-10", instructions);
        Assert.Contains("change only what the request asks for, and keep every other setting", instructions);
        Assert.Contains("- blockedWeekdays: Days of the week the user cannot pick", instructions);
        Assert.Contains("- minDaysFromToday: The earliest date the user can pick, as a number of days from today", instructions);
        Assert.Contains("use \"minDaysFromToday\" and \"maxDaysFromToday\", not \"minDate\" and \"maxDate\"", instructions);
        Assert.Contains("must never make a date pickable that was not pickable before", instructions);
        Assert.Contains("  - theme.accentColor: Colour of selected days", instructions);

        var user = Assert.Single(call.Messages, m => m.Role == ChatRole.User).Text;
        Assert.Contains("<current_config>", user);
        Assert.Contains("\"monthsShown\": 2", user);
        Assert.Contains("<request>\nfrom next monday\n</request>", user.ReplaceLineEndings("\n"));
    }

    [Fact]
    public async Task The_model_never_sees_the_settings_version()
    {
        model.Reply(FakeChatClient.NotSupported("No."));

        await ChangeAsync(currentConfig: """{ "version": 1, "monthsShown": 2 }""");

        var call = model.Calls[0];
        var setConfig = Assert.IsAssignableFrom<AIFunctionDeclaration>(call.Options!.Tools![0]);
        var configSchema = setConfig.JsonSchema.GetProperty("properties").GetProperty("config");
        Assert.False(configSchema.GetProperty("properties").TryGetProperty("version", out _));
        Assert.DoesNotContain("- version:", call.Options.Instructions!);
        var user = Assert.Single(call.Messages, m => m.Role == ChatRole.User).Text;
        Assert.Contains("\"monthsShown\": 2", user);
        Assert.DoesNotContain("version", user);
    }

    [Fact]
    public async Task A_version_set_by_the_model_is_dropped_before_validation()
    {
        model.Reply(FakeChatClient.SetConfig(new { version = 2, monthsShown = 3 }, "Three months are shown."));

        var result = await ChangeAsync();

        var changed = Assert.IsType<ConfigChangeResult.Changed>(result);
        Assert.Equal("""{"monthsShown":3}""", changed.Config.ToJsonString());
        Assert.Single(model.Calls);
    }

    [Fact]
    public async Task Not_supported_returns_the_message()
    {
        model.Reply(FakeChatClient.NotSupported("This date picker cannot show a scrolling wheel."));

        var result = await ChangeAsync("show a scrolling wheel");

        Assert.Equal(new ConfigChangeResult.NotSupported("This date picker cannot show a scrolling wheel."), result);
    }

    [Fact]
    public async Task Valid_after_the_fix_sends_the_errors_back_once()
    {
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 9 }, callId: "call_a"))
             .Reply(FakeChatClient.SetConfig(new { monthsShown = 4 }, "Four months are shown.", callId: "call_b"));

        var result = await ChangeAsync("show nine months");

        Assert.Equal("Four months are shown.", Assert.IsType<ConfigChangeResult.Changed>(result).Summary);
        Assert.Equal(2, model.Calls.Count);

        var fix = model.Calls[1].Messages.Last();
        Assert.Equal(ChatRole.Tool, fix.Role);
        var toolResult = Assert.IsType<FunctionResultContent>(Assert.Single(fix.Contents));
        Assert.Equal("call_a", toolResult.CallId);
        Assert.Contains("\"monthsShown\" must be a whole number from 1 to 4.", toolResult.Result!.ToString());
    }

    [Fact]
    public async Task Still_invalid_after_the_fix_is_rejected_after_two_calls()
    {
        model.Reply(FakeChatClient.SetConfig(new { minDate = "2027-02-01", maxDate = "2027-01-01" }))
             .Reply(FakeChatClient.SetConfig(new { minDate = "2027-02-01", maxDate = "2027-01-02" }));

        var result = await ChangeAsync();

        var rejected = Assert.IsType<ConfigChangeResult.Rejected>(result);
        Assert.Equal(["maxDate"], rejected.Errors.Select(e => e.Path));
        Assert.Equal(2, model.Calls.Count);
    }

    [Fact]
    public async Task Unknown_keys_from_the_model_are_never_returned()
    {
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 2, onSelect = "alert(1)" }))
             .Reply(FakeChatClient.SetConfig(new { monthsShown = 2, weekStart = "monday" }));

        var result = await ChangeAsync();

        Assert.Equal(["weekStart"], Assert.IsType<ConfigChangeResult.Rejected>(result).Errors.Select(e => e.Path));
    }

    [Fact]
    public async Task With_no_fix_attempts_the_model_is_called_once()
    {
        options.MaxFixAttempts = 0;
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 9 }));

        Assert.IsType<ConfigChangeResult.Rejected>(await ChangeAsync());
        Assert.Single(model.Calls);
    }

    [Fact]
    public async Task An_answer_without_a_tool_call_is_asked_again()
    {
        model.Reply(FakeChatClient.Text("Sure, I blocked weekends."))
             .Reply(FakeChatClient.SetConfig(new { blockedWeekdays = new[] { "saturday", "sunday" } }));

        Assert.IsType<ConfigChangeResult.Changed>(await ChangeAsync());
        Assert.Equal("Answer by calling set_config or not_supported.", model.Calls[1].Messages.Last().Text);
    }

    [Fact]
    public async Task A_missing_summary_counts_as_invalid_output()
    {
        model.Reply(FakeChatClient.ToolCall("set_config", new { config = new { monthsShown = 2 } }))
             .Reply(FakeChatClient.ToolCall("set_config", new { config = new { monthsShown = 2 }, summary = " " }));

        var result = await ChangeAsync();

        Assert.Equal(["summary"], Assert.IsType<ConfigChangeResult.Rejected>(result).Errors.Select(e => e.Path));
    }

    [Fact]
    public async Task A_config_sent_as_a_JSON_string_is_read_and_validated()
    {
        model.Reply(FakeChatClient.ToolCall("set_config", new { config = """{"monthsShown":3}""", summary = "Three months." }));

        var result = await ChangeAsync();

        Assert.Equal("""{"monthsShown":3}""", Assert.IsType<ConfigChangeResult.Changed>(result).Config.ToJsonString());
    }

    [Fact]
    public async Task An_invalid_current_config_is_reported_without_calling_the_model()
    {
        var result = await ChangeAsync(currentConfig: """{ "monthsShown": 7, "colour": "red" }""");

        Assert.Equal(["monthsShown", "colour"], Assert.IsType<ConfigChangeResult.InvalidCurrentConfig>(result).Errors.Select(e => e.Path));
        Assert.Empty(model.Calls);
    }

    [Fact]
    public async Task A_failing_model_is_reported_as_unavailable()
    {
        model.Throw(new HttpRequestException("Connection refused"));

        Assert.IsType<ConfigChangeResult.LlmUnavailable>(await ChangeAsync());
    }

    [Fact]
    public async Task A_slow_model_times_out()
    {
        options.LlmTimeout = TimeSpan.FromSeconds(30);
        var started = new TaskCompletionSource();
        model.Then(async cancellationToken =>
        {
            started.SetResult();
            await Task.Delay(Timeout.Infinite, cancellationToken);
            throw new InvalidOperationException("Unreachable.");
        });

        var change = ChangeAsync();
        await started.Task;
        clock.Advance(TimeSpan.FromSeconds(31));

        Assert.IsType<ConfigChangeResult.LlmTimedOut>(await change);
    }

    [Fact]
    public async Task The_callers_cancellation_reaches_the_model_and_is_rethrown()
    {
        using var caller = new CancellationTokenSource();
        var started = new TaskCompletionSource();
        model.Then(async cancellationToken =>
        {
            started.SetResult();
            await Task.Delay(Timeout.Infinite, cancellationToken);
            throw new InvalidOperationException("Unreachable.");
        });

        var change = ChangeAsync(cancellationToken: caller.Token);
        await started.Task;
        await caller.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => change);
        Assert.True(model.Calls[0].CancellationToken.IsCancellationRequested);
    }
}
