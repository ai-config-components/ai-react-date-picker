# Third-party notices

Our own code is under the MIT licence in `LICENSE`. No third-party source code is copied or adapted into this repository. The packages below are installed through npm and NuGet, with the versions in each workspace's `package.json` (and `package-lock.json`) and each project's `.csproj`. Licences were checked from each package's `package.json` or `.nuspec` on 2026-12-10 and 2026-12-11, and the full runtime trees of the npm package and the container image again on 2026-12-14.

What ships with each deliverable:

- **npm package:** `packages/ai-react-date-picker/THIRD_PARTY_NOTICES.md`, with react-datepicker's licence for the stylesheet in `style.css`.
- **NuGet packages:** nothing extra. Their dependencies are separate NuGet packages that carry their own licences.
- **Container image:** `server/src/AiReactDatePicker.Server.Container/THIRD_PARTY_NOTICES.md`, copied into `/app` with `LICENSE`. A test checks that it lists exactly the packages the image ships.

## npm package (`packages/ai-react-date-picker`): runtime dependencies

| Package | Version | License |
| --- | --- | --- |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| react-datepicker | 9.1.0 | MIT |
| date-fns | 4.4.0 | MIT |
| clsx (via react-datepicker) | 2.1.1 | MIT |
| @floating-ui/react (via react-datepicker) | 0.27.20 | MIT |
| @cfworker/json-schema | 4.1.8 | MIT |

In the npm package, react and react-dom are peer dependencies supplied by the customer's app; react-datepicker, date-fns and @cfworker/json-schema are installed as dependencies, not bundled into `lib/index.js`. The package's `style.css` includes react-datepicker's stylesheet unchanged, so the package ships react-datepicker's MIT notice in its own `THIRD_PARTY_NOTICES.md`. Also in the runtime tree, through react-datepicker: @floating-ui/core, @floating-ui/dom, @floating-ui/react-dom, @floating-ui/utils and tabbable (all MIT), and scheduler through react-dom (MIT).

The demo app imports react-datepicker's stylesheet (`react-datepicker/dist/react-datepicker.css`, MIT) unchanged; `datepicker-theme.css` is our own override.

## npm workspaces (`packages/`, `apps/demo`, root): development only, not bundled

| Package | Version | License |
| --- | --- | --- |
| vite | 8.4.2 | MIT |
| @vitejs/plugin-react | 6.3.1 | MIT |
| typescript | 7.0.2 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| jsdom | 31.0.1 | MIT |
| @testing-library/react | 16.3.3 | MIT |
| @testing-library/jest-dom | 8.0.0 | MIT |
| @vitest/ui | 5.1.2 | MIT |
| @vitest/coverage-v8 | 5.1.2 | MIT |
| @testing-library/user-event | 14.6.15 | MIT |
| @testing-library/dom (peer of the two Testing Library packages above) | 10.4.2 | MIT |
| oxlint | 1.97.0 | MIT |
| eslint-plugin-testing-library (loaded by oxlint for test files) | 7.16.3 | MIT |
| eslint (peer of eslint-plugin-testing-library; not run) | 10.16.0 | MIT |

The app was scaffolded with create-vite 9.4.0 (MIT, `react-ts` template).

## Server handler (`server/src/AiReactDatePicker.Server`)

NuGet packages, versions pinned in the `.csproj` files. Licences checked from each package's `.nuspec` on 2026-12-10.

| Package | Version | License |
| --- | --- | --- |
| Microsoft.Extensions.AI (and Microsoft.Extensions.AI.Abstractions) | 11.1.0 | MIT |
| Microsoft.Extensions.Caching, DependencyInjection and Logging abstractions, Microsoft.Extensions.Primitives, System.Diagnostics.DiagnosticSource, System.Numerics.Tensors (via Microsoft.Extensions.AI) | 11.0.1 | MIT |
| NJsonSchema | 11.6.2 | MIT |
| NJsonSchema.Annotations (via NJsonSchema) | 11.6.2 | MIT |
| Newtonsoft.Json (via NJsonSchema) | 13.0.3 | MIT |
| Namotion.Reflection (via NJsonSchema) | 3.5.0 | MIT |

JsonSchema.Net was not used: from version 9 its licence is the OSMF EULA, which does not fit an MIT library.

## Sample host (`server/samples/SampleHost`), not part of the handler

| Package | Version | License |
| --- | --- | --- |
| Anthropic (Anthropic C# SDK) | 13.19.0 | Apache-2.0 |
| Microsoft.EntityFrameworkCore.Sqlite (and .Sqlite.Core, Microsoft.Data.Sqlite.Core) | 10.0.16 | MIT |
| SQLitePCLRaw.bundle_e_sqlite3 (and .core, .lib.e_sqlite3, .provider.e_sqlite3; via Sqlite) | 2.1.14 | Apache-2.0 |
| Microsoft.EntityFrameworkCore.Design (for `dotnet ef` only, not deployed) | 10.0.16 | MIT |

The `dotnet-ef` tool (10.0.16, MIT) is pinned as a local tool in `server/dotnet-tools.json`; run `dotnet tool restore` in `server/` to get it.

## Optional storage package (`server/src/AiReactDatePicker.Server.EntityFrameworkCore`)

Depends on the handler and its packages above, and on EF Core's relational layer only; customers add their own database provider. Licences checked from each package's `.nuspec` on 2026-12-11.

| Package | Version | License |
| --- | --- | --- |
| Microsoft.EntityFrameworkCore.Relational | 10.0.16 | MIT |
| Microsoft.EntityFrameworkCore, .Abstractions and .Analyzers (via Relational) | 10.0.16 | MIT |
| Microsoft.Extensions.Caching.Abstractions (via EF Core) | 11.0.1 | MIT |

## Container image host (`server/src/AiReactDatePicker.Server.Container`)

Built into the container image together with the handler and its packages above. Licences checked from each package's `.nuspec` on 2026-12-11.

| Package | Version | License |
| --- | --- | --- |
| Anthropic (Anthropic C# SDK) | 13.19.0 | Apache-2.0 |
| Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.16 | MIT |
| Microsoft.IdentityModel.* (via JwtBearer) | 8.19.2 | MIT |
| Microsoft.Bcl.Cryptography (pinned above the version IdentityModel brings) | 10.0.16 | MIT |

The image's base layer is Microsoft's `mcr.microsoft.com/dotnet/aspnet:10.0` (the .NET runtime, MIT, on a Linux distribution with its own package licences). Its own notices come with the base image; the notices for the packages published into `/app` are in the image's `THIRD_PARTY_NOTICES.md`.

## Server tests (`server/tests`), not shipped

| Package | Version | License |
| --- | --- | --- |
| xunit.v3 | 4.0.4 | Apache-2.0 |
| Microsoft.AspNetCore.Mvc.Testing | 10.0.16 | MIT |
| Microsoft.Extensions.TimeProvider.Testing | 11.1.0 | MIT |
| Microsoft.AspNetCore.TestHost | 10.0.16 | MIT |
| Microsoft.EntityFrameworkCore.Sqlite (in-memory store and endpoint tests) | 10.0.16 | MIT |
| Microsoft.EntityFrameworkCore.SqlServer (create script only) | 10.0.16 | MIT |
| Microsoft.Data.SqlClient (via SqlServer) | 6.1.8 | MIT |
| Npgsql.EntityFrameworkCore.PostgreSQL (create script only) | 10.0.4 | PostgreSQL |
| Npgsql (via the PostgreSQL provider) | 10.0.4 | PostgreSQL |
