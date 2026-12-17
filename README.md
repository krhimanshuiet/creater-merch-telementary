# CreatorMerch Telemetry Engine

A hands-on **Web Platform & Data Capture Telemetry Prototype** built around the Articore Group (Redbubble & TeePublic) instrumentation stack:

- **Typed TypeScript SDK (`@merch/telemetry-sdk`)**: Zod-validated commerce event schemas, multi-brand config adapters (`redbubble` SSR vs. `teepublic` SPA), ID+ identity stitching with SHA-256 PII normalization, and deterministic client/server deduplication keys (`event_id`, `_fbc`, `_fbp`).
- **Zero-Leak Consent Orchestrator**: Finite-state CMP bridge + Google Consent Mode v2 (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`), `navigator.globalPrivacyControl` (GPC) support, Basic vs. Advanced mode toggle, mid-session consent withdrawal cookie deletion, and a bounded pre-consent event queue solving CMP race conditions.
- **Core Web Vitals & Browser Runtime Reliability**: Non-blocking deferred processing yielding past Next Paint (`setTimeout(0)` task scheduling), shared `IntersectionObserver` batched product impressions, and reliable unload delivery on `visibilitychange` + `pagehide` (preserving `bfcache`, using `fetch(..., { keepalive: true })` and `navigator.sendBeacon`).
- **First-Party Collector Proxy & Server CAPI Deduplication (`apps/storefront`)**: Next.js App Router storefront with live **Under-the-Hood Telemetry DevTools Drawer**, first-party `/api/collect` proxy setting `HttpOnly` cookies (demonstrating Safari ITP mitigation), and `/api/checkout` webhook demonstrating client/server `event_id` deduplication.
- **sGTM Sandboxed JS Custom Template (`gtm-templates/`)**: Production-style Server-Side GTM CAPI template tested inside a strict `node:vm` sandbox.
- **Playwright Network QA Suite (`tests/telemetry.spec.ts`)**: Automated assertions for pre-consent silence, slow-CMP race-condition ordering, consent withdrawal, client/server CAPI parity, and unload delivery.

## Quick Start

```bash
npm install
npm test            # Runs SDK unit tests + sGTM sandboxed template tests (Vitest)
npm run typecheck   # Typechecks SDK + Next.js storefront
npm run build       # Production build of SDK + Next.js storefront
npm run dev         # Starts storefront + Live Telemetry Inspector on http://localhost:3000
npm run test:e2e    # Runs Playwright automated telemetry network QA suite
```

## 3-Minute Demo Flow

1. Open `http://localhost:3000/?slowCmp=1&fbclid=IwAR_DemoClick_CaseSensitive` with Chrome DevTools **Network** tab filtered to `/api/collect`.
2. Notice the **CMP Initializing** pill while the banner hasn't popped up yet. Click **+ Add to Cart** immediately -> observe **0 requests** fired and events queued safely in the Inspector (`Pre-Consent Queue`).
3. Click **Accept All** -> observe a single batched `keepalive` POST to `/api/collect` with `PageViewed` and `AddedToCart` in chronological order, plus `_fbp`, `_fbc`, and `HttpOnly` `_cm_1p_sid` / `_cm_1p_fbc` cookies.
4. Open a Product Detail Page -> compare **Add to Cart (Typed SDK)** (`< 2ms`) vs. **Simulate Legacy Blocking Pixel (INP Spike)** (`> 50ms`) in the **INP & Long Tasks** tab.
5. Proceed to `/checkout` -> click **Complete Order** -> inspect the **Server CAPI Dedup** tab showing `DEDUPLICATED` where Browser SDK and Server Webhook matched on `event_id`.
