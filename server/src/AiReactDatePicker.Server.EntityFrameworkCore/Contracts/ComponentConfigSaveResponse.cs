namespace AiReactDatePicker.Server.EntityFrameworkCore.Contracts;

/// <summary>Answer of a successful <c>PUT</c>: the revision to send with the next save.</summary>
public sealed record ComponentConfigSaveResponse(int Revision);
