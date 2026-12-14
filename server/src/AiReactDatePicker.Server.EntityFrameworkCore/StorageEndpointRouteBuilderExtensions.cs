using System.Diagnostics.CodeAnalysis;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.EntityFrameworkCore;
using AiReactDatePicker.Server.EntityFrameworkCore.Contracts;
using AiReactDatePicker.Server.EntityFrameworkCore.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

// In this namespace so MapAiComponentConfigStorage is found next to the other MapXxx calls.
namespace Microsoft.AspNetCore.Builder;

/// <summary>Maps the storage endpoints for configs and version history.</summary>
public static class AiComponentConfigStorageEndpointRouteBuilderExtensions
{
    /// <summary>
    /// Maps <c>GET</c> and <c>PUT <paramref name="pattern"/>/{componentType}/{componentId}</c>, behind the same
    /// <c>Authorize</c> hook as the chat endpoint (the app fails at startup without it). Returns the group so the
    /// app can add its own rate limiting, CORS or other policies.
    /// </summary>
    public static RouteGroupBuilder MapAiComponentConfigStorage(this IEndpointRouteBuilder endpoints, [StringSyntax("Route")] string pattern)
    {
        _ = endpoints.ServiceProvider.GetService<IComponentRegistry>()
            ?? throw new InvalidOperationException("Call builder.Services.AddAiComponentConfig(...) before app.MapAiComponentConfigStorage(...): its Authorize hook guards the storage endpoints.");
        // Checked without resolving it, so no DbContext is built before startup.
        if (endpoints.ServiceProvider.GetService<IServiceProviderIsService>()?.IsService(typeof(IComponentConfigStore)) != true)
        {
            throw new InvalidOperationException("Call builder.Services.AddAiComponentConfigStorage(...) before app.MapAiComponentConfigStorage(...).");
        }

        var group = endpoints.MapGroup(pattern);

        group.MapGet("{componentType}/{componentId}", ComponentConfigStorageEndpoints.LoadAsync)
            .WithName("AiComponentConfigStorageLoad")
            .Produces<ComponentConfigLoadResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPut("{componentType}/{componentId}", ComponentConfigStorageEndpoints.SaveAsync)
            .WithName("AiComponentConfigStorageSave")
            .Accepts<ComponentConfigSaveRequest>("application/json")
            .Produces<ComponentConfigSaveResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return group;
    }
}
