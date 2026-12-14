# AI Date Picker: MVP Design

As of 2026-12-14.

## Idea

Clients ask their developer for small changes to a component: disable some dates, limit the range, show two months, change colours. The component already supports these through its options; only the configuration changes. This project connects those options to a chat agent so the client can make the change themselves.

We are not inventing a component. We are putting a safe, chat-driven layer over an existing one.

## Architecture: engine plus adapters

- **Engine (library-neutral):** chat, Claude tool call, validation, preview, keep/discard, version history.
- **Adapter (one per UI library):** a config schema listing what the AI may change, and a mapper that turns a config into the library's props or options.

The first adapter is **react-datepicker** (MIT, very widely used, stable, React). Bootstrap 6's datepicker (alpha at the time of writing) and Flowbite (Tailwind, vanilla and React) are candidates for later adapters.

## How it works

1. **Config schema.** A JSON Schema lists the options we expose, each with a plain-English description taken from the library docs.
2. **Chat.** In config mode the admin types a request. Our chat component posts it, with the current config, to the customer's server route. Our ASP.NET Core handler calls the LLM through the customer's `IChatClient` (Microsoft.Extensions.AI) and tells it to answer by calling one of two tools: `set_config`, whose `config` parameter is the config schema, or `not_supported`.
3. **Validate.** The returned config is checked against the schema and simple rules (min date before max date, valid ISO dates). Invalid output is sent back to the model once to fix, then rejected.
4. **Preview and save.** The adapter maps the config to props and the picker updates live. The admin keeps or discards it; keeping calls the customer's `onSave` with the config and a list of the new versions for the history. When `onSave` returns a promise, Keep waits for it; if the save fails, nothing is kept and the change stays a preview.

If the request is something the library cannot do, the handler answers "not supported" instead of returning a config.

A config contains only data (ISO `YYYY-MM-DD` dates, colours, numbers, enums), never code. The adapter converts ISO strings to `Date` objects for react-datepicker.

### Chat contract

Our own small JSON contract, so any backend can implement it (.NET now, or the container image for other backends; Node, Python or AG-UI later):

```
POST <customer route>
request:  { "componentType": "datepicker", "request": "block weekends", "currentConfig": { ... } }
response: { "config": { ... }, "summary": "Weekends are now blocked." }
      or: { "notSupported": true, "message": "This date picker cannot show a scrolling wheel." }
```

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ config, summary }` | The model produced a config that passed validation. |
| 200 | `{ notSupported: true, message }` | The component cannot do what was asked. |
| 400 | ProblemDetails | Empty request, request over 500 characters, unknown `componentType`, or `currentConfig` missing or invalid (`errors` lists the problems). |
| 401 / 403 | ProblemDetails | The `authorize` hook said no (401 when not signed in). Checked before the body is read. |
| 422 | ProblemDetails | The model's config was still invalid after one fix attempt; no config is returned. |
| 502 / 504 | ProblemDetails | The LLM could not be reached / did not answer in time. Details are in the server logs only. |

`currentConfig` and stored configs may carry a top-level `"version"` (the settings version). It is not a setting the model may change: a backend removes it before calling the model and accepts a config without it as version 1. Config mode writes it on Keep.

The chat UI is our own small React component. AG-UI is not used in the MVP.

## How customers use it

The library model: the customer runs everything in their own app, with their own LLM key and their own database. We run no servers.

### Two modes

- **Render mode** (end users): shows the picker with its saved config. No chat and no AI call.
- **Config mode** (the customer's admin portal, behind their login): the same picker plus our chat. The admin prompts, previews and keeps or discards; further requests build on an unkept preview. The chat keeps a short transcript in memory, but each request is single-turn: only `request` and `currentConfig` are sent.

### Admin settings and developer props

Two groups of people control a picker. The **admin**, through the chat, changes the settings: what end users see and how the picker behaves, stored as JSON. The **developer**, in code, passes what can't be JSON through `datePickerProps`: event callbacks, form and aria attributes, class names, custom rendering, and `filterDate` for rules from their own data, such as fully booked days. The two never overlap, so the config always wins: props the settings control, and props reserved for future settings, are rejected by TypeScript and dropped with a warning from plain JavaScript. `filterDate` is the one combined prop: a date can be picked only if both the developer's rule and the admin's blocked weekdays allow it. Config mode's preview uses the developer's props too, so the admin sees the real behaviour.

### One shared config per picker

Every picker placed in the app has an `id` (for example `booking-date`). Saving a config for an id changes that picker everywhere it is rendered, for every user, on the admin side and the customer side. Per-user configs are a possible later feature.

### Setup

```bash
npm install ai-react-date-picker
```

```tsx
// customer-facing page
<AiReactDatePicker id="booking-date" mode="render" config={configFromDb} onChange={setDate}
  datePickerProps={{ name: 'bookingDate', required: true, filterDate: (date) => !isFullyBooked(date) }} />

// admin portal
<AiReactDatePicker id="booking-date" mode="config" config={configFromDb} versions={versionsFromDb}
  endpoint="/api/ai-config"
  onSave={(cfg, newVersions) => { saveToDb("booking-date", cfg); addVersionsToDb("booking-date", newVersions) }} />
```

```bash
dotnet add package AiReactDatePicker.Server
```

```csharp
// customer's ASP.NET Core Program.cs
builder.Services.AddChatClient(/* their provider's IChatClient: Claude, OpenAI, Azure OpenAI...;
                                   key from user secrets or environment, never sent to the browser */);
builder.Services.AddAiComponentConfig(options =>
{
    options.Authorize = http => http.User.IsInRole("Admin"); // their login logic; blocks everyone else
}).AddDatePicker(); // the components it may configure

app.MapAiComponentConfig("/api/ai-config"); // implements the chat contract
```

Customers whose backend is not .NET run the same handler as a container image next to their app. It is configured through environment variables: the LLM provider, model and key, the allowed browser origins, and how to check the caller. The caller is checked with a JWT from the customer's identity provider, or a short-lived token their backend signs; the chat component sends it through its `headers` option. The container does not start without these authorization settings.

- **Storage:** the library never touches a database. The config is plain JSON; the customer stores it however they like and passes it back in through `config`. Version history is the same: each Keep hands the new versions (`{ savedAt, summary, config }`) to `onSave`, and the customer passes the stored list back in through `versions`. Every config Keep saves records its settings `version`, so a later change to the settings can migrate stored configs. An optional package, `AiReactDatePicker.Server.EntityFrameworkCore` (built, not released yet), offers ready-made tables and load and save endpoints behind `authorize`: `GET` and `PUT <route>/{componentType}/{componentId}`, where a save writes the config and its new versions in one transaction and answers 409 when someone else saved first. Customers bring their own EF Core provider and create the tables with `dotnet ef` in their own project; the package ships no migrations and creates nothing at startup. `IComponentConfigStore` loads a config in the customer's own server code, so render mode still takes `config`. The sample host turns it on with a SQLite connection string.
- **Security:** the `authorize` hook is required, so visitors cannot change pickers or spend the customer's API key.
- **Package layout:** an npm package for the React components (`packages/ai-react-date-picker/`, with a demo app in `apps/demo/`), a NuGet package for the ASP.NET Core handler, the optional NuGet storage package, and a container image built from the handler package for other backends. The npm package and the handler's NuGet package are released together with one version, from a `v*` tag (see `CONTRIBUTING.md`); the storage package and the image are not published yet.

## Settings

The settings the chat may change, all in `schemas/react-datepicker.config.schema.json`. Each one maps to the react-datepicker prop of the same name unless the table says otherwise. Every other react-datepicker prop has a recorded decision in `PROP_INVENTORY` (`datepicker-props.ts`): host (developers pass these through `datePickerProps`), never, or a candidate for later. A candidate stays blocked for developers too, so exposing it later changes nothing for them.

| Group | Settings | Notes |
| --- | --- | --- |
| Which dates can be picked | `selectsRange`, `allowSameDay`, `swapRange`, `selectsDisabledDaysInRange`, `minDate`, `maxDate`, `minDaysFromToday`, `maxDaysFromToday`, `openToDate`, `includeDates`, `excludeDates`, `excludeDateIntervals`, `includeDateIntervals`, `highlightDates`, `holidays`, `blockedWeekdays`, `highlightWeekdays`, `yearlyHolidays`, `yearlyExcludedDates` | Intervals are `{ start, end }` pairs; holidays are `{ date, name }` (prop `holidays` with `holidayName`). `blockedWeekdays` becomes a `filterDate` function. `minDaysFromToday` and `maxDaysFromToday` (-3650 to 3650) become `minDate` and `maxDate`, worked out from the end user's local date each time the picker renders. `highlightWeekdays`, `yearlyHolidays` (`{ month, day, name }`) and `yearlyExcludedDates` (`{ month, day }`) are added to `highlightDates`, `holidays` and `excludeDates` for today's year -1 to +10, narrowed to the bounds' years (`relative-dates.ts`). |
| How the calendar looks | `monthsShown`, `showPreviousMonths`, `monthHeaderPosition`, `calendarStartDay`, `locale`, `inline`, `fixedHeight`, `peekNextMonth`, `showWeekNumbers`, `weekLabel`, `useWeekdaysShort`, `dateFormat`, `dateFormatCalendar`, `showMonthDropdown`, `showYearDropdown`, `showMonthYearDropdown`, `useShortMonthInDropdown`, `yearDropdownItemNumber`, `scrollableYearDropdown`, `scrollableMonthYearDropdown`, `forceShowMonthNavigation`, `showDisabledMonthNavigation`, `todayButton`, `isClearable`, `placeholderText`, `showIcon`, `toggleCalendarOnIconClick`, `showPopperArrow`, `popperPlacement`, `withPortal`, `rangeSeparator` | Formats and placements come from fixed lists. The mapper sets `dropdownMode` to `scroll` when a scrollable dropdown is on, otherwise `select` when a dropdown is shown. `todayButton` is the button's text. |
| How it behaves | `shouldCloseOnSelect`, `closeOnScroll` (true or false only), `startOpen`, `preventOpenOnFocus`, `strictParsing`, `enableTabLoop` | |
| Labels | `clearButtonTitle`, `previousMonthButtonLabel`, `nextMonthButtonLabel`, `previousYearButtonLabel`, `nextYearButtonLabel`, `previousMonthAriaLabel`, `nextMonthAriaLabel`, `previousYearAriaLabel`, `nextYearAriaLabel`, `ariaLabelClose`, `chooseDayAriaLabelPrefix`, `disabledDayAriaLabelPrefix`, `weekAriaLabelPrefix`, `monthAriaLabelPrefix` | Text only, up to 100 characters, so a picker in another language reads correctly to screen readers too. |
| Colours (accent, background, text), border radius | `theme` | CSS custom properties set by the adapter. |

Rules the schema cannot express are in `datepicker-rules.ts` and its server twin `DatePickerRules.cs`, checked by the shared cases in `schemas/react-datepicker.config.cases.json`:

- Errors: `maxDate` before `minDate`; an interval's `end` before its `start`; `minDate` with `minDaysFromToday` or `maxDate` with `maxDaysFromToday`; `maxDaysFromToday` smaller than `minDaysFromToday`; a yearly month and day that never exist (29 February is allowed).
- Warnings (the config is accepted, but part of it does nothing; worded for the admin, in plain words with no setting names): listed dates, intervals, holidays or `openToDate` outside the pickable range (a bound in days from today is worked out from today); a fixed bound against a relative one that leaves no date to pick today; range-only settings without `selectsRange`; `startOpen`, `withPortal`, `showIcon` or `popperPlacement` with `inline`.
- Warnings that depend on the date use the browser's today in the browser and the server's own date on the server; near midnight they can differ by a day. Shared cases that depend on it carry a `today` and both test suites fake the clock.

Not settings yet, each needing a decision first: time picking and `timeZone`, picking several dates (`selectsMultiple`), and month, quarter, year or week pickers. They change what the picked value means.

## MVP build steps

All five are done (2026-12-11).

1. Vite + React + TypeScript app: react-datepicker driven by a JSON config, with a raw JSON editor beside it (no AI yet).
2. Config schema, adapter mapper and validator, with tests.
3. Server handler: ASP.NET Core (.NET 10) minimal API calling the customer's `IChatClient` (Microsoft.Extensions.AI), implementing the chat contract, with the `authorize` hook and tests (`dotnet test`).
4. Config mode: our chat component, preview, keep or discard; render mode with no chat.
5. Version history and undo: versions stored by the customer, through `onSave` and the `versions` prop.

## Roadmap after the MVP

- A second library (Bootstrap or Flowbite) as its own package with its own schema, which proves the engine is library-neutral.
- When that second library is built, and after deciding whether each component is described as data, config mode (`components/config-mode-chat.tsx`) and saved-config validation (`hooks/use-saved-config.ts`) move from the react-datepicker adapter into the engine. They are already library-neutral apart from the component type, validator and settings version, which the adapter object can supply. At the same time, `ComponentAdapter` drops the demo-only `Preview`, which moves to the demo, and the public component takes its wiring from the adapter object. Deferred on purpose (2026-12-14): it changes nothing for customers, and a real second adapter will show what the engine API needs better than one example can.
- More components (for example a select or a carousel).
- When a second component is built, the generic server (chat loop, validation, endpoint, authorize hook, component registry, storage, container) moves into its own repository and NuGet package with a neutral name. Each component's repository then ships a small server package with its schema, rules and registration, depending on a pinned core version. Until then the server stays in `ai-react-date-picker` as one package, `AiReactDatePicker.Server`, whose folders, assembly and namespaces share that name: generic code in its own folders, and the date picker in `DatePicker/` (namespace `AiReactDatePicker.Server.DatePicker`), added with `.AddDatePicker()`. Extracting the core moves the generic folders and renames their namespaces once.
- With that second component, decide whether each component is described as data: one JSON definition per component (type, display name, instructions, schema, cases and rules), read by a generic server and engine, so a further component needs no new code. Today four of those parts are already data; only the rules JSON Schema can't express are code, written in C# and TypeScript and kept in step by the shared cases. Rules as data, with named code rules for the rare cases the rule kinds can't express, is the likely shape. Deferred on purpose (2026-12-14): a set of rule kinds designed from one component is a guess, and the two copies are small and tested against each other.
- The engine becomes its own npm package once a second library exists.
- Publishing the container image for backends that are not .NET (built, not published), with a rebuild schedule for base-image updates.
- Optional EF Core storage for configs and version history: the `AiReactDatePicker.Server.EntityFrameworkCore` package is built; next, an npm helper that fills `config`, `versions` and `onSave` from its endpoints. It is not in the first release (decided 2026-12-14): once customers create its tables with `dotnet ef`, changing them breaks their migrations, so it is released once its tables are settled, together with that helper. Stored history has no limit yet: each load reads every version, and a summary may be any length. A limit (versions kept, summary length) is decided once real use shows what is needed.
- A public demo and docs site on GitHub Pages, built from `apps/demo`, with a scripted chat that answers recorded examples (no server, no key), built and deployed with the repository. A hosted demo server with real answers was not chosen for now.
- More handlers implementing the same chat contract, such as Node (for example with TanStack AI) or Python, only if customers want a route inside their own app rather than a container. A hosted service was considered and not chosen, because customers keep their own key, model and data.
- AG-UI support in config mode, so any AG-UI backend (.NET, TypeScript, Python) can drive the chat.
- Per-user configs (each end user gets their own version of a picker).
- Dates relative to today ("the next 30 days"), highlighting a weekday ("every Friday") and dates that repeat every year, such as public holidays, asked for in the end-to-end test: built as their own settings, resolved when the picker renders.
- Callbacks or rules chosen by the AI, such as rule-based settings or named actions the host app registers, so an admin could ask for "block fully booked days" in the chat. Parked; today developers pass these in code through `datePickerProps`.

## Out of scope for the MVP

- AI-generated component code (that idea is parked in `ai-component-platform`).
- Anything the library's options cannot do; the agent says it is not supported.
