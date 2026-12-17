/**
 * Google Tag Manager (Server-Side GTM) Sandboxed JavaScript Custom Template
 * Purpose: Routes consent-verified commerce events to Meta Conversions API (CAPI)
 *          with deterministic event_id deduplication and PII SHA-256 normalization.
 *
 * Sandbox Constraints:
 * - No global `window`, `document`, `fetch`, or `eval`.
 * - Every capability is explicitly imported via `require(...)` and declared
 *   in the template's Permissions manifest.
 */

const getAllEventData = require('getAllEventData');
const getCookieValues = require('getCookieValues');
const setCookie = require('setCookie');
const sendHttpRequest = require('sendHttpRequest');
const sha256Sync = require('sha256Sync');
const logToConsole = require('logToConsole');
const getTimestampMillis = require('getTimestampMillis');
const makeInteger = require('makeInteger');
const JSON = require('JSON');

// `data` is injected by GTM runtime from template fields (e.g. pixelId, accessToken, endpointUrl).
const eventData = getAllEventData();

const adStorageConsent = eventData['x-consent-ad-storage'];
if (adStorageConsent !== 'granted') {
  logToConsole('[sGTM CAPI Template] Blocked: ad_storage consent is not granted.');
  data.gtmOnSuccess();
  return;
}

const eventName = eventData.event_name;
const eventId = eventData.event_id;

if (!eventName || !eventId) {
  logToConsole('[sGTM CAPI Template] Aborted: missing event_name or deterministic event_id.');
  data.gtmOnFailure();
  return;
}

// Read or preserve first-party _fbp and _fbc cookies from incoming HTTP request.
const fbpValues = getCookieValues('_fbp');
const fbcValues = getCookieValues('_fbc');
const fbp = fbpValues && fbpValues.length > 0 ? fbpValues[0] : eventData.fbp;
const fbc = fbcValues && fbcValues.length > 0 ? fbcValues[0] : eventData.fbc;

// Refresh _fbc as a first-party HttpOnly cookie on the sGTM subdomain to mitigate Safari ITP.
if (fbc && data.refreshFirstPartyCookies) {
  setCookie('_fbc', fbc, {
    domain: 'auto',
    path: '/',
    'max-age': 7776000, // 90 days
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
  });
}

// Normalize and SHA-256 hash email if present and not already hashed.
const userData = {
  client_ip_address: eventData.ip_override,
  client_user_agent: eventData.user_agent,
};

if (fbp) userData.fbp = fbp;
if (fbc) userData.fbc = fbc;

if (eventData.user_email) {
  const normalizedEmail = eventData.user_email.trim().toLowerCase();
  userData.em = [sha256Sync(normalizedEmail, { outputEncoding: 'hex' })];
}

if (eventData.external_id) {
  userData.external_id = [sha256Sync(eventData.external_id.trim(), { outputEncoding: 'hex' })];
}

const nowMs = getTimestampMillis();
const eventTimeSeconds = makeInteger(nowMs / 1000);

const capiPayload = {
  data: [
    {
      event_name: eventName,
      event_time: eventTimeSeconds,
      event_id: eventId,
      action_source: 'website',
      event_source_url: eventData.page_location,
      user_data: userData,
      custom_data: {
        currency: eventData.currency || 'USD',
        value: eventData.value || 0,
        order_id: eventData.transaction_id,
      },
    },
  ],
};

const endpoint =
  data.capiEndpoint ||
  'https://graph.facebook.com/v20.0/' + data.pixelId + '/events?access_token=' + data.accessToken;

sendHttpRequest(
  endpoint,
  (statusCode, headers, body) => {
    if (statusCode >= 200 && statusCode < 300) {
      logToConsole('[sGTM CAPI Template] Dispatched deduplicated event:', eventName, eventId);
      data.gtmOnSuccess();
    } else {
      logToConsole('[sGTM CAPI Template] Upstream error:', statusCode, body);
      data.gtmOnFailure();
    }
  },
  {
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    timeout: 3000,
  },
  JSON.stringify(capiPayload),
);
