using AiReactDatePicker.Server;
using AiReactDatePicker.Server.Chat;
using AiReactDatePicker.Server.Components;

// In this namespace so AddAiComponentConfig is found next to the other AddXxx calls.
namespace Microsoft.Extensions.DependencyInjection;

/// <summary>Registers the AI component config handler.</summary>
public static class AiComponentConfigServiceCollectionExtensions
{
    /// <summary>
    /// Adds the handler's services and options. <paramref name="configure"/> must set
    /// <see cref="AiComponentConfigOptions.Authorize"/>, or the app fails at startup. The app must also
    /// register an <c>IChatClient</c> (for example with <c>AddChatClient</c>); the handler never reads an API key.
    /// Add the components it may configure on the returned builder, for example <c>.AddDatePicker()</c>.
    /// </summary>
    public static IAiComponentConfigBuilder AddAiComponentConfig(this IServiceCollection services, Action<AiComponentConfigOptions> configure)
    {
        ArgumentNullException.ThrowIfNull(configure);

        services.AddOptions<AiComponentConfigOptions>()
            .BindConfiguration(AiComponentConfigOptions.Section)
            .Configure(configure)
            .ValidateDataAnnotations()
            .Validate(
                options => options.Authorize is not null,
                "AiComponentConfig: set options.Authorize in AddAiComponentConfig, for example http => http.User.IsInRole(\"Admin\"). Without it anyone could change your components and spend your LLM key.")
            .ValidateOnStart();

        // Each component adds its own ComponentDefinition (for example AddDatePicker). The registry collects them
        // when MapAiComponentConfig first resolves it, which fails with a clear message if there are none.
        services.AddSingleton<IComponentRegistry>(provider => new ComponentRegistry(provider.GetServices<ComponentDefinition>()));
        services.AddScoped<IConfigChatService, ConfigChatService>();
        return new AiComponentConfigBuilder(services);
    }
}
