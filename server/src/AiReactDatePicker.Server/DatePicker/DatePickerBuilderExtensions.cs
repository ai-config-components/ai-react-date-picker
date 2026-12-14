using AiReactDatePicker.Server;
using AiReactDatePicker.Server.DatePicker;
using Microsoft.Extensions.Options;

// In this namespace so AddDatePicker is found on the builder without a using line.
namespace Microsoft.Extensions.DependencyInjection;

/// <summary>Adds the react-datepicker component to the AI component config handler.</summary>
public static class AiReactDatePickerBuilderExtensions
{
    /// <summary>
    /// Lets the handler configure the date picker (<c>componentType</c> <c>datepicker</c>): its schema, rules and
    /// model guidance. Call it on the builder that <c>AddAiComponentConfig</c> returns.
    /// </summary>
    public static IAiComponentConfigBuilder AddDatePicker(this IAiComponentConfigBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);

        // The options are read on each check, not here: MapAiComponentConfig resolves the registry
        // before startup, when reading the options would run their validation too early.
        builder.Services.AddSingleton(provider => DatePickerComponent.Create(() => DatePickerComponent.LocalDate(
            provider.GetRequiredService<IOptions<AiComponentConfigOptions>>().Value.TimeProvider)));
        return builder;
    }
}
