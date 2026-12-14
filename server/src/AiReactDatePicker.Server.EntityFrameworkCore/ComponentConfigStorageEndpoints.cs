using System.Text.Json;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.EntityFrameworkCore.Contracts;
using AiReactDatePicker.Server.EntityFrameworkCore.Storage;
using AiReactDatePicker.Server.Validation;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.EntityFrameworkCore;

/// <summary>
/// The thin HTTP layer of the storage endpoints: authorize, check the route and body, call the store,
/// map the outcome to a status code. Same hook and ProblemDetails style as the chat endpoint.
/// </summary>
internal static class ComponentConfigStorageEndpoints
{
    public static async Task<IResult> LoadAsync(HttpContext http, string componentType, string componentId, CancellationToken cancellationToken)
    {
        if (Deny(http) is { } denied)
        {
            return denied;
        }

        if (CheckRoute(http, componentType, componentId) is { } invalid)
        {
            return invalid;
        }

        var stored = await http.RequestServices.GetRequiredService<IComponentConfigStore>().LoadAsync(componentType, componentId, cancellationToken);
        return Results.Ok(new ComponentConfigLoadResponse(
            stored.Config,
            [.. stored.Versions.Select(v => new ComponentConfigVersionContract(v.SavedAt, v.Summary, v.Config))],
            stored.Revision));
    }

    public static async Task<IResult> SaveAsync(HttpContext http, string componentType, string componentId, CancellationToken cancellationToken)
    {
        // 1. The customer's hook, before the body is read.
        if (Deny(http) is { } denied)
        {
            return denied;
        }

        // 2. HTTP-level checks.
        if (CheckRoute(http, componentType, componentId) is { } invalidRoute)
        {
            return invalidRoute;
        }

        var request = await ReadRequestAsync(http, cancellationToken);
        if (request is null)
        {
            return BadRequest("The request body must be a JSON object with config, newVersions and revision.");
        }

        if (request.Revision is not >= 0)
        {
            return BadRequest("revision must be the revision you loaded: a whole number, 0 for a component with nothing saved.");
        }

        var shapeErrors = new List<ValidationIssue>();
        if (request.Config is not JsonObject config)
        {
            shapeErrors.Add(new ValidationIssue("config", "must be a JSON object."));
            config = [];
        }

        var newVersions = ToVersions(request.NewVersions ?? [], shapeErrors);
        if (shapeErrors.Count > 0)
        {
            return Invalid(shapeErrors);
        }

        // 3. The work: validation against the schema, the revision check and the write.
        var store = http.RequestServices.GetRequiredService<IComponentConfigStore>();
        var result = await store.SaveAsync(new ComponentConfigSaveCommand(componentType, componentId, config, newVersions, request.Revision.Value), cancellationToken);

        return result switch
        {
            ComponentConfigSaveResult.Saved saved => Results.Ok(new ComponentConfigSaveResponse(saved.Revision)),
            ComponentConfigSaveResult.Invalid invalid => Invalid(invalid.Errors),
            ComponentConfigSaveResult.UnknownComponentType => UnknownComponentType(componentType),
            ComponentConfigSaveResult.Conflict => Problem(
                StatusCodes.Status409Conflict,
                "Changed by someone else",
                "These settings were saved by someone else after you opened them, so yours were not saved. Reload to see the latest settings, then make your change again."),
            _ => throw new InvalidOperationException($"Unhandled result {result.GetType().Name}."),
        };
    }

    /// <summary>The versions, or none when one of them is not <c>{ savedAt, summary, config }</c> (the problems go in <paramref name="errors"/>).</summary>
    private static List<ComponentConfigVersion> ToVersions(IReadOnlyList<ComponentConfigVersionContract?> versions, List<ValidationIssue> errors)
    {
        var result = new List<ComponentConfigVersion>(versions.Count);
        for (var i = 0; i < versions.Count; i++)
        {
            var prefix = $"newVersions[{i}]";
            if (versions[i] is not { } version)
            {
                errors.Add(new ValidationIssue(prefix, "must be an object with savedAt, summary and config."));
                continue;
            }

            if (version.SavedAt is null)
            {
                errors.Add(new ValidationIssue($"{prefix}.savedAt", "must be text."));
            }

            if (version.Summary is null)
            {
                errors.Add(new ValidationIssue($"{prefix}.summary", "must be text."));
            }

            if (version.Config is not JsonObject versionConfig)
            {
                errors.Add(new ValidationIssue($"{prefix}.config", "must be a JSON object."));
                continue;
            }

            if (version.SavedAt is not null && version.Summary is not null)
            {
                result.Add(new ComponentConfigVersion(version.SavedAt, version.Summary, versionConfig));
            }
        }

        return result;
    }

    /// <summary>401 or 403 when the customer's hook says no; a missing hook denies (startup validation should have caught it).</summary>
    private static IResult? Deny(HttpContext http)
    {
        var options = http.RequestServices.GetRequiredService<IOptions<AiComponentConfigOptions>>().Value;
        if (options.Authorize?.Invoke(http) == true)
        {
            return null;
        }

        return http.User.Identity?.IsAuthenticated == true
            ? Problem(StatusCodes.Status403Forbidden, "Not allowed", "You are not allowed to see or change these settings.")
            : Problem(StatusCodes.Status401Unauthorized, "Sign in required", "Sign in to see or change these settings.");
    }

    private static IResult? CheckRoute(HttpContext http, string componentType, string componentId)
    {
        if (http.RequestServices.GetRequiredService<IComponentRegistry>().Find(componentType) is null)
        {
            return UnknownComponentType(componentType);
        }

        return componentId.Length > ComponentConfigEntity.MaxComponentIdLength
            ? BadRequest($"The component id is too long. Keep it to {ComponentConfigEntity.MaxComponentIdLength} characters or fewer.")
            : null;
    }

    /// <summary>The request, or null when the body is missing, not JSON or not an object of the right shape.</summary>
    private static async Task<ComponentConfigSaveRequest?> ReadRequestAsync(HttpContext http, CancellationToken cancellationToken)
    {
        if (!http.Request.HasJsonContentType())
        {
            return null;
        }

        try
        {
            return await http.Request.ReadFromJsonAsync<ComponentConfigSaveRequest>(JsonSerializerOptions.Web, cancellationToken);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static IResult Invalid(IReadOnlyList<ValidationIssue> errors) => Results.Problem(
        statusCode: StatusCodes.Status400BadRequest,
        title: "Invalid request",
        detail: "The settings are not valid, so they were not saved.",
        extensions: new Dictionary<string, object?> { ["errors"] = errors });

    private static IResult UnknownComponentType(string componentType) => BadRequest($"Unknown componentType \"{componentType}\".");

    private static IResult BadRequest(string detail) => Problem(StatusCodes.Status400BadRequest, "Invalid request", detail);

    private static IResult Problem(int statusCode, string title, string detail) =>
        Results.Problem(statusCode: statusCode, title: title, detail: detail);
}
