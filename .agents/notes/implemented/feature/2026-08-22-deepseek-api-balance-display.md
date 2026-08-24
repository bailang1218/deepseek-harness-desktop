# Agent Note: DeepSeek API balance display

Status: implemented

English | [中文](2026-08-22-deepseek-api-balance-display.zh.md)

## Problem

The Models page could distinguish a configured API key and recognize an insufficient-balance model-call failure, but it could not answer the account question before a call failed. DeepSeek exposes a first-party balance endpoint, yet using it from the browser would disclose the stored credential, and treating every OpenAI-compatible gateway as DeepSeek would send that credential to an endpoint that owns no account relationship.

## Decision

The provider-neutral LLM seam exposes optional `LlmAdapter.providerBalance()` and validated `LlmRuntime.providerBalance()` results. Amounts remain decimal strings across the adapter, Host RPC, and browser state so billing precision is never routed through JavaScript `Number`. Adapters opt in per route; the default returns unsupported.

`@deepseek-ai/dsh-llm-deepseek` implements the capability only for route `deepseek-official` when its resolved chat base is the first-party `https://api.deepseek.com` host, accepting `/v1` as the equivalent official chat spelling. The adapter then resolves the route's credential and sends a fixed `GET https://api.deepseek.com/user/balance` request. Another route, a custom gateway, or any different host returns unsupported before credential resolution or network I/O.

The Host exposes the result as privileged `llm.balance`. Its response is a discriminated union: `{ supported: false }`, or `{ supported: true, isAvailable, balanceInfos }`, where each currency entry carries total, granted, and topped-up decimal strings. Provider failures become the credential-free `provider-balance-failed` RPC error. The loopback-only configuration-plane fence covers this read because it uses a stored credential and reveals account billing state.

The Models store requests the method only for a usable `deepseek-official` row. The query enriches the already-loaded provider/settings/credential join asynchronously; loading or failure never removes usable provider rows. The row renders total, granted, and topped-up values for every returned currency, preserves the provider's availability flag, and offers an explicit refresh action. Other providers never receive a balance request in this version.

## Security boundary

The browser never receives or supplies the API key for a balance read. Credential resolution remains in the DeepSeek adapter, after the first-party host check. A declared trusted LAN authority may read the model catalog but receives HTTP 403 for `llm.balance`, matching settings, credential, and other configuration-plane operations.

## Testing

Adapter tests pin the fixed official URL, bearer and attribution headers, lossless decimal mapping, malformed-response rejection, and the no-credential/no-fetch result for custom gateways and other routes. Runtime/Host tests pin supported and unsupported results; carrier tests pin the request and response schemas. Models-store and component tests pin official-route-only automatic loading, rendering, and refresh. Connection tests pin the loopback-only permission boundary.

## Alternatives considered

**Call DeepSeek from the browser.** This would either expose a stored credential to client code or require a second browser-owned credential store. The Host already owns credential resolution and provider transport, so the account call remains there.

**Query every compatible or configurable provider.** Chat protocol compatibility does not imply a compatible account endpoint or permission to send a credential there. Only the first-party DeepSeek route opts in; future providers need their own adapter implementation and security judgment.

**Show only insufficient-balance errors after a model call.** That remains useful failure handling but cannot answer the user's balance before work begins, cannot show granted versus topped-up funds, and spends a model request to discover account state.

## Consequences

Users with a configured official DeepSeek key can see and refresh exact CNY/USD account balances in Models without exposing the key to the browser. The capability is deliberately unavailable for custom DeepSeek-compatible gateways and all other providers, even when they happen to implement a similarly named endpoint. Each future provider must opt in at its adapter boundary and gains the same validated Host/UI path without weakening this first-party restriction.
