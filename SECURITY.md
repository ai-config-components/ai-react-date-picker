# Security policy

## Reporting a vulnerability

Please don't open a public issue for a security problem. Report it privately through GitHub: on the repository's **Security** tab, choose **Report a vulnerability**. Include what you found, how to reproduce it, and which package and version it affects.

You'll get an answer within a week. Once a fix is ready, it is released and the advisory is published, with credit to you if you want it.

## Supported versions

The project is a preview (`0.x`). Only the latest version of each package gets security fixes:

- the npm package `ai-react-date-picker`
- the NuGet packages `AiReactDatePicker.Server` and `AiReactDatePicker.Server.EntityFrameworkCore`
- the server container image

## What is in scope

- The server handler: the chat endpoint, the storage endpoints and the `Authorize` hook that guards them, validation of the model's answer against the schema, and the container image's settings.
- The npm package: validation of configs before they are applied, and anything that could let a config run code in the browser.

Out of scope: the model's own behaviour, the host application's authentication (the handler calls the host's hook and trusts its answer), and vulnerabilities in dependencies that are already reported upstream. Dependabot alerts cover those.

## Design rules that limit the impact

- The AI only produces a settings object. It never writes code, and every setting is checked against a JSON Schema before it is applied.
- API keys stay on the server. The browser never holds one, and the public demo site's chat is scripted for that reason.
- Every server endpoint runs behind the host's `Authorize` hook; the handler doesn't start without one.
