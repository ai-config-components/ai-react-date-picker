namespace AiReactDatePicker.Server.Chat;

/// <summary>Turns an admin's request into a validated config through the LLM.</summary>
public interface IConfigChatService
{
    /// <summary>
    /// Asks the model for a new config, validates it, and gives the model one chance per
    /// <see cref="AiComponentConfigOptions.MaxFixAttempts"/> to fix invalid output. Never returns an
    /// unvalidated config. Cancellation by the caller is passed through as an exception.
    /// </summary>
    Task<ConfigChangeResult> ChangeConfigAsync(ConfigChangeCommand command, CancellationToken cancellationToken);
}
