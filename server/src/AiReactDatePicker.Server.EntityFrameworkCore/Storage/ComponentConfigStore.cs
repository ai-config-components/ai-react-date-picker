using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using AiReactDatePicker.Server.Components;
using AiReactDatePicker.Server.Validation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace AiReactDatePicker.Server.EntityFrameworkCore.Storage;

/// <summary>The EF Core implementation of <see cref="IComponentConfigStore"/>.</summary>
internal sealed partial class ComponentConfigStore(
    AiComponentConfigDbContext db,
    IComponentRegistry components,
    IOptions<AiComponentConfigOptions> options,
    ILogger<ComponentConfigStore> logger) : IComponentConfigStore
{
    public async Task<StoredComponentConfig> LoadAsync(string componentType, string componentId, CancellationToken cancellationToken)
    {
        CheckKey(componentType, componentId);

        // One query, so the config and its history are read together.
        var row = await db.ComponentConfigs
            .AsNoTracking()
            .Include(c => c.Versions.OrderBy(v => v.SavedAt).ThenBy(v => v.Id))
            .SingleOrDefaultAsync(c => c.ComponentType == componentType && c.ComponentId == componentId, cancellationToken);

        return row is null
            ? StoredComponentConfig.Empty
            : new StoredComponentConfig(
                ParseObject(row.Config),
                [.. row.Versions.Select(v => new ComponentConfigVersion(v.SavedAt, v.Summary, ParseObject(v.Config)))],
                row.Revision);
    }

    public async Task<ComponentConfigSaveResult> SaveAsync(ComponentConfigSaveCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);
        CheckKey(command.ComponentType, command.ComponentId);
        ArgumentOutOfRangeException.ThrowIfNegative(command.ExpectedRevision);

        // 1. Validate everything before touching the database.
        if (components.Find(command.ComponentType) is not { } component)
        {
            return new ComponentConfigSaveResult.UnknownComponentType();
        }

        var errors = Validate(component, command);
        if (errors.Count > 0)
        {
            return new ComponentConfigSaveResult.Invalid(errors);
        }

        // 2. Check the revision and stage the writes.
        var row = await db.ComponentConfigs.SingleOrDefaultAsync(
            c => c.ComponentType == command.ComponentType && c.ComponentId == command.ComponentId, cancellationToken);
        var storedRevision = row?.Revision ?? 0;
        if (storedRevision != command.ExpectedRevision)
        {
            LogConflict(command.ComponentType, command.ComponentId, command.ExpectedRevision, storedRevision);
            return new ComponentConfigSaveResult.Conflict(storedRevision);
        }

        var newRevision = command.ExpectedRevision + 1;
        var now = options.Value.TimeProvider.GetUtcNow();
        if (row is null)
        {
            row = new ComponentConfigEntity { ComponentType = command.ComponentType, ComponentId = command.ComponentId, Config = string.Empty };
            db.ComponentConfigs.Add(row);
        }

        row.Config = command.Config.ToJsonString();
        row.UpdatedAt = now;
        row.Revision = newRevision; // EF checks the original revision in the UPDATE's WHERE clause.
        db.ComponentConfigVersions.AddRange(command.NewVersions.Select(v => new ComponentConfigVersionEntity
        {
            ComponentType = command.ComponentType,
            ComponentId = command.ComponentId,
            SavedAt = v.SavedAt,
            Summary = v.Summary,
            Config = v.Config.ToJsonString(),
        }));

        // 3. One SaveChanges is one transaction: the config and its new versions are written together or not at all.
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return new ComponentConfigSaveResult.Saved(newRevision);
        }
        catch (DbUpdateException exception)
        {
            // If another save got in between (the UPDATE matched no row, or the first INSERT hit an existing key),
            // the stored revision has moved on. Otherwise the write itself failed.
            db.ChangeTracker.Clear();
            var current = await db.ComponentConfigs.AsNoTracking()
                .Where(c => c.ComponentType == command.ComponentType && c.ComponentId == command.ComponentId)
                .Select(c => c.Revision)
                .SingleOrDefaultAsync(cancellationToken);
            if (current != command.ExpectedRevision)
            {
                LogConflict(command.ComponentType, command.ComponentId, command.ExpectedRevision, current);
                return new ComponentConfigSaveResult.Conflict(current);
            }

            LogSaveFailed(exception, command.ComponentType, command.ComponentId);
            throw;
        }
    }

    /// <summary>The config's and each version's problems, with paths from the save's shape.</summary>
    private static List<ValidationIssue> Validate(ComponentDefinition component, ComponentConfigSaveCommand command)
    {
        var errors = component.Validator.Validate(command.Config).Errors.Select(issue => Prefixed("config", issue)).ToList();
        for (var i = 0; i < command.NewVersions.Count; i++)
        {
            var version = command.NewVersions[i];
            var prefix = $"newVersions[{i}]";
            if (version.SavedAt.Length > ComponentConfigVersionEntity.MaxSavedAtLength || !IsoUtcTimestamp().IsMatch(version.SavedAt))
            {
                errors.Add(new ValidationIssue($"{prefix}.savedAt", "must be a UTC time as the browser's toISOString() writes it, for example 2026-12-11T14:03:00.000Z."));
            }

            errors.AddRange(component.Validator.Validate(version.Config).Errors.Select(issue => Prefixed($"{prefix}.config", issue)));
        }

        return errors;
    }

    private static ValidationIssue Prefixed(string prefix, ValidationIssue issue) =>
        issue with { Path = issue.Path.Length == 0 ? prefix : issue.Path.StartsWith('[') ? prefix + issue.Path : $"{prefix}.{issue.Path}" };

    private static void CheckKey(string componentType, string componentId)
    {
        ArgumentException.ThrowIfNullOrEmpty(componentType);
        ArgumentException.ThrowIfNullOrEmpty(componentId);
        if (componentType.Length > ComponentConfigEntity.MaxComponentTypeLength)
        {
            throw new ArgumentException($"A component type has at most {ComponentConfigEntity.MaxComponentTypeLength} characters.", nameof(componentType));
        }

        if (componentId.Length > ComponentConfigEntity.MaxComponentIdLength)
        {
            throw new ArgumentException($"A component id has at most {ComponentConfigEntity.MaxComponentIdLength} characters.", nameof(componentId));
        }
    }

    /// <summary>Stored JSON was written by <see cref="SaveAsync"/>, so it is an object.</summary>
    private static JsonObject ParseObject(string json) => JsonNode.Parse(json)!.AsObject();

    /// <summary><c>Date.toISOString()</c>: fixed width, so text order is time order.</summary>
    [GeneratedRegex(@"^(\d{4}|[+-]\d{6})-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$", RegexOptions.CultureInvariant)]
    private static partial Regex IsoUtcTimestamp();

    [LoggerMessage(Level = LogLevel.Information, Message = "Save of {ComponentType} component {ComponentId} refused: it was loaded at revision {ExpectedRevision}, but revision {StoredRevision} is stored.")]
    private partial void LogConflict(string componentType, string componentId, int expectedRevision, int storedRevision);

    [LoggerMessage(Level = LogLevel.Error, Message = "Save of {ComponentType} component {ComponentId} failed; nothing was written.")]
    private partial void LogSaveFailed(Exception exception, string componentType, string componentId);
}
