namespace AiReactDatePicker.Server.EntityFrameworkCore;

/// <summary>A row of <c>ComponentConfigs</c>: the saved config of one component.</summary>
public sealed class ComponentConfigEntity
{
    /// <summary>The longest component id, in characters.</summary>
    public const int MaxComponentIdLength = 200;

    /// <summary>The longest component type, in characters.</summary>
    public const int MaxComponentTypeLength = 100;

    /// <summary>A registered component type, e.g. <c>datepicker</c>. Part of the key.</summary>
    public required string ComponentType { get; set; }

    /// <summary>The component's <c>id</c>, e.g. <c>booking-date</c>. Part of the key.</summary>
    public required string ComponentId { get; set; }

    /// <summary>The config as JSON text, validated before it was written.</summary>
    public required string Config { get; set; }

    /// <summary>When the config was last saved, in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; set; }

    /// <summary>Goes up by one on each save; a save from an older revision is refused (409).</summary>
    public int Revision { get; set; }

    /// <summary>The component's history, oldest first by <see cref="ComponentConfigVersionEntity.SavedAt"/>.</summary>
    public List<ComponentConfigVersionEntity> Versions { get; } = [];
}
