# Rules for the server

What each project here is and how they connect: `README.md` in this folder. The root `CLAUDE.md` still applies.

- **The handler never runs without the host's `Authorize` hook.** Every endpoint, including storage, sits behind it.
- **Generic code and the date picker stay apart.** Generic code never names a component; date picker code goes in `DatePicker/` (namespace `AiReactDatePicker.Server.DatePicker`) and is added with `.AddDatePicker()`. Storage stays generic; the container and the sample host only call `.AddDatePicker()`. `ComponentSeparationTests` fails when they mix.
- **The handler never chooses a model or holds a key.** The host registers an `IChatClient`. Keys come from user secrets or environment variables, never `appsettings*.json`.
- **One name per project, and namespaces follow folders.** A project's folder, project file, assembly, root namespace and package ID are the same (`AiReactDatePicker.Server...`), and a file's namespace is that name plus its folders; only setup extensions sit in the Microsoft namespaces. Setup names customers type (`AddAiComponentConfig`, the `AiComponentConfig` section) stay generic. `ComponentSeparationTests` checks both.
- **The schema is embedded from `schemas/`.** Never copy it into a project. A rule the schema can't express goes in `DatePicker/DatePickerRules.cs` and its browser twin, with a shared case (see `schemas/README.md`).
- **Only `AiReactDatePicker.Server` and `AiReactDatePicker.Server.EntityFrameworkCore` are packable.** A new project stays not packable. Customer-facing changes to a package or the container update that project's README in the same change.
- **The container image ships its dependencies,** so each one is listed in `src/AiReactDatePicker.Server.Container/THIRD_PARTY_NOTICES.md`; `ThirdPartyNoticesTests` fails until it is.
- **Shared build settings** (`Directory.Build.props`, `global.json`, `dotnet-tools.json`) cover every project: don't repeat them in a `.csproj`. Warnings are errors.

## Commands (from `server/`)

- `dotnet test` runs all three test projects, with a fake chat client and no key.
- To see a change end to end: the `sample-host` launch configuration (port 5180), then `postman collection run postman/ai-config.postman_collection.json`.

## Skills

`api-endpoint-creation`, `new-service-creation`, `service-return-error-handling`, `services-business-logic`, `app-configuration`.
