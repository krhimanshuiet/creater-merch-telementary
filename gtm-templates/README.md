# GTM Sandboxed JavaScript Custom Template

[`capi-dedup-tag.js`](./capi-dedup-tag.js) implements a production-style **Server-Side Google Tag Manager (sGTM)** Meta CAPI Custom Template following GTM's strict sandboxed execution model.

## Key Engineering Controls
1. **No Raw Global Access:** No `window`, `document`, `fetch`, or `eval`. Every capability is imported via `require(...)` (`getAllEventData`, `sendHttpRequest`, `getCookieValues`, `setCookie`, `sha256Sync`, `makeInteger`, `getTimestampMillis`).
2. **Hard Consent Gate:** Aborts cleanly before reading cookies or firing outbound HTTP requests unless `x-consent-ad-storage === 'granted'`.
3. **ITP Cookie Refresh:** Re-sets `_fbc` as an `HttpOnly; Secure; SameSite=Lax` first-party cookie from the sGTM host.
4. **CAPI Schema Accuracy:** Converts `event_time` from milliseconds to **seconds** (Meta CAPI spec) and normalizes (`trim().toLowerCase()`) + SHA-256 hashes email before sending.
5. **Unit Tested in Sandbox VM:** [`capi-dedup-tag.test.ts`](./capi-dedup-tag.test.ts) executes the template inside a clean `node:vm` context with zero DOM globals.
