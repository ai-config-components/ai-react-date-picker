using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Tests;

/// <summary>Every outcome of GET and PUT /api/ai-config/storage/{componentType}/{componentId}.</summary>
public sealed class ComponentConfigStorageEndpointTests
{
    private const string ComponentUrl = StorageApp.Route + "/datepicker/booking-date";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static object Save(int revision, object? config = null, object[]? newVersions = null) =>
        new { config = config ?? StorageApp.Config(), newVersions = newVersions ?? [], revision };

    private static object Version(string savedAt = "2026-12-11T09:00:00.000Z", string summary = "Two months are shown.", object? config = null) =>
        new { savedAt, summary, config = config ?? StorageApp.Config() };

    [Fact]
    public async Task Anonymous_users_the_hook_denies_get_401_on_load_and_save()
    {
        await using var app = await StorageApp.StartAsync(_ => false);
        var client = app.CreateClient();

        var load = await client.GetAsync(ComponentUrl, Ct);
        var save = await client.PutAsync(ComponentUrl, new StringContent("not json", Encoding.UTF8, "application/json"), Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, load.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, save.StatusCode);
    }

    [Fact]
    public async Task Signed_in_users_the_hook_denies_get_403_and_nothing_is_saved()
    {
        var allowed = false;
        await using var app = await StorageApp.StartAsync(_ => allowed);
        var client = app.CreateClient();
        client.DefaultRequestHeaders.Add(StorageApp.SignedInHeader, "yes");

        var save = await client.PutAsJsonAsync(ComponentUrl, Save(0), Ct);
        allowed = true;
        var load = await client.GetFromJsonAsync<JsonObject>(ComponentUrl, Ct);

        Assert.Equal(HttpStatusCode.Forbidden, save.StatusCode);
        Assert.Null(load!["config"]);
    }

    [Fact]
    public async Task A_component_with_nothing_saved_loads_as_null_config_no_versions_and_revision_0()
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().GetAsync(ComponentUrl, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("""{"config":null,"versions":[],"revision":0}""", await response.Content.ReadAsStringAsync(Ct));
    }

    [Fact]
    public async Task A_save_returns_the_new_revision_and_loads_back()
    {
        await using var app = await StorageApp.StartAsync();
        var client = app.CreateClient();

        var save = await client.PutAsJsonAsync(ComponentUrl, Save(0, newVersions: [Version()]), Ct);
        var load = await client.GetAsync(ComponentUrl, Ct);

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        Assert.Equal("""{"revision":1}""", await save.Content.ReadAsStringAsync(Ct));
        Assert.Equal(
            """{"config":{"version":1,"monthsShown":2},"versions":[{"savedAt":"2026-12-11T09:00:00.000Z","summary":"Two months are shown.","config":{"version":1,"monthsShown":2}}],"revision":1}""",
            await load.Content.ReadAsStringAsync(Ct));
    }

    [Fact]
    public async Task A_save_without_newVersions_saves_the_config_alone()
    {
        await using var app = await StorageApp.StartAsync();

        var save = await app.CreateClient().PutAsJsonAsync(ComponentUrl, new { config = StorageApp.Config(), revision = 0 }, Ct);

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
    }

    [Fact]
    public async Task A_save_from_a_stale_revision_is_a_409()
    {
        await using var app = await StorageApp.StartAsync();
        var client = app.CreateClient();
        await client.PutAsJsonAsync(ComponentUrl, Save(0), Ct);

        var response = await client.PutAsJsonAsync(ComponentUrl, Save(0, StorageApp.Config(3)), Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.Conflict);
        Assert.StartsWith("These settings were saved by someone else", (string)problem["detail"]!);
    }

    [Fact]
    public async Task An_invalid_config_is_a_400_with_its_errors()
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().PutAsJsonAsync(ComponentUrl, Save(0, StorageApp.Config(9)), Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("config.monthsShown", (string)problem["errors"]![0]!["path"]!);
    }

    [Fact]
    public async Task An_invalid_version_is_a_400_with_its_errors()
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().PutAsJsonAsync(
            ComponentUrl,
            Save(0, newVersions: [Version(), Version(savedAt: "yesterday", config: new { monthsShown = "two" })]),
            Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(
            ["newVersions[1].savedAt", "newVersions[1].config.monthsShown"],
            problem["errors"]!.AsArray().Select(e => (string)e!["path"]!));
    }

    [Fact]
    public async Task A_version_of_the_wrong_shape_is_a_400_with_its_errors()
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().PutAsJsonAsync(
            ComponentUrl,
            Save(0, config: new[] { 1 }, newVersions: [new { savedAt = "2026-12-11T09:00:00.000Z", config = "{}" }]),
            Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(
            ["config", "newVersions[0].summary", "newVersions[0].config"],
            problem["errors"]!.AsArray().Select(e => (string)e!["path"]!));
    }

    [Fact]
    public async Task An_unknown_component_type_is_a_400_on_load_and_save()
    {
        await using var app = await StorageApp.StartAsync();
        var client = app.CreateClient();
        const string url = StorageApp.Route + "/carousel/booking-date";

        await AssertProblemAsync(await client.GetAsync(url, Ct), HttpStatusCode.BadRequest, "Unknown componentType \"carousel\".");
        await AssertProblemAsync(await client.PutAsJsonAsync(url, Save(0), Ct), HttpStatusCode.BadRequest, "Unknown componentType \"carousel\".");
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("""{"config":{},"revision":"one"}""")]
    public async Task A_body_that_is_not_a_save_is_a_400(string body)
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().PutAsync(ComponentUrl, new StringContent(body, Encoding.UTF8, "application/json"), Ct);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("""{"config":{}}""")]
    [InlineData("""{"config":{},"revision":-1}""")]
    public async Task A_missing_or_negative_revision_is_a_400(string body)
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().PutAsync(ComponentUrl, new StringContent(body, Encoding.UTF8, "application/json"), Ct);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.StartsWith("revision must be", (string)problem["detail"]!);
    }

    [Fact]
    public async Task A_component_id_over_200_characters_is_a_400()
    {
        await using var app = await StorageApp.StartAsync();

        var response = await app.CreateClient().GetAsync($"{StorageApp.Route}/datepicker/{new string('a', 201)}", Ct);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest);
    }

    private static async Task<JsonObject> AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string? detail = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = (await response.Content.ReadFromJsonAsync<JsonObject>(Ct))!;
        if (detail is not null)
        {
            Assert.Equal(detail, (string)problem["detail"]!);
        }

        return problem;
    }
}
