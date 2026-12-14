---
name: new-service-creation
description: "Use when creating or changing services in server/ of ai-date-picker (the config chat service, config validator, schema provider). Interface-backed services, request records for more than three parameters, cancellation tokens last, and no dependency on HTTP contracts."
---

# New service creation

Adapted from the ai-component-platform skill of the same name. Applies to service classes in the server handler.

## Structure

- Each service has an interface (`IConfigChatService` / `ConfigChatService`) registered in DI by `AddAiComponentConfig`.
- Error handling follows `service-return-error-handling`; business-rule style follows `services-business-logic`.
- The LLM is reached only through the customer's `IChatClient`, so the customer chooses the model and holds the key; services never construct a provider client or read an API key.

## Method parameters

- More than three inputs: group them in a named `sealed record` (e.g. `ConfigChangeCommand`).
- `CancellationToken` is a separate last parameter, never inside the record.
- Service records never depend on the endpoint's `Request`/`Response` types.
- Small operations within the limit don't need a record.

## Testing

- Services are tested with a fake `IChatClient`; no real LLM call in tests.
