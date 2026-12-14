# AiReactDatePicker.Server container image

The [AiReactDatePicker.Server](../AiReactDatePicker.Server/README.md) handler as a container image, for backends that are not .NET: Node, Java, PHP, Python, Go, Ruby or anything else. You run it next to your app with your own LLM API key. It implements the same chat contract (`docs/design.md`), with the same validation, fix attempt and status codes as the NuGet package, because it is built from it.

The image, `ai-react-date-picker-server`, is a preview under the MIT licence, with the third-party notices in `/app`. It is not pushed to a registry yet; build it yourself as shown below. Not affiliated with react-datepicker or Meta.

## Build

From the repository root (the handler embeds the config schema from `schemas/`):

```bash
docker build -f server/src/AiReactDatePicker.Server.Container/Dockerfile -t ai-react-date-picker-server .
```

The image is based on Microsoft's ASP.NET Core 10 runtime image and runs as its non-root `app` user. It listens on port 8080 over plain HTTP; put it behind your own HTTPS reverse proxy or load balancer.

## Run

Keep the key and secret out of your shell history with an env file that is not in source control:

```bash
# ai-config.env
Llm__ApiKey=sk-ant-...
Auth__SignedToken__Secret=<at least 32 random bytes, e.g. from: openssl rand -base64 48>
Cors__AllowedOrigins=https://admin.example.com
```

```bash
docker run --rm -p 8080:8080 --env-file ai-config.env ai-react-date-picker-server
```

The chat route is then `POST http://localhost:8080/api/ai-config`.

## Settings

Every setting is an environment variable. `__` (two underscores) separates the parts of a name.

| Variable | Required | Meaning |
| --- | --- | --- |
| `Llm__ApiKey` | yes | Your Anthropic API key. Never logged and never sent to the browser. |
| `Llm__Provider` | no | `Anthropic` (the default and, for now, the only provider). |
| `Llm__Model` | no | The model. Default `claude-sonnet-5-5`. |
| `Route` | no | The chat route. Default `/api/ai-config`. |
| `Cors__AllowedOrigins` | no | Comma-separated browser origins that may call the route, such as `https://admin.example.com,https://staging-admin.example.com`. Scheme, host and port only; `*` is refused. Leave it empty when your reverse proxy serves the container under your app's own origin. |
| `Auth__...` | yes, one mode | See [Authorization](#authorization). |
| `AiComponentConfig__MaxRequestLength` | no | The longest request text, in characters. Default 500. |
| `AiComponentConfig__MaxFixAttempts` | no | How often invalid model output is sent back to be fixed. Default 1 (at most two model calls per request). |
| `AiComponentConfig__LlmTimeout` | no | How long one model call may take, as `hh:mm:ss`. Default `00:01:00`. |
| `AiComponentConfig__RequireToolCall` | no | `true` forces a tool call; only for models that accept it. Default `false`. |
| `RateLimit__PermitLimit` | no | Chat requests one caller may send in each window, from 1 to 10000. Default 20. See [Rate limiting](#rate-limiting). |
| `RateLimit__Window` | no | The window, as `hh:mm:ss`, from `00:00:01` to `01:00:00`. Default `00:01:00`. |

When a required setting is missing or invalid, the container does not start. It exits with a message that names the setting, for example `Llm__ApiKey is not set`.

## Authorization

The container cannot see your app's login, so every request must carry a bearer token that proves the caller may change component settings (and spend your API key). Set exactly one of the two modes below. **With neither, the container does not start**: there is no "allow everyone" mode.

A request without a valid token gets 401. In JWT mode, a valid token without the required claim gets 403. Both are checked before the request body is read.

### Mode 1: a JWT from your identity provider

For apps that already sign users in with an OpenID Connect provider (Auth0, Entra ID, Keycloak, Okta, Cognito and so on). The token is validated with ASP.NET Core's JWT bearer handler, using the signing keys from the provider's metadata.

| Variable | Meaning |
| --- | --- |
| `Auth__Jwt__Authority` | The provider's https URL, for example `https://login.example.com/realms/main`. Its metadata is read from `<authority>/.well-known/openid-configuration`. |
| `Auth__Jwt__Audience` | The audience (`aud`) the provider puts in tokens for this API. |
| `Auth__Jwt__RequiredClaim` | The claim that marks who may change settings, as named in the token: for example `roles`, `groups` or `scope`. |
| `Auth__Jwt__RequiredClaimValue` | The value that claim must have, for example `ai-config-admin`. A claim with several values (a JSON array, or space-separated like `scope`) matches when one of them is this value. |
| `Auth__Jwt__Issuer` | Optional: the expected `iss`, when it differs from the issuer in the metadata. |

The required claim is not optional: without it, every user of your identity provider could change your components.

### Mode 2: a short-lived token signed by your backend

For apps without an identity provider. Your backend, behind its own login, signs a short-lived token for an admin with a secret it shares with the container, and the page sends it with each chat request.

| Variable | Meaning |
| --- | --- |
| `Auth__SignedToken__Secret` | The shared secret, at least 32 bytes. Generate it with `openssl rand -base64 48`, keep it only in your backend and the container, and use it for nothing else. |
| `Auth__SignedToken__MaxLifetime` | The longest a token may live (`exp` minus `iat`), as `hh:mm:ss`. Default `00:05:00`; at most `01:00:00`. |

The token is a compact JWT signed with HS256 (HMAC-SHA256):

```
base64url(header) . base64url(payload) . base64url(HMAC-SHA256(secret, base64url(header) + "." + base64url(payload)))
```

- header: `{"alg":"HS256","typ":"JWT"}`
- payload, all required:
  - `sub`: who the token is for, such as your admin's user id
  - `aud`: exactly `ai-component-config`
  - `iat`: when it was made, in seconds since 1970 (UTC)
  - `exp`: when it expires, in seconds since 1970, at most `MaxLifetime` after `iat`

`base64url` is base64 with `-` and `_` instead of `+` and `/`, and no `=` padding. The container allows 30 seconds of clock difference. Any JWT library that supports HS256 makes the same token; the examples below need none.

Node:

```js
import { createHmac } from 'node:crypto'

const b64url = (text) => Buffer.from(text).toString('base64url')

// Call only for a signed-in admin, e.g. from GET /api/ai-config-token behind your login.
export function signAiConfigToken(userId, secret = process.env.AI_CONFIG_TOKEN_SECRET) {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = b64url(JSON.stringify({ sub: userId, aud: 'ai-component-config', iat: now, exp: now + 300 }))
  const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url')
  return `${header}.${payload}.${signature}`
}
```

Python:

```python
import base64, hashlib, hmac, json, os, time

def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

# Call only for a signed-in admin, e.g. from GET /api/ai-config-token behind your login.
def sign_ai_config_token(user_id: str) -> str:
    secret = os.environ["AI_CONFIG_TOKEN_SECRET"]
    now = int(time.time())
    header = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    payload = b64url(json.dumps({"sub": user_id, "aud": "ai-component-config", "iat": now, "exp": now + 300}).encode())
    signature = b64url(hmac.new(secret.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest())
    return f"{header}.{payload}.{signature}"
```

### Sending the token from the page

The chat component's `headers` option can be a function; it is called before every request, so a short-lived token is fetched fresh each time:

```tsx
<AiReactDatePicker
  mode="config"
  endpoint="https://ai-config.example.com/api/ai-config"
  headers={async () => {
    // Your own route, behind your login, that returns a token only for admins.
    const response = await fetch('/api/ai-config-token')
    return { Authorization: `Bearer ${await response.text()}` }
  }}
  config={config}
  onSave={save}
/>
```

When the container is on another origin than the page, add the page's origin to `Cors__AllowedOrigins`. Cookies are not sent to another origin and are not needed: the bearer token is the only proof.

## Rate limiting

Each caller may send `RateLimit__PermitLimit` chat requests (default 20) in each `RateLimit__Window` (default one minute). The caller is the token's `sub`, so one admin never uses up another's allowance; a request without a valid token counts against its connection's address instead, so a flood of anonymous requests is limited too. Behind a reverse proxy every request may come from the proxy's address, so anonymous requests then share one allowance (signed-in admins are not affected). Over the limit, the answer is `429` ProblemDetails with a `Retry-After` header; the chat shows it as "Something went wrong (HTTP 429)" with the server's explanation underneath.

Each request costs at most `MaxFixAttempts + 1` model calls. Also set a spend limit on your Anthropic workspace, and add a limit per address at your reverse proxy if you need one.

## Health check

`GET /health` answers `200 Healthy` while the app is running. It needs no token, is not rate limited and never calls the model, so orchestrators (Kubernetes, Azure Container Apps, ECS) can use it as a liveness probe on port 8080. The image has no Docker `HEALTHCHECK`, because the base image has no `curl`; let your orchestrator probe the endpoint.

## What is logged

Request outcomes and errors, as for the NuGet package. The API key, the shared secret and tokens are never logged; a refused token is logged by reason only (for example, expired).
