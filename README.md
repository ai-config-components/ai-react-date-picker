# AI React Date Picker

An AI-configured React date picker: a non-technical person changes its settings by chatting, and every change is checked against a JSON Schema. Not affiliated with react-datepicker or Meta.

**Try it:** [the demo and docs site](https://ai-config-components.github.io/ai-react-date-picker/). Its chat is scripted: it answers a set of example requests without a server or an AI model.

The component is an existing, well-tested library ([react-datepicker](https://reactdatepicker.com), MIT). The AI writes no code: it turns a request such as "block weekends and only allow dates in January" into a settings object, which is checked against a JSON Schema and applied with a live preview.

The chat, validation and versioning form a library-neutral "engine"; each UI library gets a small adapter. react-datepicker is the first adapter; Bootstrap and Flowbite are candidates for later. [`docs/design.md`](docs/design.md) has the design.

Status: all five MVP build steps are done (2026-12-11). It has been tested by hand end to end with a real model (the checks are in [`docs/testing/manual-test-checklist.md`](docs/testing/manual-test-checklist.md)). The npm package `ai-react-date-picker` and the NuGet package `AiReactDatePicker.Server` are published together, with one version, from a tagged release ([how](CONTRIBUTING.md#releasing)). The optional storage package and the container image can be built but are not published yet.

## What's in this repository

| Folder | What it is | README |
|---|---|---|
| `packages/ai-react-date-picker/` | The npm package customers install: the engine (chat, validation, versions), the react-datepicker adapter, and the `<AiReactDatePicker>` component with render and config modes. | [Package](packages/ai-react-date-picker/README.md) |
| `apps/demo/` | The development app: config mode and a JSON workbench, running on the package's source. Also built as the public demo site, with a scripted chat. Not published to npm. | [Demo](apps/demo/README.md) |
| `server/` | The .NET 10 solution: the chat handler and optional storage (NuGet packages), the handler as a container image, a sample host and the tests. | [Server](server/README.md) |
| `schemas/` | The config schema and the shared validation cases, read by both the package and the server. | [Schemas](schemas/README.md) |
| `docs/` | The design and the manual test checklist. | [Design](docs/design.md) |

The root is an npm workspace holding the package and the demo. The server is a separate .NET solution.

## How the parts connect

```text
schemas/ ──imported by──▶ packages/ai-react-date-picker ◀──runs on its source── apps/demo
schemas/ ──embedded in──▶ server/src/AiReactDatePicker.Server

config mode (browser) ──POST /api/ai-config──▶ customer's endpoint (handler) ──▶ LLM
in development:  apps/demo :5173 ──/api──▶ server/samples/SampleHost :5180
```

- **The schema is the source of truth.** The package and the server validate every config against the same file, and both run the same validation cases.
- **The browser never holds the LLM key.** Config mode posts the admin's request to an endpoint on the customer's server, which checks the user may change settings, calls the model, validates its answer and returns the new settings.
- **The chat contract** between them is plain JSON, described in [`docs/design.md`](docs/design.md#chat-contract). A customer can use the NuGet handler, the container image, or their own implementation.
- **Render mode needs no server.** The picker takes the saved config from the customer's own storage.

## Quick start

Requires Node.js 24 or later, and the .NET 10 SDK for the server.

```bash
npm install
npm run dev        # the demo, http://localhost:5173
npm test           # tests in both npm workspaces
npm run typecheck
npm run lint
npm run build
```

```bash
cd server
dotnet test        # no API key needed
```

The demo's JSON workbench works on its own. Its config mode also needs the sample host, which needs an Anthropic API key: see [the server README](server/README.md#run-the-sample-host).

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the web checks (`npm ci`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`) on Node 24, `dotnet test` on .NET 10, and builds the container image, checking that it runs as a non-root user and refuses to start without settings. It needs no secrets.

It runs on every pull request and every push to `main`, and can be started by hand from the Actions tab. [`.github/workflows/pages.yml`](.github/workflows/pages.yml) deploys the demo site on every push to `main`.

## Contributing

Every piece of work starts as an issue that explains why, and is done on its own branch. [`CONTRIBUTING.md`](CONTRIBUTING.md) explains how to file an issue, the workflow and how to run the tests. To report a security problem, see [`SECURITY.md`](SECURITY.md).

## Licence

MIT: see [`LICENSE`](LICENSE). Third-party licences are listed in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
