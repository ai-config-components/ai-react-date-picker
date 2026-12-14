namespace AiReactDatePicker.Server.Contracts;

/// <summary>The component cannot do what was asked. Serialized as <c>{ "notSupported": true, "message": "..." }</c>.</summary>
/// <param name="Message">What is not possible, in plain English.</param>
public sealed record ConfigChatNotSupportedResponse(string Message)
{
    /// <summary>Always true; tells the browser which response this is.</summary>
    public bool NotSupported => true;
}
