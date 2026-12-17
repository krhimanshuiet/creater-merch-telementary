/**
 * Google Tag Manager (Client-Side GTM) Sandboxed JavaScript Custom Template
 * Purpose: Replaces fragile DOM-scraping Custom HTML tags by reading typed GA4
 *          dataLayer events, enforcing Google Consent Mode signals, and forwarding
 *          events to the 1P Telemetry Bridge (or legacy pixels during migration).
 *
 * Client GTM Sandbox Constraints:
 * - No global `window`, `document`, `fetch`, `localStorage`, or `eval`.
 * - Every capability is explicitly imported via `require(...)` and scoped in
 *   GTM's Permissions manifest.
 */

const copyFromDataLayer = require('copyFromDataLayer');
const copyFromWindow = require('copyFromWindow');
const callInWindow = require('callInWindow');
const isConsentGranted = require('isConsentGranted');
const sendPixel = require('sendPixel');
const logToConsole = require('logToConsole');
const JSON = require('JSON');

// 1. Enforce Google Consent Mode v2 before reading user identifiers or firing pixels.
const analyticsGranted = isConsentGranted('analytics_storage');
const adStorageGranted = isConsentGranted('ad_storage');

if (!analyticsGranted && !adStorageGranted) {
  logToConsole('[Client GTM Template] Blocked: analytics_storage and ad_storage are denied.');
  data.gtmOnSuccess();
  return;
}

// 2. Read durable application-state dataLayer properties (never CSS/DOM scraping).
const eventName = copyFromDataLayer('event');
const eventId = copyFromDataLayer('event_id');
const brandId = copyFromDataLayer('brand_id') || 'redbubble';
const ecommerce = copyFromDataLayer('ecommerce');

if (!eventName || !eventId) {
  logToConsole('[Client GTM Template] Aborted: missing typed event or event_id in dataLayer.');
  data.gtmOnFailure();
  return;
}

// 3. During migration, avoid double-firing if legacy client pixels are retired in favor of sGTM.
const migrationMode = copyFromWindow('__CM_PIXEL_MIGRATION_MODE__') || data.migrationMode || 'migrated_sgtm_cloud';

if (migrationMode === 'legacy_client_pixels' && adStorageGranted && data.legacyPixelEndpoint) {
  const value = ecommerce && ecommerce.value ? ecommerce.value : 0;
  const currency = ecommerce && ecommerce.currency ? ecommerce.currency : 'USD';
  const pixelUrl =
    data.legacyPixelEndpoint +
    '?ev=' +
    eventName +
    '&eid=' +
    eventId +
    '&v=' +
    value +
    '&curr=' +
    currency;
  sendPixel(
    pixelUrl,
    function () {
      logToConsole('[Client GTM Template] Legacy client pixel fired:', eventName, eventId);
      data.gtmOnSuccess();
    },
    function () {
      data.gtmOnFailure();
    },
  );
  return;
}

// 4. Target state: forward structured GA4 event metadata via 1P Telemetry bridge to sGTM.
const payload = {
  source: 'client_gtm_sandbox_template',
  brandId: brandId,
  eventName: eventName,
  eventId: eventId,
  consent: {
    analytics_storage: analyticsGranted ? 'granted' : 'denied',
    ad_storage: adStorageGranted ? 'granted' : 'denied',
  },
  ecommerce: ecommerce || null,
};

const forwarded = callInWindow('__cmGtmBridgeDispatch', JSON.stringify(payload));
logToConsole('[Client GTM Template] Routed typed event to 1P/sGTM bridge:', eventName, forwarded);
data.gtmOnSuccess();
