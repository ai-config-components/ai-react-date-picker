namespace AiReactDatePicker.Server.Components;

/// <summary>The components the handler can configure, by <c>componentType</c>.</summary>
public interface IComponentRegistry
{
    /// <summary>The component for a <c>componentType</c>, or <see langword="null"/> when it is unknown. Case-sensitive.</summary>
    ComponentDefinition? Find(string componentType);
}
