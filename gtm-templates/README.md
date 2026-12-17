# GTM Sandboxed JavaScript Custom Templates

This directory contains **both Client-Side and Server-Side GTM Sandboxed JS Custom Templates** demonstrating version-controlled, peer-reviewable, unit-tested GTM engineering:

1. **Client-Side GTM Template ([`client-datalayer-bridge-tag.js`](./client-datalayer-bridge-tag.js))**
   - Uses Client GTM sandboxed APIs (`copyFromDataLayer`, `copyFromWindow`, `callInWindow`, `isConsentGranted`, `sendPixel`, `logToConsole`).
   - Eliminates fragile DOM scraping by reading typed GA4 `dataLayer` properties (`event`, `event_id`, `ecommerce`).
   - Respects Google Consent Mode v2 and enforces client-pixel decommissioning when running in `migrated_sgtm_cloud` mode.
   - Unit tested in [`client-datalayer-bridge-tag.test.ts`](./client-datalayer-bridge-tag.test.ts).

2. **Server-Side GTM (sGTM) Template ([`capi-dedup-tag.js`](./capi-dedup-tag.js))**
   - Uses sGTM sandboxed APIs (`getAllEventData`, `sendHttpRequest`, `getCookieValues`, `setCookie`, `sha256Sync`, `makeInteger`, `getTimestampMillis`).
   - Enforces `x-consent-ad-storage === 'granted'`, refreshes `_fbc` as an `HttpOnly; Secure; SameSite=Lax` 1P cookie (ITP mitigation), converts `event_time` to seconds, and SHA-256 hashes PII before calling Meta CAPI.
   - Executed live by `/api/collect` inside [`sgtm-runner.ts`](../apps/storefront/src/lib/sgtm-runner.ts) and unit tested in [`capi-dedup-tag.test.ts`](./capi-dedup-tag.test.ts).
