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

```mermaid
flowchart LR
    U["1. Shopper Action\n(Clicks Add to Cart / Checkout)"] -->|"Typed React callback\n(No CSS scraping)"| SDK["2. @merch/telemetry-sdk\n(Zod Schema + Consent Gate)"]
    SDK -->|"If CMP not answered yet"| Q1["preConsentQueue\n(Memory Buffer, max 100)\n0 Network Calls / 0 Cookies"]
    SDK -->|"If Consent Granted"| Q2["readyQueue + GA4 dataLayer\n(Clears ecommerce:null,\nBatch max 5 / 1.2s)"]
    Q1 -->|"User clicks Accept All"| Q2
    Q2 -->|"setTimeout(0) yields past paint\n(Protects INP < 2ms)"| TR["3. Transport Layer\n(fetch keepalive OR\nsendBeacon on tab exit)"]
    TR -->|"POST /api/collect\n(1st-Party Proxy)"| PXY["4. Next.js Edge / Collector\n(Sets HttpOnly cookies\nfor Safari ITP)"]
    PXY -->|"Runs real sGTM template\nin Node vm"| SGTM["5a. sGTM Sandbox\n(capi-dedup-tag.js)"]
    PXY -->|"Stores browser event\nwith event_id"| CAPI["5b. Mock RudderStack &\nCAPI Deduplicator"]
    CHK["POST /api/checkout\n(Server Order Webhook\nwith SAME event_id)"] -->|"Matches browser event_id"| CAPI
```
