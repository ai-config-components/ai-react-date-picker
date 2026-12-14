---
name: services-business-logic
description: "Use when writing, modifying, simplifying or fixing business logic in ai-date-picker: the config chat flow (LLM call, schema validation, one fix attempt, not supported), the adapter mapper and validator rules, and keep/discard/version logic. Readable orchestration, explicit branches and clear outcomes."
---

# Services business logic

Adapted from the ai-component-platform skill of the same name. Prefer readable orchestration, explicit business cases and small helpers. Don't split trivial code just to follow a pattern.

## Workflow

1. Read the owning method and a nearby test or caller. Identify inputs, modes, rules, side effects and the result the caller uses.
2. Give a short assessment and trade-offs; agree with the user before editing.
3. Express distinct cases with clear flags and explicit branches (valid first time, valid after fix, rejected, not supported).
4. Keep the main method to: resolve inputs, choose the path, call helpers, return the outcome.
5. Move detailed or repeated work into purpose-named private helpers. No new strategy hierarchies or generic pipelines without a concrete need.
6. Put shared rules at one boundary so every branch obeys them.
7. Extend tests for the changed behaviour and run the narrowest relevant ones. Don't remove business assertions just to make tests pass.

## Invariants for this project

### Config

- The config schema is the source of truth (`CLAUDE.md` hard rule 1). Nothing outside the schema is applied; unknown keys are rejected or dropped, never passed to the library.
- A config contains only data: ISO `YYYY-MM-DD` dates, colours, numbers, enums. Never code, never JS `Date` objects in stored JSON.
- Cross-field rules (e.g. `minDate` not after `maxDate`, valid ISO dates) live in the validator, next to the schema.
- The adapter mapper is the only place that turns config into library props (ISO -> `Date`, weekday list -> `filterDate`).

### Chat flow

- Order: authorize -> call LLM with the schema as the tool -> validate -> (invalid: one fix attempt -> validate) -> respond.
- Invalid output after the fix attempt is a distinct "rejected" outcome with a clear message; never return an unvalidated config.
- "Not supported" (the library cannot do it) is a distinct outcome, not an error and not a config.
- LLM unreachable or timed out is distinct from invalid output and is reported as such.

### Preview, keep and versions

- Preview never saves. Only "keep" calls the customer's `onSave`; "discard" restores the previous config.
- The library never touches a database: kept versions go to the customer through `onSave(config, newVersions)` and come back through the `versions` prop, so customers keep configs in their own storage.

## Focused verification

- Cover valid first time, valid after fix, rejected after fix, not supported, LLM failure, and unknown keys in model output.
- Assert that a rejected or not-supported result leaves the applied config unchanged.
