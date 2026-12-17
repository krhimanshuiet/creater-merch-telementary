import { type BrandConfig } from './brands';
import { type ConsentMode, type ConsentPreferences } from './consent';
import { type DataLayerLogEntry, type PixelMigrationMode, type TagInventoryItem } from './gtm';
import { type QueueStats } from './queue';
import { type BrandId, type ClickIdContext, type ConsentSnapshot, type TelemetryEventMap, type TelemetryEventName, type TrackEnvelope } from './schemas';
import { SafeStorage } from './storage';
import { type TransportResult } from './transport';
export declare const SDK_VERSION = "1.0.0";
export type InspectorEventStatus = 'queued_pre_consent' | 'queued_batch' | 'flushed' | 'dropped_consent_denied' | 'transport_failed';
export interface InspectorLogEntry {
    id: string;
    event: string;
    eventId: string;
    status: InspectorEventStatus;
    processingMs: number;
    deliveryMode: TrackEnvelope['meta']['deliveryMode'];
    queuedPreConsent: boolean;
    timestamp: string;
    envelope: TrackEnvelope;
}
export interface InspectorSnapshot {
    brand: BrandConfig;
    consent: ConsentSnapshot;
    queue: QueueStats;
    identity: {
        anonymousId: string | null;
        memoryAnonymousId: string;
        userId: string | null;
        hashedEmail?: string;
        externalIds: Array<{
            type: string;
            id: string;
        }>;
    };
    clickIds: ClickIdContext;
    cookies: Record<string, string>;
    recentEvents: InspectorLogEntry[];
    lastTransportResult?: TransportResult;
    gtm: {
        migrationMode: PixelMigrationMode;
        dataLayerHistory: DataLayerLogEntry[];
        tagInventory: TagInventoryItem[];
    };
}
export interface TelemetryClientOptions {
    brandId?: BrandId;
    consentMode?: ConsentMode;
    pixelMigrationMode?: PixelMigrationMode;
    maxBatchSize?: number;
    flushIntervalMs?: number;
    maxQueueSize?: number;
    fetchImpl?: typeof fetch;
    autoBindLifecycle?: boolean;
}
export interface TrackOptions {
    eventId?: string;
    requiresMarketing?: boolean;
    requiresAnalytics?: boolean;
    renderMode?: 'ssr' | 'spa';
}
type InspectorListener = (snapshot: InspectorSnapshot) => void;
/**
 * Core under-the-hood telemetry orchestrator implementing:
 * - Strict TypeScript/Zod typed data layer
 * - Multi-brand runtime config (Redbubble vs. TeePublic)
 * - Pre-consent buffering & Google Consent Mode v2 orchestration
 * - First-party click ID capture (_fbc / _fbp) & ID+ stitching
 * - Non-blocking batching & keepalive/sendBeacon unload flushing
 */
export declare class TelemetryClient {
    readonly storage: SafeStorage;
    private brandConfig;
    private consentManager;
    private identityManager;
    private queue;
    private transport;
    private pendingClickParams;
    private flushTimer;
    private isFlushing;
    private destroyed;
    private readonly maxBatchSize;
    private readonly flushIntervalMs;
    private readonly inspectorListeners;
    private recentEvents;
    private dataLayerHistory;
    private pixelMigrationMode;
    private lastTransportResult?;
    private teardownLifecycle?;
    constructor(options?: TelemetryClientOptions);
    private bindLifecycleListeners;
    setBrand(brandId: BrandId): void;
    getBrand(): BrandConfig;
    private syncMigrationWindowFlag;
    setPixelMigrationMode(mode: PixelMigrationMode): void;
    getPixelMigrationMode(): PixelMigrationMode;
    private recordConsentDataLayerEntry;
    private pushGa4ToDataLayer;
    captureClickIdsFromUrl(search: string): void;
    private syncFirstPartyMarketingCookiesIfAllowed;
    private buildClickIdContext;
    getConsent(): ConsentSnapshot;
    setConsentMode(mode: ConsentMode): ConsentSnapshot;
    updateConsent(preferences: ConsentPreferences): ConsentSnapshot;
    resetConsentForDemo(): ConsentSnapshot;
    identify(userId: string, traits?: Record<string, unknown>, rawEmail?: string): Promise<void>;
    alias(newUserId: string): void;
    page(payload: TelemetryEventMap['PageViewed'], options?: Omit<TrackOptions, 'renderMode'>): string;
    track<K extends TelemetryEventName>(event: K, payload: TelemetryEventMap[K], options?: TrackOptions): string;
    private enqueueInternal;
    private isRecordPermitted;
    private processPreConsentBuffer;
    private scheduleFlush;
    flush(options?: {
        preferBeacon?: boolean;
        syncUnload?: boolean;
    }): Promise<TransportResult | null>;
    /**
     * Formats an envelope into a RudderStack-compatible JSON payload for inspection & CAPI demos.
     */
    toRudderStackPayload(envelope: TrackEnvelope): Record<string, unknown>;
    private pushInspectorEntry;
    private updateInspectorStatus;
    getInspectorSnapshot(): InspectorSnapshot;
    subscribeInspector(listener: InspectorListener): () => void;
    private notifyInspector;
    destroy(): void;
}
export {};
//# sourceMappingURL=client.d.ts.map