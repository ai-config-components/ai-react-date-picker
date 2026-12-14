using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace AiReactDatePicker.Server.Container;

/// <summary>
/// Fills in the handler's Authorize hook from settings, because a separate process cannot see the customer's login. Both modes read a bearer token with
/// ASP.NET Core's JWT bearer handler: a JWT from the customer's identity provider, or an HS256 token
/// the customer's backend signs with a shared secret. A missing or invalid token leaves the caller
/// anonymous, so the handler answers 401; a valid JWT without the required claim gets 403.
/// </summary>
internal static class ContainerAuthorization
{
    public static IServiceCollection AddContainerAuthorization(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<AuthSettings>>((jwt, auth) => ConfigureJwtBearer(jwt, auth.Value));
        return services;
    }

    /// <summary>The handler's hook: true when the bearer token was valid and, in JWT mode, carries the required claim.</summary>
    public static bool IsAllowed(HttpContext http)
    {
        if (http.User.Identity?.IsAuthenticated != true)
        {
            return false;
        }

        var auth = http.RequestServices.GetRequiredService<IOptions<AuthSettings>>().Value;
        return auth.UsesSignedToken || HasRequiredClaim(http.User, auth.Jwt);
    }

    private static bool HasRequiredClaim(ClaimsPrincipal user, JwtAuthSettings jwt) =>
        user.FindAll(jwt.RequiredClaim!).Any(claim =>
            claim.Value == jwt.RequiredClaimValue
            // A space-separated claim such as scope="read ai-config".
            || claim.Value.Split(' ', StringSplitOptions.RemoveEmptyEntries).Contains(jwt.RequiredClaimValue));

    private static void ConfigureJwtBearer(JwtBearerOptions options, AuthSettings auth)
    {
        // Keep claim names as they are in the token (roles, scope, sub), so RequiredClaim matches what the customer sees.
        options.MapInboundClaims = false;

        if (auth.UsesJwt)
        {
            options.Authority = auth.Jwt.Authority;
            options.Audience = auth.Jwt.Audience;
            if (!string.IsNullOrWhiteSpace(auth.Jwt.Issuer))
            {
                options.TokenValidationParameters.ValidIssuer = auth.Jwt.Issuer;
            }

            return;
        }

        if (auth.UsesSignedToken)
        {
            ConfigureSignedToken(options, auth.SignedToken);
        }
    }

    private static void ConfigureSignedToken(JwtBearerOptions options, SignedTokenAuthSettings signed)
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            IssuerSigningKey = new SymmetricSecurityKey(signed.SecretBytes),
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            ValidateIssuerSigningKey = true,
            RequireSignedTokens = true,
            ValidateIssuer = false,
            ValidAudience = SignedTokenAuthSettings.Audience,
            RequireExpirationTime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
        };

        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = context =>
            {
                if (context.SecurityToken is not JsonWebToken token || !IsShortLived(token, signed.MaxLifetime) || string.IsNullOrEmpty(token.Subject))
                {
                    // The reason only, never the token.
                    context.Fail("The signed token needs sub, iat and exp, and may live at most Auth__SignedToken__MaxLifetime.");
                }

                return Task.CompletedTask;
            },
        };
    }

    private static bool IsShortLived(JsonWebToken token, TimeSpan maxLifetime) =>
        token.TryGetPayloadValue<long>(JwtRegisteredClaimNames.Iat, out _)
        && token.ValidTo - token.IssuedAt <= maxLifetime;
}
