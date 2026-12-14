namespace AiReactDatePicker.Server.Components;

/// <summary>The components added to the handler (for example with <c>AddDatePicker</c>). Created once, before startup.</summary>
internal sealed class ComponentRegistry : IComponentRegistry
{
    private readonly Dictionary<string, ComponentDefinition> byType = new(StringComparer.Ordinal);

    public ComponentRegistry(IEnumerable<ComponentDefinition> components)
    {
        foreach (var component in components)
        {
            if (!byType.TryAdd(component.ComponentType, component))
            {
                throw new InvalidOperationException(
                    $"AiComponentConfig: the component '{component.ComponentType}' was added twice. Add each component once.");
            }
        }

        if (byType.Count == 0)
        {
            throw new InvalidOperationException(
                "AiComponentConfig: no components were added. Add the ones the handler may configure, for example builder.Services.AddAiComponentConfig(...).AddDatePicker().");
        }
    }

    public ComponentDefinition? Find(string componentType) => byType.GetValueOrDefault(componentType);
}
