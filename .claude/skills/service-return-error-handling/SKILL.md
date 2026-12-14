---
name: service-return-error-handling
description: "Use for every new or modified service operation in server/ of ai-date-picker. Review try/catch boundaries, contextual logging, cancellation, validation and meaningful return values (config, not supported, rejected)."
---

# Service return values and error handling

Adapted from the ai-component-platform skill of the same name. Applies to server handler services, especially those that call the LLM or validate its output.

## Procedure

1. Read the method contract and its callers to decide what result is useful.
2. Return a meaningful value when the operation produces one. The chat operation has distinct outcomes (new config with summary, not supported, rejected after the fix attempt); model them explicitly, e.g. a result record or discriminated type, not exceptions for normal outcomes.
3. Keep command methods as `Task` when there is no useful result; don't invent success-shaped values.
4. Add `try/catch` only at a boundary that adds behaviour: contextual logging or translating a known exception into an established result.
5. When logging and rethrowing, use `throw;` to keep the original exception. Never swallow failures or return fake success.
6. Preserve cancellation: `OperationCanceledException` is not logged as a failure and not turned into success.
7. No redundant catches that repeat logging already done at a better boundary. Catch expected exceptions narrowly.
8. Keep validation outside operational `try/catch` so invalid model output isn't reported as an infrastructure failure.
9. Verify call sites and run the narrowest build or tests.

## Mandatory review for every public operation

- Walk the whole failure path: request checks, schema loading, LLM call, parsing the tool call, schema validation, fix attempt, response mapping.
- Log with context (component type, picker id if known, attempt number), never the customer's API key, and keep prompts out of logs unless debug logging is on.
- Technical details stay in logs, not in user-facing messages.
- The LLM call has a timeout; transient failures use a bounded retry policy (e.g. `Microsoft.Extensions.Http.Resilience`), not hand-written loops. The one "fix invalid output" retry is a business rule, separate from transient retries.
