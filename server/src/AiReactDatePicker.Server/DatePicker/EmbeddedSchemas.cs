namespace AiReactDatePicker.Server.DatePicker;

/// <summary>Reads the date picker schema, embedded from the repository's <c>schemas/</c> folder.</summary>
internal static class EmbeddedSchemas
{
    public static string Read(string fileName)
    {
        var name = $"AiReactDatePicker.Server.DatePicker.Schemas.{fileName}";
        using var stream = typeof(EmbeddedSchemas).Assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"Embedded schema '{name}' is missing from the assembly.");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
