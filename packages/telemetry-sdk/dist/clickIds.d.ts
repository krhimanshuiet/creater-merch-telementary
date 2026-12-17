import type { ClickIdContext } from './schemas';
/**
 * Formats a Meta _fbc cookie value strictly preserving case-sensitive fbclid.
 * Spec: fb.1.<creationTimeMs>.<fbclid>
 */
export declare function formatFbc(fbclid: string, timestampMs?: number): string;
/**
 * Generates a Meta _fbp browser identifier.
 * Spec: fb.1.<creationTimeMs>.<10-digit-random>
 */
export declare function generateFbp(timestampMs?: number, random10Digit?: number): string;
/**
 * Generates a deterministic deduplication key when a seed (e.g. orderId) is provided,
 * or a unique RFC-4122-like UUID for general events.
 */
export declare function generateEventId(deterministicSeed?: string): string;
/**
 * Extracts click IDs and UTM parameters from a URL search string without touching cookies.
 */
export declare function extractClickParamsFromSearch(search: string): Partial<ClickIdContext>;
/**
 * Checks whether an existing _fbc value already carries the same fbclid,
 * preventing unnecessary timestamp churn on repeat page loads.
 */
export declare function fbcMatchesFbclid(existingFbc: string | null | undefined, fbclid: string): boolean;
//# sourceMappingURL=clickIds.d.ts.map