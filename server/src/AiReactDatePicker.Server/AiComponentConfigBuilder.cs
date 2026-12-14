// In this namespace, like IHttpClientBuilder, so the component calls (AddDatePicker) need no using line.
namespace Microsoft.Extensions.DependencyInjection;

/// <summary>
/// Returned by <c>AddAiComponentConfig</c>. Add each component the handler may configure to it, for example
/// <c>.AddDatePicker()</c>. All of them are served by the one endpoint that <c>MapAiComponentConfig</c> maps.
/// </summary>
public interface IAiComponentConfigBuilder
{
    /// <summary>The services the handler is registered in.</summary>
    IServiceCollection Services { get; }
}

internal sealed class AiComponentConfigBuilder(IServiceCollection services) : IAiComponentConfigBuilder
{
    public IServiceCollection Services { get; } = services;
}
