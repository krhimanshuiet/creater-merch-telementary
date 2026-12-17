import type { CollectBatchRequest, TrackEnvelope } from './schemas';

export type DeliveryTransportMode = 'keepalive' | 'sendBeacon';

export interface TransportResult {
  ok: boolean;
  status?: number;
  transportUsed: DeliveryTransportMode;
  chunksSent: number;
  bytesSent: number;
}

const SAFE_KEEPALIVE_BYTE_LIMIT = 60_000;

function getByteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Splits a batch recursively if JSON payload approaches the 64 KiB keepalive / sendBeacon cap.
 */
export function chunkBatchByByteLimit(
  batch: TrackEnvelope[],
  sentAt: string,
  maxBytes: number = SAFE_KEEPALIVE_BYTE_LIMIT,
): TrackEnvelope[][] {
  if (batch.length === 0) return [];
  const fullPayload = JSON.stringify({ sentAt, batch } satisfies CollectBatchRequest);
  if (getByteSize(fullPayload) <= maxBytes || batch.length === 1) {
    return [batch];
  }

  const mid = Math.ceil(batch.length / 2);
  return [
    ...chunkBatchByByteLimit(batch.slice(0, mid), sentAt, maxBytes),
    ...chunkBatchByByteLimit(batch.slice(mid), sentAt, maxBytes),
  ];
}

export class TelemetryTransport {
  constructor(private readonly fetchImpl?: typeof fetch) {}

  async sendBatch(
    endpoint: string,
    batch: TrackEnvelope[],
    options: { preferBeacon?: boolean } = {},
  ): Promise<TransportResult> {
    if (batch.length === 0) {
      return {
        ok: true,
        transportUsed: options.preferBeacon ? 'sendBeacon' : 'keepalive',
        chunksSent: 0,
        bytesSent: 0,
      };
    }

    const sentAt = new Date().toISOString();
    const chunks = chunkBatchByByteLimit(batch, sentAt);
    let totalBytes = 0;
    let allOk = true;
    let lastStatus: number | undefined;
    let transportUsed: DeliveryTransportMode = options.preferBeacon
      ? 'sendBeacon'
      : 'keepalive';

    for (const chunk of chunks) {
      const body = JSON.stringify({ sentAt, batch: chunk } satisfies CollectBatchRequest);
      totalBytes += getByteSize(body);

      if (
        options.preferBeacon &&
        typeof navigator !== 'undefined' &&
        typeof navigator.sendBeacon === 'function'
      ) {
        const blob = new Blob([body], { type: 'application/json' });
        const queued = navigator.sendBeacon(endpoint, blob);
        transportUsed = 'sendBeacon';
        if (!queued) {
          // Fallback to keepalive fetch if beacon queue rejected payload.
          const fallbackRes = await this.sendWithKeepaliveFetch(endpoint, body);
          allOk = allOk && fallbackRes.ok;
          lastStatus = fallbackRes.status;
          transportUsed = 'keepalive';
        }
      } else {
        const res = await this.sendWithKeepaliveFetch(endpoint, body);
        allOk = allOk && res.ok;
        lastStatus = res.status;
        transportUsed = 'keepalive';
      }
    }

    return {
      ok: allOk,
      status: lastStatus,
      transportUsed,
      chunksSent: chunks.length,
      bytesSent: totalBytes,
    };
  }

  private async sendWithKeepaliveFetch(
    endpoint: string,
    body: string,
  ): Promise<{ ok: boolean; status?: number }> {
    const fetcher =
      this.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : undefined);

    if (!fetcher) {
      return { ok: false };
    }

    const maxAttempts = 2;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const res = await fetcher(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
          credentials: 'same-origin',
        });

        if (res.ok) {
          return { ok: true, status: res.status };
        }
        // Do not retry 4xx schema/client rejections.
        if (res.status >= 400 && res.status < 500) {
          return { ok: false, status: res.status };
        }
      } catch {
        // Retry once on transient network errors unless final attempt.
      }
    }

    return { ok: false };
  }
}
