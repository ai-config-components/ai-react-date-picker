using System.Text;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.Container;

// The container's settings, each read from an environment variable (README.md). Validation messages
// name the variable as the customer types it, with "__" for the section separator.

/// <summary>Which model the handler calls, and with whose key. Section <c>Llm</c>.</summary>
public sealed class LlmSettings
{
    public const string Section = "Llm";

    /// <summary>Only <c>Anthropic</c> for now: each provider adds a dependency to the image, so another is added only when needed.</summary>
    public string Provider { get; set; } = "Anthropic";

    public string Model { get; set; } = "claude-sonnet-5-5";

    /// <summary>The customer's API key. Required; never logged.</summary>
    public string? ApiKey { get; set; }
}

/// <summary>The browser origins allowed to call the route. Section <c>Cors</c>.</summary>
public sealed class CorsSettings
{
    public const string Section = "Cors";

    /// <summary>
    /// Comma-separated origins such as <c>https://admin.example.com</c>. Empty: no other origin may
    /// call the route, which suits a container behind the customer's own reverse proxy.
    /// </summary>
    public string? AllowedOrigins { get; set; }

    public string[] Origins =>
        (AllowedOrigins ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

/// <summary>How a caller proves they may change settings. Section <c>Auth</c>. Exactly one mode must be set.</summary>
public sealed class AuthSettings
{
    public const string Section = "Auth";

    public JwtAuthSettings Jwt { get; set; } = new();

    public SignedTokenAuthSettings SignedToken { get; set; } = new();

    public bool UsesJwt => Jwt.IsSet;

    public bool UsesSignedToken => SignedToken.IsSet;
}

/// <summary>A JWT from the customer's identity provider, validated with ASP.NET Core's JWT bearer handler.</summary>
public sealed class JwtAuthSettings
{
    /// <summary>The identity provider's URL; its signing keys are read from its OpenID Connect metadata.</summary>
    public string? Authority { get; set; }

    /// <summary>Optional: the expected <c>iss</c> when it differs from what the metadata says.</summary>
    public string? Issuer { get; set; }

    public string? Audience { get; set; }

    /// <summary>The claim that marks who may change settings, for example <c>roles</c>, <c>groups</c> or <c>scope</c>.</summary>
    public string? RequiredClaim { get; set; }

    /// <summary>The value that claim must have, for example <c>ai-config-admin</c>.</summary>
    public string? RequiredClaimValue { get; set; }

    internal bool IsSet =>
        !string.IsNullOrWhiteSpace(Authority) || !string.IsNullOrWhiteSpace(Issuer) || !string.IsNullOrWhiteSpace(Audience)
        || !string.IsNullOrWhiteSpace(RequiredClaim) || !string.IsNullOrWhiteSpace(RequiredClaimValue);
}

/// <summary>A short-lived HS256 token signed by the customer's backend with a shared secret (README.md).</summary>
public sealed class SignedTokenAuthSettings
{
    /// <summary>The <c>aud</c> every signed token must carry, so a token made for something else is refused.</summary>
    public const string Audience = "ai-component-config";

    /// <summary>The shared secret, at least 32 bytes. Never logged.</summary>
    public string? Secret { get; set; }

    /// <summary>The longest a token may live (<c>exp</c> minus <c>iat</c>). Default 5 minutes.</summary>
    public TimeSpan MaxLifetime { get; set; } = TimeSpan.FromMinutes(5);

    internal bool IsSet => !string.IsNullOrEmpty(Secret);

    internal byte[] SecretBytes => Encoding.UTF8.GetBytes(Secret ?? string.Empty);
}

/// <summary>How many chat requests one caller may send in a window. Section <c>RateLimit</c>.</summary>
public sealed class RateLimitSettings
{
    public const string Section = "RateLimit";

    /// <summary>Requests per window for one caller. Default 20.</summary>
    public int PermitLimit { get; set; } = 20;

    /// <summary>The window, as <c>hh:mm:ss</c>. Default one minute.</summary>
    public TimeSpan Window { get; set; } = TimeSpan.FromMinutes(1);
}

internal sealed class LlmSettingsValidator : IValidateOptions<LlmSettings>
{
    public ValidateOptionsResult Validate(string? name, LlmSettings settings)
    {
        var failures = new List<string>();
        if (!string.Equals(settings.Provider, "Anthropic", StringComparison.OrdinalIgnoreCase))
        {
            failures.Add($"Llm__Provider \"{settings.Provider}\" is not supported. The only provider is Anthropic.");
        }

        if (string.IsNullOrWhiteSpace(settings.Model))
        {
            failures.Add("Llm__Model is empty. Set the model name, for example claude-sonnet-5-5.");
        }

        if (string.IsNullOrWhiteSpace(settings.ApiKey))
        {
            failures.Add("Llm__ApiKey is not set. Set it to your Anthropic API key.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}

internal sealed class CorsSettingsValidator : IValidateOptions<CorsSettings>
{
    public ValidateOptionsResult Validate(string? name, CorsSettings settings)
    {
        var failures = new List<string>();
        foreach (var origin in settings.Origins)
        {
            var valid = Uri.TryCreate(origin, UriKind.Absolute, out var uri)
                && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp)
                && uri.AbsolutePath == "/" && !origin.EndsWith('/') && string.IsNullOrEmpty(uri.Query);
            if (!valid)
            {
                failures.Add($"Cors__AllowedOrigins: \"{origin}\" is not an origin. Use the scheme, host and port only, for example https://admin.example.com (no path, no trailing slash, no *).");
            }
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}

internal sealed class AuthSettingsValidator : IValidateOptions<AuthSettings>
{
    public ValidateOptionsResult Validate(string? name, AuthSettings settings)
    {
        if (!settings.UsesJwt && !settings.UsesSignedToken)
        {
            return ValidateOptionsResult.Fail(
                "No authorization is configured, so the container will not start. Set either Auth__Jwt__Authority, Auth__Jwt__Audience, " +
                "Auth__Jwt__RequiredClaim and Auth__Jwt__RequiredClaimValue (a JWT from your identity provider), or Auth__SignedToken__Secret " +
                "(a short-lived token your backend signs). See the image's README.");
        }

        if (settings.UsesJwt && settings.UsesSignedToken)
        {
            return ValidateOptionsResult.Fail("Both Auth__Jwt__* and Auth__SignedToken__Secret are set. Set only one authorization mode.");
        }

        return settings.UsesJwt ? ValidateJwt(settings.Jwt) : ValidateSignedToken(settings.SignedToken);
    }

    private static ValidateOptionsResult ValidateJwt(JwtAuthSettings jwt)
    {
        var failures = new List<string>();
        if (!Uri.TryCreate(jwt.Authority, UriKind.Absolute, out var authority) || authority.Scheme != Uri.UriSchemeHttps)
        {
            failures.Add("Auth__Jwt__Authority must be the https URL of your identity provider, for example https://login.example.com/realms/main.");
        }

        if (string.IsNullOrWhiteSpace(jwt.Audience))
        {
            failures.Add("Auth__Jwt__Audience is not set. Set the audience (aud) your identity provider puts in tokens for this API.");
        }

        if (string.IsNullOrWhiteSpace(jwt.RequiredClaim) || string.IsNullOrWhiteSpace(jwt.RequiredClaimValue))
        {
            failures.Add(
                "Auth__Jwt__RequiredClaim and Auth__Jwt__RequiredClaimValue must both be set, for example roles and ai-config-admin, " +
                "so that only your admins, not every user of your identity provider, can change settings.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }

    private static ValidateOptionsResult ValidateSignedToken(SignedTokenAuthSettings signed)
    {
        var failures = new List<string>();
        if (signed.SecretBytes.Length < 32)
        {
            failures.Add("Auth__SignedToken__Secret is too short. Use at least 32 random bytes, for example the output of: openssl rand -base64 48");
        }

        if (signed.MaxLifetime < TimeSpan.FromSeconds(30) || signed.MaxLifetime > TimeSpan.FromHours(1))
        {
            failures.Add("Auth__SignedToken__MaxLifetime must be from 00:00:30 to 01:00:00.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}

internal sealed class RateLimitSettingsValidator : IValidateOptions<RateLimitSettings>
{
    public ValidateOptionsResult Validate(string? name, RateLimitSettings settings)
    {
        var failures = new List<string>();
        if (settings.PermitLimit is < 1 or > 10_000)
        {
            failures.Add("RateLimit__PermitLimit must be a whole number from 1 to 10000 (requests per caller in each window).");
        }

        if (settings.Window < TimeSpan.FromSeconds(1) || settings.Window > TimeSpan.FromHours(1))
        {
            failures.Add("RateLimit__Window must be from 00:00:01 to 01:00:00.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}
