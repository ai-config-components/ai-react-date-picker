using System.Globalization;
using System.Text.Json.Nodes;
using AiReactDatePicker.Server.Validation;

namespace AiReactDatePicker.Server.DatePicker;

/// <summary>
/// The react-datepicker rules the JSON Schema cannot express. Mirrors
/// <c>packages/ai-react-date-picker/src/adapters/react-datepicker/config/datepicker-rules.ts</c>, with the same
/// paths; the shared cases in <c>schemas/react-datepicker.config.cases.json</c> keep the two in step.
/// ISO dates compare correctly as text, so no date parsing is needed. Rules run only on configs that
/// match the schema, so every value has the type the schema says.
/// </summary>
public static class DatePickerRules
{
    private static readonly string[] IntervalSettings = ["excludeDateIntervals", "includeDateIntervals"];

    /// <summary>Settings that only do something on a range picker (<c>selectsRange: true</c>).</summary>
    private static readonly string[] RangeOnlySettings = ["allowSameDay", "swapRange", "selectsDisabledDaysInRange", "rangeSeparator"];

    /// <summary>Popup settings that do nothing when the calendar is always open (<c>inline: true</c>).</summary>
    private static readonly string[] PopupOnlySettings = ["startOpen", "withPortal", "showIcon", "popperPlacement"];

    private static readonly string[] YearlySettings = ["yearlyHolidays", "yearlyExcludedDates"];

    private static readonly (string Relative, string Fixed)[] RelativeAndFixedBounds =
        [("minDaysFromToday", "minDate"), ("maxDaysFromToday", "maxDate")];

    /// <summary>The days in each month, with 29 for February: 29 February applies in leap years only.</summary>
    private static readonly int[] DaysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    /// <summary>What listing a date or period in each setting does, for the warnings the admin reads.</summary>
    private static readonly Dictionary<string, string> ListedEffect = new(StringComparer.Ordinal)
    {
        ["includeDates"] = "allowing it",
        ["excludeDates"] = "blocking it",
        ["highlightDates"] = "highlighting it",
        ["excludeDateIntervals"] = "blocking it",
        ["includeDateIntervals"] = "allowing it",
    };

    /// <summary>Plain names for the settings <see cref="SettingsThatDoNothing"/> warns about, so the admin never reads a setting name.</summary>
    private static readonly Dictionary<string, string> PlainNames = new(StringComparer.Ordinal)
    {
        ["allowSameDay"] = "Letting a range start and end on the same day",
        ["swapRange"] = "Swapping a range picked backwards",
        ["selectsDisabledDaysInRange"] = "Letting a range include blocked days",
        ["rangeSeparator"] = "The text between the two dates",
        ["startOpen"] = "Opening the calendar when the page loads",
        ["withPortal"] = "Showing the calendar over the page",
        ["showIcon"] = "The calendar icon",
        ["popperPlacement"] = "Where the calendar pops up",
    };

    /// <summary>All error rules, in order. None depends on the date they are checked on.</summary>
    public static IReadOnlyList<ConfigRule> All { get; } =
        [MinDateNotAfterMaxDate, IntervalEndNotBeforeStart, RelativeBoundsConsistent, YearlyDatesExist];

    /// <summary>
    /// All warning rules, in order: the config is allowed, but part of it has no effect. Bounds in days
    /// from today are worked out from <paramref name="today"/>, called on each check: the server's own
    /// date. The browser uses the end user's, so near midnight the two can differ by a day; warnings are advice only, so that is accepted.
    /// </summary>
    public static IReadOnlyList<ConfigRule> Warnings(Func<DateOnly> today)
    {
        ArgumentNullException.ThrowIfNull(today);
        return
        [
            config => BoundsLeavePickableDates(config, today()),
            config => ListedDatesInsideRange(config, today()),
            SettingsThatDoNothing,
        ];
    }

    /// <summary>
    /// A bound is set as a date or in days from today, never both; and <c>maxDaysFromToday</c> is not
    /// smaller than <c>minDaysFromToday</c>.
    /// </summary>
    public static IEnumerable<ValidationIssue> RelativeBoundsConsistent(JsonObject config)
    {
        foreach (var (relative, fixedBound) in RelativeAndFixedBounds)
        {
            if (config[relative] is not null && config[fixedBound] is not null)
            {
                yield return new ValidationIssue(relative, $"cannot be used together with \"{fixedBound}\"; use one or the other.");
            }
        }

        if ((int?)config["minDaysFromToday"] is { } min && (int?)config["maxDaysFromToday"] is { } max && max < min)
        {
            yield return new ValidationIssue("maxDaysFromToday", $"({max}) must not be smaller than \"minDaysFromToday\" ({min}).");
        }
    }

    /// <summary>A yearly date's day must exist in its month; 29 February is allowed (leap years only).</summary>
    public static IEnumerable<ValidationIssue> YearlyDatesExist(JsonObject config)
    {
        foreach (var key in YearlySettings)
        {
            foreach (var (item, index) in Items(config, key))
            {
                var month = (int)item["month"]!;
                var day = (int)item["day"]!;
                if (day > DaysInMonth[month - 1])
                {
                    yield return new ValidationIssue($"{key}[{index}].day", $"({day}) is not a day in month {month}.");
                }
            }
        }
    }

    /// <summary>
    /// Warns when a fixed bound against a relative one leaves no date to pick on <paramref name="today"/>.
    /// Only a warning, because the relative bound moves.
    /// </summary>
    public static IEnumerable<ValidationIssue> BoundsLeavePickableDates(JsonObject config, DateOnly today)
    {
        var mixed = (config["minDate"] is not null && config["maxDaysFromToday"] is not null)
            || (config["minDaysFromToday"] is not null && config["maxDate"] is not null);
        if (!mixed)
        {
            yield break;
        }

        var (min, max) = ResolveBounds(config, today);
        if (min is not null && max is not null && IsBefore(max, min))
        {
            var path = config["maxDate"] is null ? "maxDaysFromToday" : "maxDate";
            yield return new ValidationIssue(
                path,
                $"Today the latest date people can pick ({ReadableDate(max)}) is before the earliest ({ReadableDate(min)}), so no date can be picked.");
        }
    }

    /// <summary><c>maxDate</c> must not be before <c>minDate</c>.</summary>
    public static IEnumerable<ValidationIssue> MinDateNotAfterMaxDate(JsonObject config)
    {
        var minDate = (string?)config["minDate"];
        var maxDate = (string?)config["maxDate"];
        if (minDate is not null && maxDate is not null && IsBefore(maxDate, minDate))
        {
            yield return new ValidationIssue("maxDate", $"({maxDate}) must not be before \"minDate\" ({minDate}).");
        }
    }

    /// <summary>An interval's <c>end</c> must not be before its <c>start</c>.</summary>
    public static IEnumerable<ValidationIssue> IntervalEndNotBeforeStart(JsonObject config)
    {
        foreach (var key in IntervalSettings)
        {
            foreach (var (interval, index) in Items(config, key))
            {
                var start = (string)interval["start"]!;
                var end = (string)interval["end"]!;
                if (IsBefore(end, start))
                {
                    yield return new ValidationIssue($"{key}[{index}].end", $"({end}) must not be before \"start\" ({start}).");
                }
            }
        }
    }

    /// <summary>
    /// Warns about dates and periods wholly outside the pickable range: they do nothing. A bound in days
    /// from today is worked out from <paramref name="today"/>.
    /// </summary>
    public static IEnumerable<ValidationIssue> ListedDatesInsideRange(JsonObject config, DateOnly today)
    {
        var (minDate, maxDate) = ResolveBounds(config, today);
        if (minDate is null && maxDate is null)
        {
            yield break;
        }

        bool Outside(string first, string last) =>
            (minDate is not null && IsBefore(last, minDate)) || (maxDate is not null && IsBefore(maxDate, first));

        static ValidationIssue Warning(string path, string what, string effect) =>
            new(path, $"{what} is outside the dates people can pick, so {effect} has no effect.");

        if ((string?)config["openToDate"] is { } openToDate && Outside(openToDate, openToDate))
        {
            yield return Warning("openToDate", ReadableDate(openToDate), "opening the calendar there");
        }

        foreach (var key in (string[])["includeDates", "excludeDates", "highlightDates"])
        {
            foreach (var (item, index) in Items(config, key))
            {
                var date = (string)item!;
                if (Outside(date, date))
                {
                    yield return Warning($"{key}[{index}]", ReadableDate(date), ListedEffect[key]);
                }
            }
        }

        foreach (var key in IntervalSettings)
        {
            foreach (var (interval, index) in Items(config, key))
            {
                var start = (string)interval["start"]!;
                var end = (string)interval["end"]!;
                if (Outside(start, end))
                {
                    yield return Warning($"{key}[{index}]", $"{ReadableDate(start)} to {ReadableDate(end)}", ListedEffect[key]);
                }
            }
        }

        foreach (var (holiday, index) in Items(config, "holidays"))
        {
            var date = (string)holiday["date"]!;
            if (Outside(date, date))
            {
                yield return Warning($"holidays[{index}]", $"{(string)holiday["name"]!} ({ReadableDate(date)})", "marking it as a holiday");
            }
        }
    }

    /// <summary>Warns about range settings without <c>selectsRange</c>, and popup settings with <c>inline</c>.</summary>
    public static IEnumerable<ValidationIssue> SettingsThatDoNothing(JsonObject config)
    {
        if (!IsTrue(config["selectsRange"]))
        {
            foreach (var key in RangeOnlySettings.Where(key => IsSet(config[key])))
            {
                yield return new ValidationIssue(key, $"{PlainNames[key]} only works when people pick a range of dates, so it has no effect.");
            }
        }

        if (IsTrue(config["inline"]))
        {
            foreach (var key in PopupOnlySettings.Where(key => IsSet(config[key])))
            {
                yield return new ValidationIssue(
                    key,
                    $"{PlainNames[key]} has no effect while the calendar is always shown on the page, because there is no pop-up.");
            }
        }
    }

    /// <summary>"2027-02-15" becomes "15 February 2027", as the browser writes it. Called only on validated dates.</summary>
    public static string ReadableDate(string isoDate) =>
        DateOnly.ParseExact(isoDate, "yyyy-MM-dd", CultureInfo.InvariantCulture).ToString("d MMMM yyyy", CultureInfo.InvariantCulture);

    /// <summary>The fixed bound, or the relative one worked out from <paramref name="today"/>, as ISO dates.</summary>
    private static (string? Min, string? Max) ResolveBounds(JsonObject config, DateOnly today)
    {
        string? Bound(string fixedKey, string relativeKey) =>
            (string?)config[fixedKey]
            ?? ((int?)config[relativeKey] is { } days
                ? today.AddDays(days).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)
                : null);

        return (Bound("minDate", "minDaysFromToday"), Bound("maxDate", "maxDaysFromToday"));
    }

    private static bool IsBefore(string date, string other) => string.CompareOrdinal(date, other) < 0;

    private static bool IsTrue(JsonNode? value) => value is JsonValue v && v.TryGetValue(out bool b) && b;

    /// <summary>Present and not <c>false</c>, the same test as the browser's.</summary>
    private static bool IsSet(JsonNode? value) => value is not null && !(value is JsonValue v && v.TryGetValue(out bool b) && !b);

    private static IEnumerable<(JsonNode Item, int Index)> Items(JsonObject config, string key) =>
        config[key] is JsonArray items ? items.Select((item, index) => (item!, index)) : [];
}
