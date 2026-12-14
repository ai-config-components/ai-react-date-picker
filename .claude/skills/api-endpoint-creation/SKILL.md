---
name: api-endpoint-creation
description: "Use when creating or changing the ASP.NET Core minimal API endpoint(s) of the ai-date-picker server handler (MapAiComponentConfig): the chat contract request/response types, the required authorize hook, delegation to services, cancellation and consistent error mapping."
---

# API endpoint creation

Adapted from the ai-component-platform skill `api-controller-creation`. This project uses minimal APIs mapped by `app.MapAiComponentConfig("<route>")`, not controllers.

## Responsibilities

- The endpoint handles routing, the `Authorize` hook, binding the request contract, status codes, and turning the service result into a response contract. Nothing else.
- The `Authorize` hook runs first on every request; when it returns false, respond 403 (401 if unauthenticated) before reading the body or calling the LLM. There is no code path that skips it.
- Delegate the work (LLM call, validation, fix attempt) to an interface-backed service.
- Pass the request `CancellationToken` to every service call.
- When refactoring, keep the route, authorization, response shape and status codes unless the change is agreed.

## Contracts

- The request/response types implement the chat contract in `docs/design.md` exactly; change the doc, the server types and the web types together.
  - Request: `{ componentType, request, currentConfig }`.
  - Response: `{ config, summary }` or `{ notSupported: true, message }`.
- Names end in `Request` or `Response` (`ConfigChatRequest`, `ConfigChatResponse`). One type per file, file named after the type. `sealed record` with `init` properties.
- `currentConfig` / `config` are JSON objects (`JsonObject` / `JsonElement`), validated against the component's config schema, never bound to free-form types that could carry unknown fields through.
- System.Text.Json with camelCase.

## Validation and errors

- HTTP-level checks (body present, `request` not empty, length limit, known `componentType`) stay at the endpoint and return 400 with `ProblemDetails`.
- Config validation against the JSON Schema lives in the service, not the endpoint.
- "Not supported" is a normal 200 response with `notSupported: true`, not an error.
- LLM/downstream failures map to a 502/503 `ProblemDetails` with a plain message; technical details only in logs.

## Verification

- Add focused tests (`dotnet test`): authorize hook denies, bad request, success, not supported, invalid model output rejected after the fix attempt.
