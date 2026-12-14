using System.Text.Json;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Validation;

namespace AiReactDatePicker.Server.Tests;

/// <summary>The settings version; the browser twin is packages/ai-react-date-picker/tests/engine/validation/schema-version.test.ts.</summary>
public sealed class ConfigVersionTests
{
    private static JsonElement Schema(string json) => JsonDocument.Parse(json).RootElement;

    [Fact]
    public void Declared_reads_the_one_value_of_the_version_enum()
    {
        Assert.Equal(2, ConfigVersion.Declared(Schema("""{ "properties": { "version": { "type": "integer", "enum": [2] } } }""")));
        Assert.Null(ConfigVersion.Declared(Schema("""{ "properties": { "version": { "enum": [1, 2] } } }""")));
        Assert.Null(ConfigVersion.Declared(Schema("""{ "properties": { "version": { "enum": ["2"] } } }""")));
        Assert.Null(ConfigVersion.Declared(Schema("""{ "properties": { "size": { "type": "integer" } } }""")));
        Assert.Null(ConfigVersion.Declared(Schema("""{ "type": "object" }""")));
    }

    [Theory]
    [InlineData("""{ "version": 3 }""", true)]
    [InlineData("""{ "version": 2 }""", false)]
    [InlineData("""{ "version": 1 }""", false)]
    [InlineData("""{}""", false)]
    [InlineData("""{ "version": "3" }""", false)]
    [InlineData("""{ "version": 2.5 }""", false)]
    [InlineData("""[3]""", false)]
    public void NewerVersionIssue_reports_only_a_whole_number_above_the_current_version(string config, bool reported)
    {
        var issue = ConfigVersion.NewerVersionIssue(JsonNode.Parse(config), currentVersion: 2);

        Assert.Equal(reported, issue is not null);
        if (issue is not null)
        {
            Assert.Equal("version", issue.Path);
            Assert.Contains("reads up to version 2", issue.Message);
        }
    }

    [Fact]
    public void WithoutVersion_removes_only_the_top_level_version_and_leaves_the_original()
    {
        var config = JsonNode.Parse("""{ "version": 1, "size": 1, "nested": { "version": 5 } }""")!.AsObject();

        var copy = ConfigVersion.WithoutVersion(config);

        Assert.Equal("""{"size":1,"nested":{"version":5}}""", copy.ToJsonString());
        Assert.True(config.ContainsKey("version"));
    }

    [Fact]
    public void SchemaWithoutVersion_drops_only_the_version_setting()
    {
        var schema = ConfigVersion.SchemaWithoutVersion(Schema("""{ "properties": { "version": { "enum": [1] }, "size": { "type": "integer" } } }"""));

        Assert.Equal("""{"properties":{"size":{"type":"integer"}}}""", schema.GetRawText());
    }
}
