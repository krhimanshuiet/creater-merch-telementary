import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import type { TrackEnvelope } from '@merch/telemetry-sdk';

export interface SgtmExecutionRecord {
  id: string;
  eventId: string;
  brandId: string;
  sourceEventName: string;
  capiEventName: string;
  templateName: 'capi-dedup-tag.js';
  outcome: 'dispatched' | 'blocked_by_consent' | 'failed';
  adStorageConsent: 'granted' | 'denied';
  logs: string[];
  refreshedCookies: Array<{ name: string; value: string; options: Record<string, unknown> }>;
  capiPayload: Record<string, unknown> | null;
  executedAt: string;
}

const CAPI_EVENT_MAP: Record<string, string> = {
  ProductViewed: 'ViewContent',
  AddedToCart: 'AddToCart',
  CheckoutStarted: 'InitiateCheckout',
  PurchaseCompleted: 'Purchase',
};

let cachedTemplateSource: string | null = null;

function loadSgtmTemplateSource(): string {
  if (cachedTemplateSource) return cachedTemplateSource;

  const candidates = [
    path.resolve(process.cwd(), 'gtm-templates/capi-dedup-tag.js'),
    path.resolve(process.cwd(), '../gtm-templates/capi-dedup-tag.js'),
    path.resolve(process.cwd(), '../../gtm-templates/capi-dedup-tag.js'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      cachedTemplateSource = fs.readFileSync(candidate, 'utf8');
      return cachedTemplateSource;
    }
  }

  throw new Error('Could not locate gtm-templates/capi-dedup-tag.js for live sGTM execution');
}

export function shouldExecuteSgtmTemplate(eventName: string): boolean {
  return eventName in CAPI_EVENT_MAP;
}

/**
 * Executes the real `gtm-templates/capi-dedup-tag.js` inside a strict Node `vm` sandbox
 * (with zero window/document/fetch globals) against an incoming /api/collect event.
 */
export function runSgtmCapiTemplate(
  envelope: TrackEnvelope,
  meta: { clientIp: string; userAgent: string },
): SgtmExecutionRecord {
  const templateSource = loadSgtmTemplateSource();
  const capiEventName = CAPI_EVENT_MAP[envelope.event] ?? envelope.event;
  const adStorageConsent =
    envelope.context.consent.marketing && !envelope.context.consent.gpcApplied
      ? 'granted'
      : 'denied';

  const logs: string[] = [];
  const refreshedCookies: Array<{ name: string; value: string; options: Record<string, unknown> }> =
    [];
  let capturedPayload: Record<string, unknown> | null = null;
  let outcome: SgtmExecutionRecord['outcome'] = 'failed';

  const props = envelope.properties as Record<string, unknown>;
  const value = Number(props.revenue ?? props.cartValue ?? props.price ?? 0);
  const currency = typeof props.currency === 'string' ? props.currency : 'USD';
  const transactionId = typeof props.orderId === 'string' ? props.orderId : undefined;

  const eventData: Record<string, unknown> = {
    'x-consent-ad-storage': adStorageConsent,
    event_name: capiEventName,
    event_id: envelope.eventId,
    transaction_id: transactionId,
    value,
    currency,
    ip_override: meta.clientIp,
    user_agent: meta.userAgent,
    page_location: envelope.context.page.url,
    fbp: envelope.context.clickIds.fbp,
    fbc: envelope.context.clickIds.fbc,
    external_id: envelope.userId ?? envelope.anonymousId ?? undefined,
  };

  const apiMap: Record<string, unknown> = {
    getAllEventData: () => eventData,
    getCookieValues: (name: string) => {
      if (name === '_fbp' && envelope.context.clickIds.fbp) {
        return [envelope.context.clickIds.fbp];
      }
      if (name === '_fbc' && envelope.context.clickIds.fbc) {
        return [envelope.context.clickIds.fbc];
      }
      return [];
    },
    setCookie: (name: string, val: string, opts: Record<string, unknown>) => {
      refreshedCookies.push({ name, value: val, options: opts });
    },
    sendHttpRequest: (
      _url: string,
      callback: (statusCode: number, headers: Record<string, string>, body: string) => void,
      _opts: Record<string, unknown>,
      body: string,
    ) => {
      try {
        capturedPayload = JSON.parse(body) as Record<string, unknown>;
      } catch {
        capturedPayload = { raw: body };
      }
      callback(200, {}, '{"events_received":1,"simulated":true}');
    },
    sha256Sync: (val: string) => createHash('sha256').update(val).digest('hex'),
    logToConsole: (...args: unknown[]) => {
      logs.push(args.map((a) => String(a)).join(' '));
    },
    getTimestampMillis: () => envelope.clientTimestampMs || Date.now(),
    makeInteger: (num: number) => Math.floor(num),
    JSON,
  };

  const sandboxGlobals = {
    require: (moduleName: string) => {
      if (!(moduleName in apiMap)) {
        throw new Error(`sGTM Sandbox error: unauthorized require('${moduleName}')`);
      }
      return apiMap[moduleName];
    },
    data: {
      pixelId: 'rb_tp_meta_pixel_sim',
      accessToken: 'sgtm_demo_token',
      capiEndpoint: 'https://graph.facebook.com/v20.0/sim/events',
      refreshFirstPartyCookies: true,
      gtmOnSuccess: () => {
        outcome = adStorageConsent === 'granted' && capturedPayload ? 'dispatched' : 'blocked_by_consent';
      },
      gtmOnFailure: () => {
        outcome = 'failed';
      },
    },
  };

  try {
    vm.runInNewContext(`(function() {\n${templateSource}\n})()`, sandboxGlobals);
  } catch (err) {
    outcome = 'failed';
    logs.push(err instanceof Error ? err.message : String(err));
  }

  return {
    id: `sgtm_${envelope.eventId}_${Date.now()}`,
    eventId: envelope.eventId,
    brandId: envelope.brandId,
    sourceEventName: envelope.event,
    capiEventName,
    templateName: 'capi-dedup-tag.js',
    outcome,
    adStorageConsent,
    logs,
    refreshedCookies,
    capiPayload: capturedPayload,
    executedAt: new Date().toISOString(),
  };
}
