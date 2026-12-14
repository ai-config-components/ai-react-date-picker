using System.Text.Json.Nodes;

namespace AiReactDatePicker.Server.Validation;

/// <summary>
/// A rule the JSON Schema cannot express, such as one setting depending on another. Runs only on
/// configs that already match the schema and returns its issues (none when the rule holds); the
/// validator treats them as errors or warnings depending on which list the rule is in.
/// </summary>
public delegate IEnumerable<ValidationIssue> ConfigRule(JsonObject config);
