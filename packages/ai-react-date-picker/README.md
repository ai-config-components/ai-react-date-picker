# ai-react-date-picker

A React date picker whose settings an admin can change by chatting. It is built on [react-datepicker](https://reactdatepicker.com) (MIT). The AI writes no code: it turns a request such as "block weekends and only allow dates in January" into a settings object, which is checked against a JSON Schema and previewed before anything is saved.

The package is a preview: while its version is `0.x`, a minor version may include breaking changes, listed in its release notes. MIT licence (see `LICENSE`). Not affiliated with react-datepicker or Meta.

## Two modes

- **Render mode** shows the picker with your saved settings. No AI and no server are involved.
- **Config mode** adds a chat beside the picker, for an admin page behind your login. Each request is previewed; Keep saves it through your `onSave`, Discard goes back. It needs a server endpoint (see [Connect a server](#connect-a-server)).

## Install

```bash
npm install ai-react-date-picker
```

Your app needs React 19. The package is ES modules only, with TypeScript types included. Each version is published from GitHub Actions with npm provenance, so npm shows the commit and workflow that built it.

## Render mode

```tsx
import { useState } from 'react'
import { AiReactDatePicker, type DatePickerValue } from 'ai-react-date-picker'
import 'ai-react-date-picker/style.css'

const [date, setDate] = useState<DatePickerValue>(null)

<label htmlFor="booking-date">Booking date</label>
<AiReactDatePicker id="booking-date" mode="render" config={configFromDb} value={date} onChange={setDate} />
```

- `config` is the saved JSON config. It is checked against the schema first. If it is invalid, the picker uses default settings, writes one `console.warn` listing the problems, and calls `onConfigError(errors)` if you pass it.
- `value` and `onChange` use ISO `YYYY-MM-DD` strings: a string or `null` for a single date, `[start, end]` for a range (`null` for an end not picked yet). Leave `value` out to let the picker keep its own value.
- `datePickerProps` takes your own react-datepicker props, in both modes, for what can't be a setting: event callbacks such as `onCalendarOpen`, form and aria attributes such as `name` and `required`, class names, custom rendering, and `filterDate` for rules from your own data (for example fully booked days). Props the config controls, or that are reserved for future settings, are not accepted: the config wins. `filterDate` is combined with the config's blocked weekdays, so a date can be picked only if both allow it.
- `validateDatePickerConfig(json)` checks a config before you save it. The schema is exported as `datePickerConfigSchema` and as the file `ai-react-date-picker/schema.json`.

## Config mode

```tsx
<AiReactDatePicker
  id="booking-date"
  mode="config"
  config={configFromDb}
  versions={versionsFromDb}
  endpoint="/api/ai-config"
  onSave={async (config, newVersions) => {
    // Keep waits for this promise; if it rejects, nothing is kept.
    await saveToDb('booking-date', config, newVersions) // newVersions: [{ savedAt, summary, config }, ...]
  }}
/>
```

- `endpoint` is your route that implements the chat contract. Same-origin cookies are sent; pass `headers` (an object, or a function that returns one, possibly async) to add, for example, a bearer token.
- Every returned config is validated again in the browser and previewed. **Keep** calls `onSave(config, newVersions)`; **Discard** goes back to the saved config. Further requests build on an unkept preview.
- **Saving can fail.** Return a promise from `onSave` and Keep waits for it ("Saving…"; the other controls wait too). If it rejects, or `onSave` throws, nothing is kept: the change stays a preview, the chat says it was not saved, and your error's `message` is shown under it, so word it for the admin (for example "Someone else saved first. Reload to see their settings."). Keep can then be tried again. An `onSave` that returns nothing is treated as saved at once.
- **Version history** lives in your storage, like the config. Each Keep passes the versions to add, oldest first: `{ savedAt, summary, config }` with `savedAt` an ISO 8601 UTC string. The first Keep with no history also passes the starting settings, so it can be undone. Pass the stored versions back in as `versions`. They are validated; one with invalid settings is listed but cannot be restored. **Undo** and **Restore** preview an earlier version, and Keep saves it as a new version.
- Errors ("not supported", 400, 401/403, 422, 502/504, network, timeout) show a message in the chat and never change the config. `timeoutMs` (default 60000) sets how long to wait.
- The request box takes up to 500 characters, as the server does.
- `suggestions` (optional) lists example requests under the request box, such as `['block weekends', 'show two months']`, so admins see what they can ask. Clicking one puts it in the box to send or edit.

## Connect a server

Config mode posts each request to `endpoint`, which holds your LLM API key and checks that the user may change settings. The browser never sees the key.

- **.NET backend:** the `AiReactDatePicker.Server` NuGet package adds the endpoint with `app.MapAiComponentConfig("/api/ai-config")`. See [its README](../../server/src/AiReactDatePicker.Server/README.md).
- **Any other backend:** run the same handler as a container next to your app. See [the container's README](../../server/src/AiReactDatePicker.Server.Container/README.md).
- **Your own implementation:** follow the chat contract in [`docs/design.md`](../../docs/design.md#chat-contract).

## Build from source

At the repository root: `npm run build:lib` builds the package into `packages/ai-react-date-picker/lib/`, and `npm test -w packages/ai-react-date-picker` runs its tests. The [repository README](../../README.md) shows how the package fits with the demo and the server.
