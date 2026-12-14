using AiReactDatePicker.Server;
using AiReactDatePicker.Server.Container;
using Anthropic;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Options;

// The container image's host: the AiReactDatePicker.Server handler, configured only through environment
// variables (README.md), since customers cannot add code to the image. Every setting is read when the app starts, so a missing API key
// or missing authorization settings stop it with a message naming the variable.
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOptions<LlmSettings>().BindConfiguration(LlmSettings.Section).ValidateOnStart();
builder.Services.AddOptions<CorsSettings>().BindConfiguration(CorsSettings.Section).ValidateOnStart();
builder.Services.AddOptions<AuthSettings>().BindConfiguration(AuthSettings.Section).ValidateOnStart();
builder.Services.AddOptions<RateLimitSettings>().BindConfiguration(RateLimitSettings.Section).ValidateOnStart();
builder.Services.AddSingleton<IValidateOptions<LlmSettings>, LlmSettingsValidator>();
builder.Services.AddSingleton<IValidateOptions<CorsSettings>, CorsSettingsValidator>();
builder.Services.AddSingleton<IValidateOptions<AuthSettings>, AuthSettingsValidator>();
builder.Services.AddSingleton<IValidateOptions<RateLimitSettings>, RateLimitSettingsValidator>();

builder.Services.AddProblemDetails();
builder.Services.AddChatClient(services =>
{
    var llm = services.GetRequiredService<IOptions<LlmSettings>>().Value;
    return new AnthropicClient { ApiKey = llm.ApiKey! }.AsIChatClient(llm.Model, defaultMaxOutputTokens: 8192);
});

builder.Services.AddAiComponentConfig(options => options.Authorize = ContainerAuthorization.IsAllowed).AddDatePicker();
builder.Services.AddContainerAuthorization();
builder.Services.AddContainerRateLimiting();
builder.Services.AddHealthChecks();

// Bearer tokens, not cookies, so no credentials mode. With no origins set, no other origin is allowed.
builder.Services.AddCors();
builder.Services.AddOptions<Microsoft.AspNetCore.Cors.Infrastructure.CorsOptions>()
    .Configure<IOptions<CorsSettings>>((cors, settings) => cors.AddDefaultPolicy(policy => policy
        .WithOrigins(settings.Value.Origins)
        .WithMethods(HttpMethods.Post)
        .AllowAnyHeader()));

var app = builder.Build();

var route = app.Configuration["Route"] is { Length: > 0 } configured ? configured : "/api/ai-config";

app.UseExceptionHandler();
app.UseCors();
app.UseAuthentication();
// After authentication, so the limit is per signed-in caller.
app.UseRateLimiter();

// Liveness for orchestrators: no token, no rate limit, and it never calls the model.
app.MapHealthChecks("/health");
app.MapAiComponentConfig(route).RequireRateLimiting(ContainerRateLimiting.Policy);

try
{
    app.Run();
}
catch (Exception exception) when (SettingsFailures(exception) is { Count: > 0 } failures)
{
    // A plain summary next to the host's own error log, then fail as before (a non-zero exit code).
    Console.Error.WriteLine("The container cannot start because of its settings:");
    foreach (var failure in failures)
    {
        Console.Error.WriteLine($"  - {failure}");
    }

    throw;
}

// Startup validation throws one OptionsValidationException, or an AggregateException when several settings sections fail.
static List<string> SettingsFailures(Exception exception) => exception switch
{
    OptionsValidationException single => [.. single.Failures],
    AggregateException many when many.InnerExceptions.All(inner => inner is OptionsValidationException) =>
        [.. many.InnerExceptions.Cast<OptionsValidationException>().SelectMany(inner => inner.Failures)],
    _ => [],
};

/// <summary>Visible to the tests' WebApplicationFactory.</summary>
public partial class Program;
