using System.Text.Json;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Chat;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server;

/// <summary>
/// The thin HTTP layer: authorize, read and check the request, call the service, map the outcome
/// to a status code. The body is read by hand so that nothing is read before the hook has run.
/// </summary>
internal static class ConfigChatEndpoint
{
    public static async Task<IResult> HandleAsync(HttpContext http, CancellationToken cancellationToken)
    {
        var options = http.RequestServices.GetRequiredService<IOptions<AiComponentConfigOptions>>().Value;

        // 1. The customer's hook, before anything else. A missing hook denies (startup validation should have caught it).
        if (options.Authorize?.Invoke(http) != true)
        {
            return http.User.Identity?.IsAuthenticated == true
                ? Problem(StatusCodes.Status403Forbidden, "Not allowed", "You are not allowed to change these settings.")
                : Problem(StatusCodes.Status401Unauthorized, "Sign in required", "Sign in to change these settings.");
        }

        // 2. HTTP-level checks.
        var request = await ReadRequestAsync(http, cancellationToken);
        if (request is null)
        {
            return BadRequest("The request body must be a JSON object with componentType, request and currentConfig.");
        }

        var text = request.Request?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return BadRequest("Type what you would like to change.");
        }

        if (text.Length > options.MaxRequestLength)
        {
            return BadRequest($"The request is too long. Keep it to {options.MaxRequestLength} characters or fewer.");
        }

        var component = request.ComponentType is null ? null : http.RequestServices.GetRequiredService<IComponentRegistry>().Find(request.ComponentType);
        if (component is null)
        {
            return BadRequest($"Unknown componentType \"{request.ComponentType}\".");
        }

        if (request.CurrentConfig is not JsonObject currentConfig)
        {
            return BadRequest("currentConfig must be a JSON object (use {} for no settings).");
        }

        // 3. The work. Resolved only now, so an unauthorized request never touches the LLM client.
        var service = http.RequestServices.GetRequiredService<IConfigChatService>();
        var result = await service.ChangeConfigAsync(new ConfigChangeCommand(component, text, currentConfig), cancellationToken);

        return result switch
        {
            ConfigChangeResult.Changed changed => Results.Ok(new ConfigChatResponse(changed.Config, changed.Summary)),
            ConfigChangeResult.NotSupported notSupported => Results.Ok(new ConfigChatNotSupportedResponse(notSupported.Message)),
            ConfigChangeResult.InvalidCurrentConfig invalid => Results.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid request",
                detail: "The current settings are not valid, so they cannot be changed. Fix them first.",
                extensions: new Dictionary<string, object?> { ["errors"] = invalid.Errors }),
            ConfigChangeResult.Rejected => Problem(
                StatusCodes.Status422UnprocessableEntity,
                "Could not make that change",
                "The assistant's answer did not pass the settings check, so nothing was changed. Try rephrasing the request."),
            ConfigChangeResult.LlmTimedOut => Problem(
                StatusCodes.Status504GatewayTimeout,
                "The assistant took too long",
                "The assistant did not answer in time. Try again."),
            ConfigChangeResult.LlmUnavailable => Problem(
                StatusCodes.Status502BadGateway,
                "The assistant is not available",
                "The assistant could not be reached. If this keeps happening, its setup (such as the API key) needs checking; the server logs say more."),
            _ => throw new InvalidOperationException($"Unhandled result {result.GetType().Name}."),
        };
    }

    /// <summary>The request, or null when the body is missing, not JSON or not an object.</summary>
    private static async Task<ConfigChatRequest?> ReadRequestAsync(HttpContext http, CancellationToken cancellationToken)
    {
        if (!http.Request.HasJsonContentType())
        {
            return null;
        }

        try
        {
            return await http.Request.ReadFromJsonAsync<ConfigChatRequest>(JsonSerializerOptions.Web, cancellationToken);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static IResult BadRequest(string detail) => Problem(StatusCodes.Status400BadRequest, "Invalid request", detail);

    private static IResult Problem(int statusCode, string title, string detail) =>
        Results.Problem(statusCode: statusCode, title: title, detail: detail);
}
