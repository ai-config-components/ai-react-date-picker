using System.Net;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Tests;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace AiReactDatePicker.Server.Container.Tests;

/// <summary>The container host: both authorization modes, the startup check, CORS and the logs.</summary>
public sealed class ContainerHostTests
{
    private const string Secret = "a-shared-secret-of-at-least-32-bytes-0123456789";
    private const string AllowedOrigin = "https://admin.example.test";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static Dictionary<string, string?> JwtSettings() => new()
    {
        ["Llm:ApiKey"] = ContainerApp.ApiKey,
        ["Auth:Jwt:Authority"] = Tokens.Authority,
        ["Auth:Jwt:Audience"] = Tokens.Audience,
        ["Auth:Jwt:RequiredClaim"] = Tokens.RoleClaim,
        ["Auth:Jwt:RequiredClaimValue"] = Tokens.AdminRole,
        ["Cors:AllowedOrigins"] = AllowedOrigin,
    };

    private static Dictionary<string, string?> SignedTokenSettings() => new()
    {
        ["Llm:ApiKey"] = ContainerApp.ApiKey,
        ["Auth:SignedToken:Secret"] = Secret,
        ["Cors:AllowedOrigins"] = AllowedOrigin,
    };

    /// <summary>JWT mode with the identity provider's metadata given in memory, so no test calls the network.</summary>
    private static ContainerApp JwtApp(Dictionary<string, string?>? settings = null) =>
        new(settings ?? JwtSettings(), services => services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
        {
            var metadata = new OpenIdConnectConfiguration { Issuer = Tokens.Authority };
            metadata.SigningKeys.Add(Tokens.ProviderKey);
            options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(metadata);
        }));

    private static async Task AssertChangedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(Ct))!;
        Assert.Equal(1, body["config"]!["monthsShown"]!.GetValue<int>());
    }

    // JWT mode

    [Fact]
    public async Task Jwt_mode_a_token_with_the_required_role_gets_a_validated_config()
    {
        await using var app = JwtApp();
        app.Model.Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), Tokens.Jwt([Tokens.AdminRole]));

        await AssertChangedAsync(response);
    }

    [Fact]
    public async Task Jwt_mode_no_token_is_a_401_and_the_model_is_not_called()
    {
        await using var app = JwtApp();

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), bearerToken: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(app.Model.Calls);
    }

    [Fact]
    public async Task Jwt_mode_a_token_without_the_required_role_is_a_403()
    {
        await using var app = JwtApp();

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), Tokens.Jwt(["viewer"]));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Empty(app.Model.Calls);
    }

    [Fact]
    public async Task Jwt_mode_a_token_for_another_audience_or_signed_by_another_key_is_a_401()
    {
        await using var app = JwtApp();
        var client = app.CreateClient();
        var otherKey = new RsaSecurityKey(System.Security.Cryptography.RSA.Create(2048)) { KeyId = "test-key" };

        var otherAudience = await ContainerApp.PostChangeAsync(client, Tokens.Jwt([Tokens.AdminRole], audience: "another-api"));
        var otherKeySigned = await ContainerApp.PostChangeAsync(client, Tokens.Jwt([Tokens.AdminRole], key: otherKey));

        Assert.Equal(HttpStatusCode.Unauthorized, otherAudience.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, otherKeySigned.StatusCode);
    }

    [Fact]
    public async Task Jwt_mode_a_space_separated_claim_such_as_scope_matches_one_of_its_values()
    {
        var settings = JwtSettings();
        settings["Auth:Jwt:RequiredClaim"] = "scope";
        await using var app = JwtApp(settings);
        app.Model.Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));
        var token = new Microsoft.IdentityModel.JsonWebTokens.JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Tokens.Authority,
            Audience = Tokens.Audience,
            Claims = new Dictionary<string, object> { ["sub"] = "admin-1", ["scope"] = $"openid {Tokens.AdminRole}" },
            Expires = DateTime.UtcNow.AddMinutes(10),
            SigningCredentials = new SigningCredentials(Tokens.ProviderKey, SecurityAlgorithms.RsaSha256),
        });

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), token);

        await AssertChangedAsync(response);
    }

    // Signed-token mode

    [Fact]
    public async Task Signed_token_mode_a_valid_token_gets_a_validated_config()
    {
        await using var app = new ContainerApp(SignedTokenSettings());
        app.Model.Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), Tokens.Signed(Secret));

        await AssertChangedAsync(response);
    }

    public static TheoryData<string, string> RefusedSignedTokens() => new()
    {
        { "no token", "" },
        { "expired", Tokens.Signed(Secret, issuedAgo: TimeSpan.FromMinutes(10), lifetime: TimeSpan.FromMinutes(5)) },
        { "wrong secret", Tokens.Signed("another-secret-that-is-also-32-bytes-long-000") },
        { "lives too long", Tokens.Signed(Secret, lifetime: TimeSpan.FromHours(1)) },
        { "no subject", Tokens.Signed(Secret, subject: null) },
        { "another audience", Tokens.Signed(Secret, audience: "something-else") },
        { "not a token", "not.a.token" },
    };

    [Theory]
    [MemberData(nameof(RefusedSignedTokens))]
    public async Task Signed_token_mode_refuses_a_bad_token_with_401(string reason, string token)
    {
        await using var app = new ContainerApp(SignedTokenSettings());

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), token.Length == 0 ? null : token);

        Assert.True(response.StatusCode == HttpStatusCode.Unauthorized, $"{reason}: got {(int)response.StatusCode}");
        Assert.Empty(app.Model.Calls);
    }

    [Fact]
    public async Task Signed_token_mode_refuses_a_token_without_a_signature()
    {
        await using var app = new ContainerApp(SignedTokenSettings());
        var signed = Tokens.Signed(Secret);
        var parts = signed.Split('.');
        var unsigned = $"{Base64UrlEncoder.Encode("""{"alg":"none","typ":"JWT"}""")}.{parts[1]}.";

        var response = await ContainerApp.PostChangeAsync(app.CreateClient(), unsigned);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    // The startup check

    public static TheoryData<string, string> MissingSettings() => new()
    {
        { "Llm:ApiKey", "Llm__ApiKey is not set" },
        { "Auth:SignedToken:Secret", "No authorization is configured" },
    };

    [Theory]
    [MemberData(nameof(MissingSettings))]
    public async Task Without_a_required_setting_the_app_does_not_start_and_names_it(string removed, string message)
    {
        var settings = SignedTokenSettings();
        settings.Remove(removed);
        await using var app = new ContainerApp(settings);

        Assert.Contains(message, app.StartupFailure());
    }

    [Fact]
    public async Task Both_authorization_modes_at_once_do_not_start()
    {
        var settings = JwtSettings();
        settings["Auth:SignedToken:Secret"] = Secret;
        await using var app = new ContainerApp(settings);

        Assert.Contains("Set only one authorization mode", app.StartupFailure());
    }

    [Fact]
    public async Task Jwt_mode_without_a_required_claim_does_not_start()
    {
        var settings = JwtSettings();
        settings.Remove("Auth:Jwt:RequiredClaimValue");
        await using var app = new ContainerApp(settings);

        Assert.Contains("Auth__Jwt__RequiredClaimValue", app.StartupFailure());
    }

    [Theory]
    [InlineData("Auth:SignedToken:Secret", "too-short", "Auth__SignedToken__Secret is too short")]
    [InlineData("Cors:AllowedOrigins", "*", "Cors__AllowedOrigins")]
    [InlineData("Cors:AllowedOrigins", "https://admin.example.test/", "Cors__AllowedOrigins")]
    [InlineData("Llm:Provider", "OpenAI", "Llm__Provider \"OpenAI\" is not supported")]
    public async Task An_invalid_setting_does_not_start(string key, string value, string message)
    {
        var settings = SignedTokenSettings();
        settings[key] = value;
        await using var app = new ContainerApp(settings);

        var failure = app.StartupFailure();

        Assert.Contains(message, failure);
        Assert.DoesNotContain(Secret, failure);
    }

    // CORS and the route

    [Fact]
    public async Task Cors_allows_a_listed_origin_and_refuses_any_other()
    {
        await using var app = new ContainerApp(SignedTokenSettings());
        var client = app.CreateClient();

        var allowed = await client.SendAsync(Preflight(AllowedOrigin), Ct);
        var refused = await client.SendAsync(Preflight("https://evil.example.test"), Ct);

        Assert.Equal(AllowedOrigin, Assert.Single(allowed.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Contains("authorization", allowed.Headers.GetValues("Access-Control-Allow-Headers").Single(), StringComparison.OrdinalIgnoreCase);
        Assert.False(refused.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Cors_answers_a_real_request_from_a_listed_origin()
    {
        await using var app = new ContainerApp(SignedTokenSettings());
        app.Model.Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));
        var client = app.CreateClient();
        client.DefaultRequestHeaders.Add("Origin", AllowedOrigin);

        var response = await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret));

        await AssertChangedAsync(response);
        Assert.Equal(AllowedOrigin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
    }

    [Fact]
    public async Task The_route_can_be_changed()
    {
        var settings = SignedTokenSettings();
        settings["Route"] = "/config-chat";
        await using var app = new ContainerApp(settings);
        app.Model.Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));
        var client = app.CreateClient();

        var moved = await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret), "/config-chat");
        var old = await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret));

        await AssertChangedAsync(moved);
        Assert.Equal(HttpStatusCode.NotFound, old.StatusCode);
    }

    // Logs

    [Fact]
    public async Task The_secret_api_key_and_tokens_are_never_logged()
    {
        await using var app = new ContainerApp(SignedTokenSettings());
        app.Model.Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));
        var client = app.CreateClient();
        var good = Tokens.Signed(Secret);
        var expired = Tokens.Signed(Secret, issuedAgo: TimeSpan.FromMinutes(10));
        var forged = Tokens.Signed("another-secret-that-is-also-32-bytes-long-000");

        await ContainerApp.PostChangeAsync(client, good);
        await ContainerApp.PostChangeAsync(client, expired);
        await ContainerApp.PostChangeAsync(client, forged);

        Assert.NotEmpty(app.Logs.Lines);
        foreach (var line in app.Logs.Lines)
        {
            foreach (var secret in new[] { Secret, ContainerApp.ApiKey, good, expired, forged, good.Split('.')[2], forged.Split('.')[2] })
            {
                Assert.DoesNotContain(secret, line);
            }
        }
    }

    private static HttpRequestMessage Preflight(string origin)
    {
        var request = new HttpRequestMessage(HttpMethod.Options, ContainerApp.DefaultRoute);
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "authorization,content-type");
        return request;
    }
    // Rate limit and health

    [Fact]
    public async Task By_default_the_21st_request_in_a_minute_from_one_caller_is_a_429()
    {
        await using var app = new ContainerApp(SignedTokenSettings());
        var client = app.CreateClient();

        // Without a token each request is a 401, but it still counts against the caller's address.
        for (var i = 0; i < 20; i++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await ContainerApp.PostChangeAsync(client, bearerToken: null)).StatusCode);
        }

        var response = await ContainerApp.PostChangeAsync(client, bearerToken: null);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.True(response.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(Ct))!;
        Assert.Equal("Too many requests", body["title"]!.GetValue<string>());
        Assert.Empty(app.Model.Calls);
    }

    [Fact]
    public async Task The_limit_is_per_token_subject_so_one_admin_does_not_block_another()
    {
        var settings = SignedTokenSettings();
        settings["RateLimit:PermitLimit"] = "2";
        await using var app = new ContainerApp(settings);
        app.Model
            .Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }))
            .Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }))
            .Reply(FakeChatClient.SetConfig(new { monthsShown = 1 }));
        var client = app.CreateClient();

        await AssertChangedAsync(await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret, subject: "admin-1")));
        await AssertChangedAsync(await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret, subject: "admin-1")));
        var third = await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret, subject: "admin-1"));
        var otherAdmin = await ContainerApp.PostChangeAsync(client, Tokens.Signed(Secret, subject: "admin-2"));

        Assert.Equal(HttpStatusCode.TooManyRequests, third.StatusCode);
        await AssertChangedAsync(otherAdmin);
        Assert.Equal(3, app.Model.Calls.Count);
    }

    [Fact]
    public async Task A_429_carries_the_CORS_header_so_the_page_can_read_it()
    {
        var settings = SignedTokenSettings();
        settings["RateLimit:PermitLimit"] = "1";
        await using var app = new ContainerApp(settings);
        var client = app.CreateClient();
        client.DefaultRequestHeaders.Add("Origin", AllowedOrigin);

        await ContainerApp.PostChangeAsync(client, bearerToken: null);
        var response = await ContainerApp.PostChangeAsync(client, bearerToken: null);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal(AllowedOrigin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
    }

    [Theory]
    [InlineData("RateLimit:PermitLimit", "0", "RateLimit__PermitLimit")]
    [InlineData("RateLimit:PermitLimit", "10001", "RateLimit__PermitLimit")]
    [InlineData("RateLimit:Window", "00:00:00.5", "RateLimit__Window")]
    [InlineData("RateLimit:Window", "02:00:00", "RateLimit__Window")]
    public async Task An_invalid_rate_limit_does_not_start(string key, string value, string message)
    {
        var settings = SignedTokenSettings();
        settings[key] = value;
        await using var app = new ContainerApp(settings);

        Assert.Contains(message, app.StartupFailure());
    }

    [Fact]
    public async Task Health_answers_without_a_token_and_never_calls_the_model()
    {
        await using var app = new ContainerApp(SignedTokenSettings());

        var response = await app.CreateClient().GetAsync("/health", Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync(Ct));
        Assert.Empty(app.Model.Calls);
    }
}
