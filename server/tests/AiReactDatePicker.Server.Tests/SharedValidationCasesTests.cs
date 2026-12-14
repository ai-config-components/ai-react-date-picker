using System.Globalization;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.DatePicker;
using Microsoft.Extensions.Time.Testing;

namespace AiReactDatePicker.Server.Tests;

/// <summary>
/// Runs schemas/react-datepicker.config.cases.json, the file the web tests also run, so the browser and
/// the server agree on the verdict, the error paths and the warning paths.
/// </summary>
public sealed class SharedValidationCasesTests
{
    private static readonly JsonArray Cases = (JsonArray)JsonNode.Parse(
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Shared", "react-datepicker.config.cases.json")))!["cases"]!;

    private static readonly Validation.ConfigValidator Validator = DatePickerComponent.Create().Validator;

    /// <summary>A case with "today" is checked on that date, as the browser test fakes its clock.</summary>
    private static Validation.ConfigValidator ValidatorFor(JsonNode testCase)
    {
        if ((string?)testCase["today"] is not { } today)
        {
            return Validator;
        }

        var clock = new FakeTimeProvider(new DateTimeOffset(
            DateOnly.ParseExact(today, "yyyy-MM-dd", CultureInfo.InvariantCulture), new TimeOnly(12, 0), TimeSpan.Zero));
        return DatePickerComponent.Create(() => DatePickerComponent.LocalDate(clock)).Validator;
    }

    public static TheoryData<string> CaseNames => [.. Cases.Select(c => (string)c!["name"]!)];

    [Fact]
    public void The_file_has_valid_and_invalid_cases()
    {
        Assert.Contains(Cases, c => (bool)c!["valid"]!);
        Assert.Contains(Cases, c => !(bool)c!["valid"]!);
    }

    [Theory]
    [MemberData(nameof(CaseNames))]
    public void Gives_the_same_verdict_and_issue_paths_as_the_browser(string name)
    {
        var testCase = Cases.Single(c => (string)c!["name"]! == name)!;
        var expectedPaths = testCase["errorPaths"]?.AsArray().Select(p => (string)p!).ToArray() ?? [];
        var expectedWarningPaths = testCase["warningPaths"]?.AsArray().Select(p => (string)p!).ToArray() ?? [];

        var result = ValidatorFor(testCase).Validate(testCase["config"]?.DeepClone());

        Assert.Equal((bool)testCase["valid"]!, result.IsValid);
        Assert.Equal(expectedPaths, result.Errors.Select(e => e.Path));
        Assert.Equal(expectedWarningPaths, result.Warnings.Select(w => w.Path));
    }
}
