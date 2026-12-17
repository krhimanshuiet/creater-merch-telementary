import type { ConsentSnapshot } from './schemas';
import type { SafeStorage } from './storage';
export declare const CONSENT_COOKIE_NAME = "cm_consent_v1";
export type ConsentMode = 'basic' | 'advanced';
export interface ConsentPreferences {
    analytics: boolean;
    marketing: boolean;
}
type ConsentListener = (snapshot: ConsentSnapshot) => void;
declare global {
    interface Window {
        dataLayer?: unknown[];
        gtag?: (...args: unknown[]) => void;
    }
}
/**
 * Finite-state consent manager bridging CMP preferences with Google Consent Mode v2
 * and enforcing zero unauthorized persistence or network calls prior to resolution.
 */
export declare class ConsentManager {
    private readonly storage;
    private readonly cookieDomain?;
    private snapshot;
    private listeners;
    constructor(storage: SafeStorage, cookieDomain?: string | undefined, initialMode?: ConsentMode);
    private readPersistedCookie;
    private pushGtagConsent;
    getSnapshot(): ConsentSnapshot;
    isPending(): boolean;
    /**
     * Determines whether an event envelope may be transmitted over the network.
     * - pending: ALWAYS false (zero network calls prior to CMP resolution)
     * - resolved + basic mode: true only if analytics or marketing granted
     * - resolved + advanced mode: true (cookieless pings allowed even if both denied)
     */
    canTransmitNetwork(): boolean;
    canPersistAnalyticsCookies(): boolean;
    canPersistMarketingCookies(): boolean;
    setMode(mode: ConsentMode): ConsentSnapshot;
    updateConsent(preferences: ConsentPreferences): ConsentSnapshot;
    private persistCookie;
    resetToPending(): ConsentSnapshot;
    subscribe(listener: ConsentListener): () => void;
    private notify;
}
export {};
//# sourceMappingURL=consent.d.ts.map