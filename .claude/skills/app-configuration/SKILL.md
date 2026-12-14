---
name: app-configuration
description: "Use when adding, reading or changing configuration in server/, packages/ or apps/ of ai-date-picker: the handler's options class, user secrets and environment variables, making a hard-coded value configurable, and keeping secrets out of the browser."
---

# App configuration

Note the library model: the server handler is a NuGet package that runs in the customer's app, so its settings are set by the customer.

## Server handler (ASP.NET Core)

- Settings are a strongly typed options class, configured in code through `AddAiComponentConfig(options => ...)` and optionally bound from a configuration section:
  ```csharp
  public sealed class AiComponentConfigOptions
  {
      public const string Section = "AiComponentConfig";
      public Func<HttpContext, bool>? Authorize { get; set; }   // required (CLAUDE.md "Structure")
      [Range(0, 3)] public int MaxFixAttempts { get; set; } = 1;
      [Range(1, 2000)] public int MaxRequestLength { get; set; } = 500;
  }
  ```
  Validate on start (`ValidateDataAnnotations().ValidateOnStart()` plus a check that `Authorize` is set), so a missing hook fails at startup, not at the first request.
- Inject `IOptions<T>` (or `IOptionsMonitor<T>` for values that change at runtime). No static settings classes.
- Every option except `Authorize` has a safe default.
- Keys: `Section:Property` in JSON, `Section__Property` in environment variables.
- The LLM is whatever `IChatClient` the customer registers, so the customer chooses the model; the handler never reads an API key itself.

## Secrets

- Never in `appsettings*.json` or the repo. Local samples use `dotnet user-secrets`; Node/Vite uses `.env` (git-ignored) with a committed `.env.example`.
- Examples: `Anthropic:ApiKey` / `ANTHROPIC_API_KEY` in the sample host only.

## Client (packages/ and apps/)

- Build-time values via Vite `import.meta.env.VITE_*` only for non-secret values (e.g. the chat endpoint path in the demo app).
- In the published components, settings come in through props (`endpoint`, `config`, `onSave`), not environment variables. Never expose secrets.

## Adding a setting

1. Add the property with a default and validation to the options class (or a prop with a default to the component).
2. Document it in the README / `docs/design.md` setup section.
3. Use it through `IOptions<T>` or props; don't hard-code values that should be configurable.
