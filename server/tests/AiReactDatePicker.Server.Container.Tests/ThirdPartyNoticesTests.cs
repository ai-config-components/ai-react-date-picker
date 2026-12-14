using System.Text.Json;
using System.Text.RegularExpressions;

namespace AiReactDatePicker.Server.Container.Tests;

/// <summary>
/// The image ships every NuGet package the container host depends on, and MIT and Apache-2.0 require their
/// notices to go with them. This keeps THIRD_PARTY_NOTICES.md in step with the packages that dotnet publish copies.
/// </summary>
public sealed partial class ThirdPartyNoticesTests
{
    [Fact]
    public void The_notices_list_exactly_the_packages_the_image_ships()
    {
        var shipped = ShippedPackages();
        var listed = ListedPackages();

        Assert.Empty(shipped.Except(listed, StringComparer.OrdinalIgnoreCase).Order());
        Assert.Empty(listed.Except(shipped, StringComparer.OrdinalIgnoreCase).Order());
    }

    /// <summary>Every package in the container host's dependency graph, as dotnet publish resolves it.</summary>
    private static HashSet<string> ShippedPackages()
    {
        using var deps = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "AiReactDatePicker.Server.Container.deps.json")));
        return deps.RootElement.GetProperty("libraries").EnumerateObject()
            .Where(library => library.Value.GetProperty("type").GetString() == "package")
            .Select(library => library.Name.Split('/')[0])
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>The first column of every package table row in the notices file.</summary>
    private static HashSet<string> ListedPackages() =>
        File.ReadAllLines(Path.Combine(AppContext.BaseDirectory, "THIRD_PARTY_NOTICES.md"))
            .Select(line => TableRow().Match(line))
            .Where(match => match.Success && match.Groups[1].Value != "Package")
            .Select(match => match.Groups[1].Value)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

    [GeneratedRegex(@"^\| ([A-Za-z0-9.]+) \|")]
    private static partial Regex TableRow();
}
