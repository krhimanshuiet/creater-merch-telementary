# CreatorMerch Telemetry Engine

A hands-on **Web Platform & Data Capture Telemetry Prototype** built around the Articore Group (Redbubble & TeePublic) instrumentation stack:

- **Typed TypeScript SDK (`@merch/telemetry-sdk`)**: Zod-validated commerce event schemas, multi-brand config adapters (`redbubble` SSR vs. `teepublic` SPA), ID+ identity stitching with SHA-256 PII normalization, and deterministic client/server deduplication keys (`event_id`, `_fbc`, `_fbp`).
- **Zero-Leak Consent Orchestrator**: Finite-state CMP bridge + Google Consent Mode v2 (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`), `navigator.globalPrivacyControl` (GPC) support, Basic vs. Advanced mode toggle, mid-session consent withdrawal cookie deletion, and a bounded pre-consent event queue solving CMP race conditions.
- **Core Web Vitals & Browser Runtime Reliability**: Non-blocking deferred processing yielding past Next Paint (`setTimeout(0)` task scheduling), shared `IntersectionObserver` batched product impressions, and reliable unload delivery on `visibilitychange` + `pagehide` (preserving `bfcache`, using `fetch(..., { keepalive: true })` and `navigator.sendBeacon`).
- **GTM & GA4 Tag Lab (`packages/telemetry-sdk/src/gtm.ts` & `gtm-templates/`)**:
  - Typed GA4 Ecommerce `dataLayer` bridge (`view_item_list`, `view_item`, `add_to_cart`, `begin_checkout`, `purchase` with `{ ecommerce: null }` reset) gated strictly behind consent.
  - **Client-Side GTM Sandboxed Template** ([`client-datalayer-bridge-tag.js`](./gtm-templates/client-datalayer-bridge-tag.js)) reading typed `dataLayer` properties without CSS/DOM scraping.
  - **Server-Side GTM (sGTM) Sandboxed Template** ([`capi-dedup-tag.js`](./gtm-templates/capi-dedup-tag.js)) executed **live** inside `/api/collect` via [`sgtm-runner.ts`](./apps/storefront/src/lib/sgtm-runner.ts), plus a Days 1–90 Tag Migration Audit (`Migrated: sGTM Cloud` vs `Legacy: Client Pixels`).
- **First-Party Collector Proxy & Server CAPI Deduplication (`apps/storefront`)**: Next.js App Router storefront with live **Under-the-Hood Telemetry DevTools Drawer** (6 tabs including **GTM & GA4**), first-party `/api/collect` proxy setting `HttpOnly` cookies (demonstrating Safari ITP mitigation), and `/api/checkout` webhook demonstrating client/server `event_id` deduplication.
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

Why Are We Doing This? (The Problem)

On marketplaces like Redbubble and TeePublic, marketing teams spend millions on Meta/Google ads and lifecycle emails. Those campaigns rely on accurate data about what shoppers view, add to cart, and buy.

When tracking is bolted onto React components the traditional way (pasting third-party pixels and GTM click scrapers), four expensive problems happen:

Broken Data & Double-Counted Revenue: A UI developer renames a CSS button class and "Add to Cart" tracking silently dies for weeks—or both the browser pixel and backend order webhook report the same order, making Meta Ads think revenue is 2× higher than reality.
Privacy / Legal Risk: If a shopper clicks a product before the cookie banner finishes loading, naive pixels fire before consent—violating GDPR/CCPA.
Slow Website = Lost Sales: Loading 10 marketing scripts in the shopper's browser makes mobile taps laggy (hurting Google Core Web Vitals and checkout conversion).
Ad-Blockers & Safari Blind Spots: 15–30% of browser pixels get blocked by ad-blockers or wiped early by Safari, blinding ad bidding algorithms.
What Do We Achieve After Doing This? (The Business Outcomes)
One Shared Tracking Standard Across Both Brands: Redbubble and TeePublic use one unified TypeScript tracking library, so analytics dashboards and data warehouses receive clean, consistent product/order data with zero typos.
Zero Compliance Leaks (Without Losing Early Clicks): Events triggered before the user answers the cookie banner are safely held in memory—never sent until consent is granted, and immediately dropped if declined.
Higher Ad Efficiency (ROAS): Sending events through our own server + matching browser and server purchases with a single ID recovers ad-blocker losses without double-counting orders.
Faster Storefront Speed: Retiring heavy browser pixels in favor of server-side routing keeps button clicks snappy (< 2ms overhead).
Automated Safety Net: Automated browser tests catch broken tracking in CI/CD before code ever reaches production.
