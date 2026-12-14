using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace AiReactDatePicker.Server.Container.Tests;

/// <summary>Tokens for the tests: identity-provider JWTs, and signed tokens built by hand exactly as the README shows.</summary>
internal static class Tokens
{
    public const string Authority = "https://login.example.test/";
    public const string Audience = "ai-config-api";
    public const string RoleClaim = "roles";
    public const string AdminRole = "ai-config-admin";

    /// <summary>The identity provider's signing key (in a real setup it comes from the provider's metadata).</summary>
    public static RsaSecurityKey ProviderKey { get; } = new(RSA.Create(2048)) { KeyId = "test-key" };

    public static string Jwt(string[] roles, string audience = Audience, SecurityKey? key = null)
    {
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = Authority,
            Audience = audience,
            Claims = new Dictionary<string, object> { ["sub"] = "admin-1", [RoleClaim] = roles },
            Expires = DateTime.UtcNow.AddMinutes(10),
            SigningCredentials = new SigningCredentials(key ?? ProviderKey, SecurityAlgorithms.RsaSha256),
        };
        return new JsonWebTokenHandler().CreateToken(descriptor);
    }

    /// <summary>
    /// A signed token as the customer's backend makes one (README.md): base64url header and payload,
    /// then base64url(HMAC-SHA256(secret, "header.payload")). Times in seconds since 1970.
    /// </summary>
    public static string Signed(
        string secret,
        TimeSpan? issuedAgo = null,
        TimeSpan? lifetime = null,
        string? subject = "admin-1",
        string audience = "ai-component-config")
    {
        var issuedAt = DateTimeOffset.UtcNow - (issuedAgo ?? TimeSpan.Zero);
        var payload = new Dictionary<string, object>
        {
            ["aud"] = audience,
            ["iat"] = issuedAt.ToUnixTimeSeconds(),
            ["exp"] = (issuedAt + (lifetime ?? TimeSpan.FromMinutes(5))).ToUnixTimeSeconds(),
        };
        if (subject is not null)
        {
            payload["sub"] = subject;
        }

        var unsigned = $"{Encode("""{"alg":"HS256","typ":"JWT"}"""u8.ToArray())}.{Encode(JsonSerializer.SerializeToUtf8Bytes(payload))}";
        var signature = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.ASCII.GetBytes(unsigned));
        return $"{unsigned}.{Encode(signature)}";
    }

    private static string Encode(byte[] bytes) => Base64UrlEncoder.Encode(bytes);
}
