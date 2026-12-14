using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.Container;

/// <summary>
/// A per-caller limit on the chat route, because customers cannot add their own policy to the image and every
/// request can spend their LLM key. The caller is the token's subject, or the connection's address when the request
/// has no valid token, so a flood of anonymous requests is limited too without touching signed-in admins.
/// </summary>
internal static class ContainerRateLimiting
{
    public const string Policy = "ai-component-config";

    public static IServiceCollection AddContainerRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(_ => { });
        services.AddOptions<RateLimiterOptions>()
            .Configure<IOptions<RateLimitSettings>>((limiter, settings) =>
            {
                var limit = settings.Value;
                limiter.AddPolicy(Policy, http => RateLimitPartition.GetFixedWindowLimiter(
                    CallerOf(http),
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = limit.PermitLimit, Window = limit.Window, QueueLimit = 0 }));
                limiter.OnRejected = RejectAsync;
            });
        return services;
    }

    private static string CallerOf(HttpContext http) =>
        http.User.Identity?.IsAuthenticated == true && http.User.FindFirst("sub")?.Value is { Length: > 0 } subject
            ? $"sub:{subject}"
            : $"address:{http.Connection.RemoteIpAddress}";

    private static async ValueTask RejectAsync(OnRejectedContext context, CancellationToken cancellationToken)
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter =
                Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
        }

        await Results.Problem(
                statusCode: StatusCodes.Status429TooManyRequests,
                title: "Too many requests",
                detail: "Too many changes were asked for in a short time. Wait a moment, then try again.")
            .ExecuteAsync(context.HttpContext);
    }
}
