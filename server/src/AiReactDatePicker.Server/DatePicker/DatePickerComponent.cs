using System.Text.Json;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.Validation;

namespace AiReactDatePicker.Server.DatePicker;

/// <summary>The react-datepicker component: schema, rules and model guidance.</summary>
internal static class DatePickerComponent
{
    public const string ComponentType = "datepicker";

    /// <summary>Today in the time provider's local time zone, the date the model's instructions name too.</summary>
    public static DateOnly LocalDate(TimeProvider timeProvider) => DateOnly.FromDateTime(timeProvider.GetLocalNow().DateTime);

    /// <summary>
    /// Builds the component. <paramref name="today"/> gives the server's date for warnings about bounds
    /// in days from today; the system clock's local date when not given.
    /// </summary>
    public static ComponentDefinition Create(Func<DateOnly>? today = null)
    {
        var schemaJson = EmbeddedSchemas.Read("react-datepicker.config.schema.json");
        return new ComponentDefinition
        {
            ComponentType = ComponentType,
            DisplayName = "date picker (react-datepicker)",
            Schema = ConfigVersion.SchemaWithoutVersion(JsonDocument.Parse(schemaJson).RootElement),
            Validator = new ConfigValidator(schemaJson, DatePickerRules.All, DatePickerRules.Warnings(today ?? (() => LocalDate(TimeProvider.System)))),
            Instructions = """
                - When the admin speaks relative to today ("from today", "no past dates", "the next 30 days"), use "minDaysFromToday" and "maxDaysFromToday", not "minDate" and "maxDate": they move with the calendar, while fixed dates go out of date. Use "minDate" and "maxDate" for fixed dates such as a term or a season. If you write fixed dates for a relative request, say so in the summary and say when they run out.
                - A request that sets a new range, such as "only the next 30 days", replaces the old range. A request that only rules dates out, such as "no dates before today", must never make a date pickable that was not pickable before: if the current settings already meet it, for example "minDate" is already after today, change nothing and say why in the summary.
                - Never set "minDate" together with "minDaysFromToday", or "maxDate" together with "maxDaysFromToday". "maxDaysFromToday" must not be smaller than "minDaysFromToday".
                - Dates that repeat every year, such as Christmas Day, go in "yearlyHolidays" or "yearlyExcludedDates" as { "month", "day" }, not as dates for one year. A weekday to highlight in every week, such as "every Friday", goes in "highlightWeekdays".
                - "maxDate" must not be before "minDate", and each period's "end" must not be before its "start".
                - A period of days, such as a school holiday, goes in "excludeDateIntervals" as { "start", "end" }, not as a long list of dates.
                - Keep every listed date ("includeDates", "excludeDates", "highlightDates"), every period, every holiday and "openToDate" inside "minDate" to "maxDate"; outside it they do nothing. When a change narrows the range, remove the ones that fall outside it and say so in the summary. A range in days from today moves forward each day, so keep the dates it will reach later.
                - The app may block more dates in its own code, such as fully booked days, and you cannot see those rules. So never say that a date can be picked or is not blocked as a fact; say what the settings do, for example "The settings don't block 13 January 2027, but your app may still block it."
                - "allowSameDay", "swapRange", "selectsDisabledDaysInRange" and "rangeSeparator" need "selectsRange": true.
                - "startOpen", "withPortal", "showIcon" and "popperPlacement" do nothing when "inline" is true.
                - At least one weekday must stay pickable, so "blockedWeekdays" lists at most six days.
                - Weekdays are lower-case English names such as "saturday".
                - Colours are hex values such as #0969da; turn colour names into hex.
                - Labels and button texts may be written in the picker's language.
                - A picker picks one date or one range of dates. It cannot pick times, several separate dates, or whole months, quarters, years or weeks.
                - A picker can block dates, periods and weekdays, limit the range, mark holidays, highlight dates and change its look and labels, but it cannot run code, fetch data, show prices or send anything.
                """,
        };
    }
}
