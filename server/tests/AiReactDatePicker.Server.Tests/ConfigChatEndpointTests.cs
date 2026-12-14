using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.Tests;

/// <summary>Every outcome of POST /api/ai-config, through the sample host with a fake model.</summary>
public sealed class ConfigChatEndpointTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string Route = "/api/ai-config";
    private const string SignedInHeader = "X-Test-Signed-In";

    private readonly FakeChatClient model = new();

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    /// <summary>A client whose app uses the fake model. With no hook given, the sample's local-only hook applies (TestServer has no IP, so it denies).</summary>
    private HttpClient CreateClient(Func<HttpContext, bool>? authorize = null) =>
        factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<IChatClient>(model);
            services.AddSingleton<IStartupFilter, SignInFromHeader>();
            if (authorize is not null)
            {
                services.PostConfigure<AiComponentConfigOptions>(options => options.Authorize = authorize);
            }
        })).CreateClient();

    private HttpClient CreateAllowedClient() => CreateClient(_ => true);

    private static object Body(string request = "block weekends", string componentType = "datepicker", object? currentConfig = null) =>
        new { componentType, request, currentConfig = currentConfig ?? new { monthsShown = 2 } };

    [Fact]
    public async Task Anonymous_requests_the_hook_denies_get_401_before_the_body_is_read()
    {
        var client = CreateClient();

        var response = await client.PostAsync(Route, new StringContent("not json", Encoding.UTF8, "application/json"), Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(model.Calls);
    }

    [Fact]
    public async Task Signed_in_users_the_hook_denies_get_403()
    {
        var client = CreateClient(_ => false);
        client.DefaultRequestHeaders.Add(SignedInHeader, "yes");

        var response = await client.PostAsJsonAsync(Route, Body(), Ct);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Empty(model.Calls);
    }

    [Theory]
    [InlineData("", "Type what you would like to change.")]
    [InlineData("   ", "Type what you would like to change.")]
    public async Task An_empty_request_is_a_400(string request, string detail)
    {
        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(request), Ct);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, detail);
    }

    [Fact]
    public async Task A_request_over_500_characters_is_a_400_and_500_is_fine()
    {
        model.Reply(FakeChatClient.NotSupported("No."));
        var client = CreateAllowedClient();

        var tooLong = await client.PostAsJsonAsync(Route, Body(new string('x', 501)), Ct);
        var atLimit = await client.PostAsJsonAsync(Route, Body(new string('x', 500)), Ct);

        await AssertProblemAsync(tooLong, HttpStatusCode.BadRequest, "The request is too long. Keep it to 500 characters or fewer.");
        Assert.Equal(HttpStatusCode.OK, atLimit.StatusCode);
    }

    [Fact]
    public async Task An_unknown_component_type_is_a_400()
    {
        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(componentType: "carousel"), Ct);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, "Unknown componentType \"carousel\".");
    }

    [Fact]
    public async Task A_body_that_is_not_a_JSON_object_is_a_400()
    {
        var response = await CreateAllowedClient().PostAsync(Route, new StringContent("[1,2]", Encoding.UTF8, "application/json"), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_current_config_that_is_not_an_object_is_a_400()
    {
        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(currentConfig: new[] { 1 }), Ct);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, "currentConfig must be a JSON object (use {} for no settings).");
    }

    [Fact]
    public async Task An_invalid_current_config_is_a_400_listing_the_problems()
    {
        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(currentConfig: new { monthsShown = 9 }), Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest, "The current settings are not valid, so they cannot be changed. Fix them first.");
        Assert.Equal("""[{"path":"monthsShown","message":"must be a whole number from 1 to 4."}]""", problem["errors"]!.ToJsonString());
        Assert.Empty(model.Calls);
    }

    [Fact]
    public async Task A_current_config_from_a_newer_version_is_a_400_that_says_to_update_the_server()
    {
        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(currentConfig: new { version = 2, monthsShown = 9 }), Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest, "The current settings are not valid, so they cannot be changed. Fix them first.");
        var error = Assert.Single(problem["errors"]!.AsArray());
        Assert.Equal("version", (string?)error!["path"]);
        Assert.Contains("Update the server", (string?)error["message"]);
        Assert.Empty(model.Calls);
    }

    [Fact]
    public async Task A_current_config_with_version_1_is_accepted()
    {
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 3 }, "Three months are shown."));

        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(currentConfig: new { version = 1, monthsShown = 2 }), Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task A_valid_change_is_a_200_with_config_and_summary()
    {
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 2, blockedWeekdays = new[] { "saturday", "sunday" } }, "Weekends are now blocked."));

        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(), Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(
            """{"config":{"monthsShown":2,"blockedWeekdays":["saturday","sunday"]},"summary":"Weekends are now blocked."}""",
            await response.Content.ReadAsStringAsync(Ct));
    }

    [Fact]
    public async Task Not_supported_is_a_200_with_the_message()
    {
        model.Reply(FakeChatClient.NotSupported("This date picker cannot show a scrolling wheel."));

        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body("show a scrolling wheel"), Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(
            """{"message":"This date picker cannot show a scrolling wheel.","notSupported":true}""",
            await response.Content.ReadAsStringAsync(Ct));
    }

    [Fact]
    public async Task Invalid_output_after_the_fix_attempt_is_a_422_without_a_config()
    {
        model.Reply(FakeChatClient.SetConfig(new { monthsShown = 9 }))
             .Reply(FakeChatClient.SetConfig(new { monthsShown = 9 }));

        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(), Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.UnprocessableEntity,
            "The assistant's answer did not pass the settings check, so nothing was changed. Try rephrasing the request.");
        Assert.Null(problem["config"]);
        Assert.Equal(2, model.Calls.Count);
    }

    [Fact]
    public async Task An_unreachable_model_is_a_502_without_technical_details()
    {
        model.Throw(new HttpRequestException("Connection refused by api.example.com"));

        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(), Ct);

        await AssertProblemAsync(response, HttpStatusCode.BadGateway, "The assistant could not be reached. If this keeps happening, its setup (such as the API key) needs checking; the server logs say more.");
        Assert.DoesNotContain("api.example.com", await response.Content.ReadAsStringAsync(Ct));
    }

    [Fact]
    public async Task A_model_timeout_is_a_504()
    {
        model.Throw(new TimeoutException("The operation has timed out."));

        var response = await CreateAllowedClient().PostAsJsonAsync(Route, Body(), Ct);

        await AssertProblemAsync(response, HttpStatusCode.GatewayTimeout, "The assistant did not answer in time. Try again.");
    }

    [Fact]
    public async Task An_app_without_an_authorize_hook_fails_at_startup()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddSingleton<IChatClient>(model);
        builder.Services.AddAiComponentConfig(_ => { }).AddDatePicker();
        await using var app = builder.Build();
        app.MapAiComponentConfig(Route);

        var error = await Assert.ThrowsAsync<OptionsValidationException>(() => app.StartAsync(Ct));

        Assert.Contains("set options.Authorize", error.Message);
    }

    [Fact]
    public async Task Mapping_the_endpoint_without_any_component_fails()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddSingleton<IChatClient>(model);
        builder.Services.AddAiComponentConfig(options => options.Authorize = _ => true);
        await using var app = builder.Build();

        var error = Assert.Throws<InvalidOperationException>(() => app.MapAiComponentConfig(Route));

        Assert.Contains(".AddDatePicker()", error.Message);
    }

    [Fact]
    public async Task Adding_the_same_component_twice_fails_when_the_endpoint_is_mapped()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddSingleton<IChatClient>(model);
        builder.Services.AddAiComponentConfig(options => options.Authorize = _ => true).AddDatePicker().AddDatePicker();
        await using var app = builder.Build();

        var error = Assert.Throws<InvalidOperationException>(() => app.MapAiComponentConfig(Route));

        Assert.Contains("'datepicker' was added twice", error.Message);
    }

    private static async Task<JsonObject> AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string detail)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = (await response.Content.ReadFromJsonAsync<JsonObject>(Ct))!;
        Assert.Equal(detail, (string?)problem["detail"]);
        return problem;
    }

    /// <summary>Marks the request as signed in when the test header is present, to tell 401 from 403.</summary>
    private sealed class SignInFromHeader : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use((http, nextMiddleware) =>
            {
                if (http.Request.Headers.ContainsKey(SignedInHeader))
                {
                    http.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Name, "admin")], authenticationType: "Test"));
                }

                return nextMiddleware(http);
            });
            next(app);
        };
    }
}
