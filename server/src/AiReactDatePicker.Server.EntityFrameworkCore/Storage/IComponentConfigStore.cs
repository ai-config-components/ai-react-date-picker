namespace AiReactDatePicker.Server.EntityFrameworkCore.Storage;

/// <summary>
/// Loads and saves a component's config and its history. The storage endpoints use it, and so can your own server
/// code, for example to load the config for a render-mode page without the admin-only endpoints.
/// </summary>
public interface IComponentConfigStore
{
    /// <summary>
    /// The component's saved config, history (oldest first) and revision; <see cref="StoredComponentConfig.Empty"/> when
    /// nothing is saved. Stored configs are returned as they are; render and config mode validate them.
    /// </summary>
    /// <exception cref="ArgumentException">The component type or component id is empty or too long.</exception>
    Task<StoredComponentConfig> LoadAsync(string componentType, string componentId, CancellationToken cancellationToken);

    /// <summary>
    /// Validates the config and each new version, then writes the config and appends the versions in one
    /// transaction, if the stored revision is still <see cref="ComponentConfigSaveCommand.ExpectedRevision"/>.
    /// </summary>
    /// <exception cref="ArgumentException">The component type or component id is empty or too long, or the revision is negative.</exception>
    Task<ComponentConfigSaveResult> SaveAsync(ComponentConfigSaveCommand command, CancellationToken cancellationToken);
}
