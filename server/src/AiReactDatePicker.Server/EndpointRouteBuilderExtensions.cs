using System.Diagnostics.CodeAnalysis;
using AiReactDatePicker.Server;
using AiReactDatePicker.Server.Contracts;
using AiReactDatePicker.Server.Components;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

// In this namespace so MapAiComponentConfig is found next to the other MapXxx calls.
namespace Microsoft.AspNetCore.Builder;

/// <summary>Maps the AI component config endpoint.</summary>
public static class AiComponentConfigEndpointRouteBuilderExtensions
{
    /// <summary>
    /// Maps <c>POST <paramref name="pattern"/></c>, which implements the chat contract in docs/design.md.
    /// Returns the builder so the app can add its own rate limiting, CORS or other policies.
    /// </summary>
    public static RouteHandlerBuilder MapAiComponentConfig(this IEndpointRouteBuilder endpoints, [StringSyntax("Route")] string pattern)
    {
        _ = endpoints.ServiceProvider.GetService<IComponentRegistry>()
            ?? throw new InvalidOperationException("Call builder.Services.AddAiComponentConfig(...) before app.MapAiComponentConfig(...).");

        return endpoints.MapPost(pattern, ConfigChatEndpoint.HandleAsync)
            .WithName("AiComponentConfig")
            .Accepts<ConfigChatRequest>("application/json")
            .Produces<ConfigChatResponse>()
            .Produces<ConfigChatNotSupportedResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status504GatewayTimeout);
    }
}
