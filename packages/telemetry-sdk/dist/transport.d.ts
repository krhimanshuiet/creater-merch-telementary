import type { TrackEnvelope } from './schemas';
export type DeliveryTransportMode = 'keepalive' | 'sendBeacon';
export interface TransportResult {
    ok: boolean;
    status?: number;
    transportUsed: DeliveryTransportMode;
    chunksSent: number;
    bytesSent: number;
}
/**
 * Splits a batch recursively if JSON payload approaches the 64 KiB keepalive / sendBeacon cap.
 */
export declare function chunkBatchByByteLimit(batch: TrackEnvelope[], sentAt: string, maxBytes?: number): TrackEnvelope[][];
export declare class TelemetryTransport {
    private readonly fetchImpl?;
    constructor(fetchImpl?: typeof fetch | undefined);
    sendBatch(endpoint: string, batch: TrackEnvelope[], options?: {
        preferBeacon?: boolean;
    }): Promise<TransportResult>;
    private sendWithKeepaliveFetch;
}
//# sourceMappingURL=transport.d.ts.map