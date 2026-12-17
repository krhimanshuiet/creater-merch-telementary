/**
 * Yields to a new macrotask so UI updates and Next Paint complete before heavy
 * serialization or network dispatch, protecting Interaction to Next Paint (INP).
 */
export function yieldToNextTask() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}
/**
 * Bounded event buffer protecting memory and main-thread responsiveness.
 */
export class BoundedEventQueue {
    maxQueueSize;
    preConsentQueue = [];
    readyQueue = [];
    droppedCount = 0;
    flushedCount = 0;
    constructor(maxQueueSize = 100) {
        this.maxQueueSize = maxQueueSize;
    }
    enqueuePreConsent(record) {
        if (this.preConsentQueue.length >= this.maxQueueSize) {
            this.preConsentQueue.shift();
            this.droppedCount += 1;
        }
        this.preConsentQueue.push(record);
    }
    enqueueReady(record) {
        if (this.readyQueue.length >= this.maxQueueSize) {
            this.readyQueue.shift();
            this.droppedCount += 1;
        }
        this.readyQueue.push(record);
    }
    drainPreConsent() {
        const items = this.preConsentQueue;
        this.preConsentQueue = [];
        return items;
    }
    peekPreConsent() {
        return [...this.preConsentQueue];
    }
    peekReady() {
        return [...this.readyQueue];
    }
    takeReadyBatch(maxBatchSize) {
        return this.readyQueue.splice(0, maxBatchSize);
    }
    drainAllReady() {
        const items = this.readyQueue;
        this.readyQueue = [];
        return items;
    }
    recordFlushed(count) {
        this.flushedCount += count;
    }
    clearAll() {
        this.preConsentQueue = [];
        this.readyQueue = [];
    }
    getStats() {
        return {
            preConsentCount: this.preConsentQueue.length,
            readyCount: this.readyQueue.length,
            droppedCount: this.droppedCount,
            flushedCount: this.flushedCount,
        };
    }
}
//# sourceMappingURL=queue.js.map