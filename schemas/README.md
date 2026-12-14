# Schemas

The single source of truth for what a component's settings may be. Both sides of the project read these files directly, so the browser and the server always accept and reject the same settings.

| File | What it is | Used by |
|---|---|---|
| `react-datepicker.config.schema.json` | The JSON Schema of the react-datepicker settings. Every setting the AI may change is here, with a plain-English description that the model and the settings reference both read. | The npm package (validation, and exported as `schema.json`); the server handler (embedded in the DLL, given to the model as the tool's schema, used for validation); the container image |
| `react-datepicker.config.cases.json` | Shared validation cases: configs with the result each must give, including the rules a schema can't express (for example, a minimum date after the maximum). | The package's `datepicker-shared-cases.test.ts` and the server's `SharedValidationCasesTests`, which both run every case |

## Changing a schema

- A new or changed setting also needs the TypeScript type (`datepicker-config.ts`) and the mapper to react-datepicker's props. See "Settings" in [`docs/design.md`](../docs/design.md#settings).
- A change that would make settings already saved mean something else needs the next `version` (the one value in its `enum`) and a migration from the old version, in the browser and the server. Adding an optional setting does not.
- A rule the schema can't express goes in both `datepicker-rules.ts` and `DatePickerRules.cs`, with a case in `react-datepicker.config.cases.json` so both are tested against the same examples.
- Run `npm test` and `dotnet test`: both read these files, so both must pass.
