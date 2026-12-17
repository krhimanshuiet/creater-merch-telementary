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
export function yieldToNextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Bounded event buffer protecting memory and main-thread responsiveness.
 */
export class BoundedEventQueue {
  private preConsentQueue: QueuedEventRecord[] = [];
  private readyQueue: QueuedEventRecord[] = [];
  private droppedCount = 0;
  private flushedCount = 0;

  constructor(private readonly maxQueueSize: number = 100) {}

  enqueuePreConsent(record: QueuedEventRecord): void {
    if (this.preConsentQueue.length >= this.maxQueueSize) {
      this.preConsentQueue.shift();
      this.droppedCount += 1;
    }
    this.preConsentQueue.push(record);
  }

  enqueueReady(record: QueuedEventRecord): void {
    if (this.readyQueue.length >= this.maxQueueSize) {
      this.readyQueue.shift();
      this.droppedCount += 1;
    }
    this.readyQueue.push(record);
  }

  drainPreConsent(): QueuedEventRecord[] {
    const items = this.preConsentQueue;
    this.preConsentQueue = [];
    return items;
  }

  peekPreConsent(): QueuedEventRecord[] {
    return [...this.preConsentQueue];
  }

  peekReady(): QueuedEventRecord[] {
    return [...this.readyQueue];
  }

  takeReadyBatch(maxBatchSize: number): QueuedEventRecord[] {
    return this.readyQueue.splice(0, maxBatchSize);
  }

  drainAllReady(): QueuedEventRecord[] {
    const items = this.readyQueue;
    this.readyQueue = [];
    return items;
  }

  recordFlushed(count: number): void {
    this.flushedCount += count;
  }

  clearAll(): void {
    this.preConsentQueue = [];
    this.readyQueue = [];
  }

  getStats(): QueueStats {
    return {
      preConsentCount: this.preConsentQueue.length,
      readyCount: this.readyQueue.length,
      droppedCount: this.droppedCount,
      flushedCount: this.flushedCount,
    };
  }
}
