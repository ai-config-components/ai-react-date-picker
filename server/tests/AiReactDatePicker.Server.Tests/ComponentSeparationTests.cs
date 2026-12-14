using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;

namespace AiReactDatePicker.Server.Tests;

/// <summary>
/// Keeps the server's names predictable and its two layers apart. Every project's folder, project file, assembly,
/// root namespace and package ID share one name, and namespaces follow folders, so a name tells you where the code
/// is. Generic code (chat, validation, endpoint, registry, storage) will later move into a core package with a
/// neutral name, so it never uses the date picker, which lives only in DatePicker/. Extracting the core then
/// moves files and renames their namespaces, without untangling them.
/// </summary>
public sealed partial class ComponentSeparationTests
{
    private const string DatePickerNamespace = "AiReactDatePicker.Server.DatePicker";

    // The package name contains "DatePicker", so it is the one date picker name generic code may carry.
    private const string PackageRoot = "AiReactDatePicker";

    // Setup extensions sit in these namespaces so customers need no using line.
    private static readonly string[] SetupNamespaces = ["Microsoft.Extensions.DependencyInjection", "Microsoft.AspNetCore.Builder"];

    private static readonly string ServerRoot = FindServerRoot();
    private static readonly string DatePickerFolder = Path.Combine(ServerRoot, "src", "AiReactDatePicker.Server", "DatePicker");
    private static readonly string[] CodeFolders = ["src", "tests", "samples"];

    [Fact]
    public void Each_project_has_one_name_for_folder_project_file_assembly_namespace_and_package()
    {
        var mismatches = Projects()
            .SelectMany(project =>
            {
                var folder = Path.GetFileName(Path.GetDirectoryName(project))!;
                var xml = XDocument.Load(project);
                return new[]
                    {
                        ("project file", (string?)Path.GetFileNameWithoutExtension(project)),
                        ("RootNamespace", Property(xml, "RootNamespace")),
                        ("AssemblyName", Property(xml, "AssemblyName")),
                        ("PackageId", Property(xml, "PackageId")),
                    }
                    .Where(entry => entry.Item2 is not null && entry.Item2 != folder)
                    .Select(entry => $"{Relative(project)}: {entry.Item1} is {entry.Item2}, folder is {folder}");
            });

        Assert.Empty(mismatches);
    }

    [Fact]
    public void Packages_are_named_after_the_date_picker()
    {
        Assert.Equal("AiReactDatePicker.Server", Property(Project("AiReactDatePicker.Server"), "PackageId"));
        Assert.Equal("AiReactDatePicker.Server.EntityFrameworkCore", Property(Project("AiReactDatePicker.Server.EntityFrameworkCore"), "PackageId"));
    }

    [Fact]
    public void Namespaces_follow_folders()
    {
        var mismatches = CodeFolders
            .SelectMany(top => Directory.EnumerateDirectories(Path.Combine(ServerRoot, top)))
            .SelectMany(projectFolder => SourceFiles(projectFolder).Select(file => (projectFolder, file)))
            .Select(entry => (entry.file, actual: Namespace(entry.file), expected: ExpectedNamespace(entry.projectFolder, entry.file)))
            .Where(entry => entry.actual is not null && entry.actual != entry.expected && !SetupNamespaces.Contains(entry.actual))
            .Select(entry => $"{Relative(entry.file)}: namespace {entry.actual}, expected {entry.expected}");

        Assert.Empty(mismatches);
    }

    [Fact]
    public void Date_picker_code_lives_in_its_folder_and_namespace()
    {
        var files = SourceFiles(DatePickerFolder).ToList();
        Assert.NotEmpty(files);

        var misplaced = files
            .Where(file => Namespace(file) is not { } ns || ns != DatePickerNamespace && !SetupNamespaces.Contains(ns))
            .Select(Relative);

        Assert.Empty(misplaced);
    }

    [Fact]
    public void Only_the_date_picker_folder_uses_the_date_picker_namespace()
    {
        var outside = SourceFiles(Path.Combine(ServerRoot, "src"), Path.Combine(ServerRoot, "samples"))
            .Where(file => !IsDatePickerFile(file))
            .Where(file => Namespace(file)?.StartsWith(DatePickerNamespace, StringComparison.Ordinal) == true)
            .Select(Relative);

        Assert.Empty(outside);
    }

    [Fact]
    public void Generic_code_never_uses_the_date_picker()
    {
        var offenders = SourceFiles(Path.Combine(ServerRoot, "src"))
            .Where(file => !IsDatePickerFile(file) && !IsHost(file))
            .Where(file => DatePickerNames(file).Any())
            .Select(file => $"{Relative(file)}: {string.Join(", ", DatePickerNames(file))}");

        Assert.Empty(offenders);
    }

    [Fact]
    public void Hosts_only_add_the_date_picker()
    {
        var hosts = SourceFiles(Path.Combine(ServerRoot, "src"), Path.Combine(ServerRoot, "samples")).Where(IsHost).ToList();
        Assert.NotEmpty(hosts);

        var offenders = hosts
            .Select(file => (file, names: DatePickerNames(file).Where(name => name != "AddDatePicker").ToList()))
            .Where(entry => entry.names.Count > 0)
            .Select(entry => $"{Relative(entry.file)}: {string.Join(", ", entry.names)}");

        Assert.Empty(offenders);
    }

    [Fact]
    public void Embedded_schemas_sit_under_the_date_picker_namespace()
    {
        var resources = typeof(AiComponentConfigOptions).Assembly.GetManifestResourceNames();

        Assert.NotEmpty(resources);
        Assert.All(resources, name => Assert.StartsWith($"{DatePickerNamespace}.Schemas.", name, StringComparison.Ordinal));
    }

    private static bool IsDatePickerFile(string file) =>
        file.StartsWith(DatePickerFolder + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);

    // The container and the sample host are apps that choose their components, so they may call AddDatePicker.
    private static bool IsHost(string file) =>
        file.Contains($"{Path.DirectorySeparatorChar}AiReactDatePicker.Server.Container{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase)
        || file.Contains($"{Path.DirectorySeparatorChar}samples{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase);

    private static IEnumerable<string> Projects() =>
        CodeFolders.SelectMany(top => Directory.EnumerateFiles(Path.Combine(ServerRoot, top), "*.csproj", SearchOption.AllDirectories))
            .Where(file => !IsBuildOutput(file));

    private static XDocument Project(string name) =>
        XDocument.Load(Path.Combine(ServerRoot, "src", name, $"{name}.csproj"));

    private static string? Property(XDocument project, string name) =>
        project.Descendants(name).SingleOrDefault()?.Value;

    private static IEnumerable<string> SourceFiles(params string[] folders) =>
        folders.SelectMany(folder => Directory.EnumerateFiles(folder, "*.cs", SearchOption.AllDirectories))
            .Where(file => !IsBuildOutput(file));

    private static bool IsBuildOutput(string file) =>
        file.Split(Path.DirectorySeparatorChar).Any(part => part is "bin" or "obj");

    /// <summary>The project folder's name (its root namespace), then each folder below it.</summary>
    private static string ExpectedNamespace(string projectFolder, string file)
    {
        var relativeFolder = Path.GetRelativePath(projectFolder, Path.GetDirectoryName(file)!);
        var root = Path.GetFileName(projectFolder);
        return relativeFolder == "." ? root : $"{root}.{relativeFolder.Replace(Path.DirectorySeparatorChar, '.')}";
    }

    private static string? Namespace(string file)
    {
        var match = NamespaceDeclaration().Match(CodeOnly(File.ReadAllText(file)));
        return match.Success ? match.Groups[1].Value : null;
    }

    /// <summary>
    /// Identifiers naming the date picker in code, apart from the package's own name. Comments and strings are
    /// ignored, because they may use the date picker as an example.
    /// </summary>
    private static IEnumerable<string> DatePickerNames(string file) =>
        DatePickerIdentifier().Matches(CodeOnly(File.ReadAllText(file)))
            .Select(match => match.Value)
            .Where(name => name != PackageRoot)
            .Distinct();

    private static string Relative(string file) => Path.GetRelativePath(ServerRoot, file).Replace('\\', '/');

    /// <summary>The source with comments and string and character literals blanked out.</summary>
    private static string CodeOnly(string source)
    {
        var code = new StringBuilder(source.Length);
        var i = 0;
        while (i < source.Length)
        {
            if (At(source, i, "//"))
            {
                while (i < source.Length && source[i] != '\n') i++;
            }
            else if (At(source, i, "/*"))
            {
                var end = source.IndexOf("*/", i + 2, StringComparison.Ordinal);
                i = end < 0 ? source.Length : end + 2;
            }
            else if (At(source, i, "\"\"\""))
            {
                var quotes = 0;
                while (i + quotes < source.Length && source[i + quotes] == '"') quotes++;
                var end = source.IndexOf(new string('"', quotes), i + quotes, StringComparison.Ordinal);
                i = end < 0 ? source.Length : end + quotes;
                code.Append("\"\"");
            }
            else if (source[i] is '"' or '\'')
            {
                var verbatim = i > 0 && source[i - 1] == '@' || i > 1 && source[i - 2] == '@' && source[i - 1] == '$';
                i = SkipLiteral(source, i, verbatim);
                code.Append("\"\"");
            }
            else
            {
                code.Append(source[i++]);
            }
        }

        return code.ToString();
    }

    private static int SkipLiteral(string source, int start, bool verbatim)
    {
        var quote = source[start];
        var i = start + 1;
        while (i < source.Length)
        {
            if (!verbatim && source[i] == '\\') { i += 2; continue; }
            if (source[i] == quote)
            {
                if (verbatim && i + 1 < source.Length && source[i + 1] == quote) { i += 2; continue; }
                return i + 1;
            }

            if (!verbatim && source[i] == '\n') return i;
            i++;
        }

        return i;
    }

    private static bool At(string source, int index, string text) =>
        string.CompareOrdinal(source, index, text, 0, text.Length) == 0;

    private static string FindServerRoot()
    {
        for (var folder = new DirectoryInfo(AppContext.BaseDirectory); folder is not null; folder = folder.Parent)
        {
            if (File.Exists(Path.Combine(folder.FullName, "AiReactDatePicker.Server.slnx"))) return folder.FullName;
        }

        throw new InvalidOperationException("Could not find the server folder (AiReactDatePicker.Server.slnx) above the test output.");
    }

    [GeneratedRegex(@"^\s*namespace\s+([\w.]+)", RegexOptions.Multiline)]
    private static partial Regex NamespaceDeclaration();

    [GeneratedRegex(@"\b\w*DatePicker\w*\b")]
    private static partial Regex DatePickerIdentifier();
}
