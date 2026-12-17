import type { TrackEnvelope } from '@merch/telemetry-sdk';
import type { SgtmExecutionRecord } from './sgtm-runner';

export type DedupStatus =
  | 'DEDUPLICATED'
  | 'BROWSER_ONLY'
  | 'SERVER_ONLY'
  | 'BLOCKED_BY_CONSENT';

export interface CapiRecord {
  eventId: string;
  eventName: string;
  brandId: string;
  browserReceivedAt?: string;
  serverReceivedAt?: string;
  browserPayload?: TrackEnvelope;
  serverPayload?: Record<string, unknown>;
  dedupStatus: DedupStatus;
  metaCapiAction: string;
  clientIp?: string;
  userAgent?: string;
  firstPartyCookieSet: boolean;
}

interface GlobalCapiState {
  records: Map<string, CapiRecord>;
  sgtmExecutions: SgtmExecutionRecord[];
  totalRequestsReceived: number;
  lastUpdatedAt: string;
}

const globalForCapi = globalThis as typeof globalThis & {
  __CM_CAPI_STATE__?: GlobalCapiState;
};

function getState(): GlobalCapiState {
  if (!globalForCapi.__CM_CAPI_STATE__) {
    globalForCapi.__CM_CAPI_STATE__ = {
      records: new Map<string, CapiRecord>(),
      sgtmExecutions: [],
      totalRequestsReceived: 0,
      lastUpdatedAt: new Date().toISOString(),
    };
  }
  return globalForCapi.__CM_CAPI_STATE__;
}

function resolveDedupStatus(record: Partial<CapiRecord>): DedupStatus {
  if (record.browserPayload) {
    const consent = record.browserPayload.context.consent;
    if (!consent.marketing && consent.mode === 'basic') {
      return record.serverPayload ? 'SERVER_ONLY' : 'BLOCKED_BY_CONSENT';
    }
  }
  if (record.browserPayload && record.serverPayload) {
    return 'DEDUPLICATED';
  }
  if (record.serverPayload) {
    return 'SERVER_ONLY';
  }
  return 'BROWSER_ONLY';
}

export function recordBrowserTelemetry(
  envelope: TrackEnvelope,
  meta: { clientIp: string; userAgent: string; firstPartyCookieSet: boolean },
): CapiRecord {
  const state = getState();
  state.totalRequestsReceived += 1;
  state.lastUpdatedAt = new Date().toISOString();

  const existing = state.records.get(envelope.eventId);
  const consent = envelope.context.consent;
  const marketingAllowed = consent.marketing;

  const updated: CapiRecord = {
    eventId: envelope.eventId,
    eventName: envelope.event,
    brandId: envelope.brandId,
    browserReceivedAt: new Date().toISOString(),
    serverReceivedAt: existing?.serverReceivedAt,
    browserPayload: envelope,
    serverPayload: existing?.serverPayload,
    clientIp: meta.clientIp,
    userAgent: meta.userAgent,
    firstPartyCookieSet: meta.firstPartyCookieSet,
    dedupStatus: 'BROWSER_ONLY',
    metaCapiAction: marketingAllowed
      ? 'Forwarded to Meta CAPI + GA4'
      : consent.analytics
        ? 'Analytics-only (GA4); Meta CAPI suppressed'
        : 'Cookieless ping only (GCMv2 Advanced)',
  };

  updated.dedupStatus = resolveDedupStatus(updated);
  if (updated.dedupStatus === 'DEDUPLICATED') {
    updated.metaCapiAction =
      'Matched Browser + Server on event_id -> Deduplicated (1 conversion counted)';
  }

  state.records.set(envelope.eventId, updated);
  return updated;
}

export function recordServerCapiPurchase(params: {
  eventId: string;
  brandId: string;
  orderId: string;
  revenue: number;
  currency: string;
  hashedEmail?: string;
  fbc?: string;
  fbp?: string;
  clientIp: string;
  userAgent: string;
}): CapiRecord {
  const state = getState();
  state.lastUpdatedAt = new Date().toISOString();

  const existing = state.records.get(params.eventId);
  const serverEventTimeSeconds = Math.floor(Date.now() / 1000);

  const serverPayload = {
    event_name: 'PurchaseCompleted',
    event_time: serverEventTimeSeconds,
    event_id: params.eventId,
    action_source: 'website',
    user_data: {
      client_ip_address: params.clientIp,
      client_user_agent: params.userAgent,
      ...(params.hashedEmail ? { em: [params.hashedEmail] } : {}),
      ...(params.fbc ? { fbc: params.fbc } : {}),
      ...(params.fbp ? { fbp: params.fbp } : {}),
    },
    custom_data: {
      currency: params.currency,
      value: params.revenue,
      order_id: params.orderId,
    },
  };

  const updated: CapiRecord = {
    eventId: params.eventId,
    eventName: 'PurchaseCompleted',
    brandId: params.brandId,
    browserReceivedAt: existing?.browserReceivedAt,
    serverReceivedAt: new Date().toISOString(),
    browserPayload: existing?.browserPayload,
    serverPayload,
    clientIp: params.clientIp,
    userAgent: params.userAgent,
    firstPartyCookieSet: existing?.firstPartyCookieSet ?? false,
    dedupStatus: 'SERVER_ONLY',
    metaCapiAction: 'Server Webhook received; awaiting browser event_id match',
  };

  updated.dedupStatus = resolveDedupStatus(updated);
  if (updated.dedupStatus === 'DEDUPLICATED') {
    updated.metaCapiAction =
      'Matched Browser + Server on event_id -> Deduplicated (1 conversion counted)';
  }

  state.records.set(params.eventId, updated);
  return updated;
}

export function recordSgtmExecution(execution: SgtmExecutionRecord): void {
  const state = getState();
  state.sgtmExecutions = [execution, ...state.sgtmExecutions].slice(0, 40);
}

export function getCapiStatusSnapshot() {
  const state = getState();
  const records = Array.from(state.records.values()).reverse();
  const deduplicatedCount = records.filter((r) => r.dedupStatus === 'DEDUPLICATED').length;

  return {
    totalRequestsReceived: state.totalRequestsReceived,
    totalEventsTracked: records.length,
    deduplicatedCount,
    lastUpdatedAt: state.lastUpdatedAt,
    records,
    sgtmExecutions: [...state.sgtmExecutions],
  };
}

export function resetCapiStore() {
  const state = getState();
  state.records.clear();
  state.sgtmExecutions = [];
  state.totalRequestsReceived = 0;
  state.lastUpdatedAt = new Date().toISOString();
}
