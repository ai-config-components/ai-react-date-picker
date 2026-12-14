using System.Collections.Concurrent;
using System.Net.Http.Json;
using AiReactDatePicker.Server.Tests;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AiReactDatePicker.Server.Container.Tests;

/// <summary>
/// The container host in memory, configured the way the container is: settings only (the same keys as
/// the environment variables, with ":" for "__"). The model is a fake, and every log line is kept.
/// </summary>
internal sealed class ContainerApp : IAsyncDisposable
{
    public const string ApiKey = "test-api-key-7f3c9d1e";
    public const string DefaultRoute = "/api/ai-config";

    private readonly WebApplicationFactory<Program> factory;

    public ContainerApp(IReadOnlyDictionary<string, string?> settings, Action<IServiceCollection>? configureServices = null)
    {
        factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            foreach (var (key, value) in settings)
            {
                builder.UseSetting(key, value);
            }

            builder.ConfigureLogging(logging => logging
                .AddProvider(Logs)
                .AddFilter<LogCapture>(null, LogLevel.Trace));

            builder.ConfigureTestServices(services =>
            {
                services.AddSingleton<IChatClient>(Model);
                configureServices?.Invoke(services);
            });
        });
    }

    public FakeChatClient Model { get; } = new();

    public LogCapture Logs { get; } = new();

    public HttpClient CreateClient() => factory.CreateClient();

    /// <summary>
    /// Starts the app and returns why it would not start, or fails the test if it did. The reason is
    /// read from the host's own "Hosting failed to start" log entry as well as from the exception:
    /// the test host may surface an ObjectDisposedException instead, when the failed host is disposed first.
    /// </summary>
    public string StartupFailure()
    {
        try
        {
            factory.CreateClient();
        }
        catch (Exception exception)
        {
            return string.Join(Environment.NewLine, [exception.ToString(), .. Logs.Lines]);
        }

        Assert.Fail("The app started, but it should have refused to.");
        return string.Empty;
    }

    public static Task<HttpResponseMessage> PostChangeAsync(HttpClient client, string? bearerToken, string route = DefaultRoute)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, route)
        {
            Content = JsonContent.Create(new { componentType = "datepicker", request = "show one month", currentConfig = new { monthsShown = 2 } }),
        };
        if (bearerToken is not null)
        {
            request.Headers.Authorization = new("Bearer", bearerToken);
        }

        return client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    public ValueTask DisposeAsync() => factory.DisposeAsync();

    /// <summary>Keeps every log line, with its exception, so a test can check that no secret is written.</summary>
    internal sealed class LogCapture : ILoggerProvider
    {
        public ConcurrentQueue<string> Lines { get; } = new();

        public ILogger CreateLogger(string categoryName) => new Logger(this, categoryName);

        public void Dispose()
        {
        }

        private sealed class Logger(LogCapture capture, string category) : ILogger
        {
            public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

            public bool IsEnabled(LogLevel logLevel) => true;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
                capture.Lines.Enqueue($"{logLevel} {category}: {formatter(state, exception)} {exception}");
        }
    }
}
