import type { TrackEnvelope } from './schemas';
export interface QueuedEventRecord {
    envelope: TrackEnvelope;
    requiresMarketing: boolean;
    requiresAnalytics: boolean;
}
export interface QueueStats {
    preConsentCount: number;
    readyCount: number;
    droppedCount: number;
    flushedCount: number;
}
/**
 * Yields to a new macrotask so UI updates and Next Paint complete before heavy
 * serialization or network dispatch, protecting Interaction to Next Paint (INP).
 */
export declare function yieldToNextTask(): Promise<void>;
/**
 * Bounded event buffer protecting memory and main-thread responsiveness.
 */
export declare class BoundedEventQueue {
    private readonly maxQueueSize;
    private preConsentQueue;
    private readyQueue;
    private droppedCount;
    private flushedCount;
    constructor(maxQueueSize?: number);
    enqueuePreConsent(record: QueuedEventRecord): void;
    enqueueReady(record: QueuedEventRecord): void;
    drainPreConsent(): QueuedEventRecord[];
    peekPreConsent(): QueuedEventRecord[];
    peekReady(): QueuedEventRecord[];
    takeReadyBatch(maxBatchSize: number): QueuedEventRecord[];
    drainAllReady(): QueuedEventRecord[];
    recordFlushed(count: number): void;
    clearAll(): void;
    getStats(): QueueStats;
}
//# sourceMappingURL=queue.d.ts.map