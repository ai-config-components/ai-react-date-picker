using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.DatePicker;

namespace AiReactDatePicker.Server.Tests;

/// <summary>The plain-English messages the model gets back when its config is invalid.</summary>
public sealed class ConfigValidatorTests
{
    private static readonly Validation.ConfigValidator Validator = DatePickerComponent.Create().Validator;

    [Theory]
    [InlineData("""{ "weekStart": "monday" }""", "\"weekStart\" is not a supported setting.")]
    [InlineData("""{ "minDate": "2027-02-30" }""", "\"minDate\" must be a real date written as YYYY-MM-DD.")]
    [InlineData("""{ "minDate": 20270101 }""", "\"minDate\" must be a date written as YYYY-MM-DD.")]
    [InlineData("""{ "excludeDates": ["2027-01-01", "01/02/2027"] }""", "\"excludeDates[1]\" must be a real date written as YYYY-MM-DD.")]
    [InlineData("""{ "blockedWeekdays": ["sat"] }""", "\"blockedWeekdays[0]\" must be one of: sunday, monday, tuesday, wednesday, thursday, friday, saturday.")]
    [InlineData("""{ "monthsShown": 5 }""", "\"monthsShown\" must be a whole number from 1 to 4.")]
    [InlineData("""{ "inline": "yes" }""", "\"inline\" must be true or false.")]
    [InlineData("""{ "theme": { "accentColor": "red" } }""", "\"theme.accentColor\" must look like #0969da.")]
    [InlineData("""{ "theme": "dark" }""", "\"theme\" must be an object.")]
    [InlineData("""{ "highlightDates": ["2027-01-01", "2027-01-01"] }""", "\"highlightDates\" must not list the same value twice.")]
    [InlineData("""{ "minDate": "2027-02-01", "maxDate": "2027-01-01" }""", "\"maxDate\" (2027-01-01) must not be before \"minDate\" (2027-02-01).")]
    [InlineData("""{ "excludeDateIntervals": [{ "start": "2027-07-18", "end": "2027-07-03" }] }""", "\"excludeDateIntervals[0].end\" (2027-07-03) must not be before \"start\" (2027-07-18).")]
    [InlineData("""{ "includeDateIntervals": [{ "start": "2027-04-01" }] }""", "\"includeDateIntervals[0]\" is missing the required setting \"end\".")]
    [InlineData("""{ "excludeDateIntervals": [{ "start": "2027-07-03", "end": "18/07/2027" }] }""", "\"excludeDateIntervals[0].end\" must be a real date written as YYYY-MM-DD.")]
    [InlineData("""{ "holidays": [{ "date": "2027-12-25", "name": "" }] }""", "\"holidays[0].name\" must not be empty.")]
    [InlineData("""{ "todayButton": "This button picks the date of today for you, quickly" }""", "\"todayButton\" must be at most 50 characters long.")]
    [InlineData("""{ "popperPlacement": "under" }""", "\"popperPlacement\" must be one of: top, top-start, top-end, bottom, bottom-start, bottom-end, left, left-start, left-end, right, right-start, right-end.")]
    [InlineData("""{ "minDate": "2027-01-01", "minDaysFromToday": 0 }""", "\"minDaysFromToday\" cannot be used together with \"minDate\"; use one or the other.")]
    [InlineData("""{ "minDaysFromToday": 10, "maxDaysFromToday": 5 }""", "\"maxDaysFromToday\" (5) must not be smaller than \"minDaysFromToday\" (10).")]
    [InlineData("""{ "maxDaysFromToday": 3651 }""", "\"maxDaysFromToday\" must be a whole number from -3650 to 3650.")]
    [InlineData("""{ "yearlyHolidays": [{ "month": 2, "day": 30, "name": "Never" }] }""", "\"yearlyHolidays[0].day\" (30) is not a day in month 2.")]
    [InlineData("""{ "yearlyExcludedDates": [{ "month": 13, "day": 1 }] }""", "\"yearlyExcludedDates[0].month\" must be a whole number from 1 to 12.")]
    [InlineData("""{ "blockedWeekdays": ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] }""", "\"blockedWeekdays\" must leave at least one weekday pickable, so it can list at most six days.")]
    public void Describes_each_problem_in_plain_English(string config, string expected)
    {
        var result = Validator.Validate(JsonNode.Parse(config));

        Assert.Equal([expected], result.Errors.Select(e => e.ToString()));
    }

    [Fact]
    public void Warns_about_settings_that_have_no_effect_but_accepts_the_config()
    {
        var result = Validator.Validate(JsonNode.Parse("""
            {
              "inline": true, "showIcon": true, "allowSameDay": true,
              "minDate": "2027-01-01", "maxDate": "2027-01-31",
              "openToDate": "2027-03-01",
              "includeDates": ["2027-02-02"],
              "excludeDateIntervals": [{ "start": "2027-02-01", "end": "2027-02-14" }],
              "holidays": [{ "date": "2026-12-25", "name": "Christmas Day" }]
            }
            """));

        // The same plain sentences as the browser's (datepicker-schema.test.ts): config mode shows them to the admin.
        Assert.True(result.IsValid);
        Assert.Equal(
            [
                "1 March 2027 is outside the dates people can pick, so opening the calendar there has no effect.",
                "2 February 2027 is outside the dates people can pick, so allowing it has no effect.",
                "1 February 2027 to 14 February 2027 is outside the dates people can pick, so blocking it has no effect.",
                "Christmas Day (25 December 2026) is outside the dates people can pick, so marking it as a holiday has no effect.",
                "Letting a range start and end on the same day only works when people pick a range of dates, so it has no effect.",
                "The calendar icon has no effect while the calendar is always shown on the page, because there is no pop-up.",
            ],
            result.Warnings.Select(w => w.Message));
    }

    [Fact]
    public void Warns_about_bounds_from_today_with_the_same_messages_as_the_browser()
    {
        var validator = DatePickerComponent.Create(() => new DateOnly(2026, 12, 11)).Validator;

        var result = validator.Validate(JsonNode.Parse("""
            { "minDate": "2027-02-01", "maxDaysFromToday": 30, "excludeDates": ["2027-03-01"] }
            """));

        Assert.True(result.IsValid);
        Assert.Equal(
            [
                "Today the latest date people can pick (10 January 2027) is before the earliest (1 February 2027), so no date can be picked.",
                "1 March 2027 is outside the dates people can pick, so blocking it has no effect.",
            ],
            result.Warnings.Select(w => w.Message));
    }

    [Fact]
    public void Treats_null_as_not_an_object()
    {
        var result = Validator.Validate(null);

        Assert.Equal(["must be an object."], result.Errors.Select(e => e.ToString()));
    }
}
