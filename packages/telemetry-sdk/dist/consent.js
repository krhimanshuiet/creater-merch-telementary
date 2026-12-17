export const CONSENT_COOKIE_NAME = 'cm_consent_v1';
const SIX_MONTHS_SECONDS = 180 * 24 * 60 * 60;
function detectGlobalPrivacyControl() {
    if (typeof navigator === 'undefined')
        return false;
    const nav = navigator;
    return nav.globalPrivacyControl === true;
}
function toGcmV2(analytics, marketing) {
    return {
        analytics_storage: analytics ? 'granted' : 'denied',
        ad_storage: marketing ? 'granted' : 'denied',
        ad_user_data: marketing ? 'granted' : 'denied',
        ad_personalization: marketing ? 'granted' : 'denied',
    };
}
/**
 * Finite-state consent manager bridging CMP preferences with Google Consent Mode v2
 * and enforcing zero unauthorized persistence or network calls prior to resolution.
 */
export class ConsentManager {
    storage;
    cookieDomain;
    snapshot;
    listeners = new Set();
    constructor(storage, cookieDomain, initialMode = 'basic') {
        this.storage = storage;
        this.cookieDomain = cookieDomain;
        const gpcApplied = detectGlobalPrivacyControl();
        const persisted = this.readPersistedCookie(gpcApplied, initialMode);
        if (persisted) {
            this.snapshot = persisted;
            this.pushGtagConsent('default', persisted.gcmV2, false);
        }
        else {
            const defaultSignals = toGcmV2(false, false);
            this.snapshot = {
                status: 'pending',
                mode: initialMode,
                analytics: false,
                marketing: false,
                gpcApplied,
                gcmV2: defaultSignals,
            };
            this.pushGtagConsent('default', defaultSignals, true);
        }
    }
    readPersistedCookie(gpcApplied, fallbackMode) {
        const raw = this.storage.getCookie(CONSENT_COOKIE_NAME);
        if (!raw)
            return null;
        try {
            const parsed = JSON.parse(raw);
            const analytics = Boolean(parsed.analytics);
            const marketing = gpcApplied ? false : Boolean(parsed.marketing);
            return {
                status: 'resolved',
                mode: parsed.mode === 'advanced' ? 'advanced' : fallbackMode,
                analytics,
                marketing,
                gpcApplied,
                gcmV2: toGcmV2(analytics, marketing),
                updatedAt: parsed.updatedAt,
            };
        }
        catch {
            return null;
        }
    }
    pushGtagConsent(action, signals, includeWaitForUpdate) {
        if (typeof window === 'undefined')
            return;
        window.dataLayer = window.dataLayer || [];
        const payload = includeWaitForUpdate
            ? { ...signals, wait_for_update: 500 }
            : signals;
        if (typeof window.gtag === 'function') {
            window.gtag('consent', action, payload);
        }
        else {
            window.dataLayer.push(['consent', action, payload]);
        }
    }
    getSnapshot() {
        return {
            ...this.snapshot,
            gcmV2: { ...this.snapshot.gcmV2 },
        };
    }
    isPending() {
        return this.snapshot.status === 'pending';
    }
    /**
     * Determines whether an event envelope may be transmitted over the network.
     * - pending: ALWAYS false (zero network calls prior to CMP resolution)
     * - resolved + basic mode: true only if analytics or marketing granted
     * - resolved + advanced mode: true (cookieless pings allowed even if both denied)
     */
    canTransmitNetwork() {
        if (this.snapshot.status === 'pending')
            return false;
        if (this.snapshot.mode === 'advanced')
            return true;
        return this.snapshot.analytics || this.snapshot.marketing;
    }
    canPersistAnalyticsCookies() {
        return this.snapshot.status === 'resolved' && this.snapshot.analytics;
    }
    canPersistMarketingCookies() {
        return (this.snapshot.status === 'resolved' &&
            this.snapshot.marketing &&
            !this.snapshot.gpcApplied);
    }
    setMode(mode) {
        this.snapshot = {
            ...this.snapshot,
            mode,
        };
        if (this.snapshot.status === 'resolved') {
            this.persistCookie();
        }
        this.notify();
        return this.getSnapshot();
    }
    updateConsent(preferences) {
        const gpcApplied = detectGlobalPrivacyControl();
        const marketing = gpcApplied ? false : preferences.marketing;
        const gcmV2 = toGcmV2(preferences.analytics, marketing);
        this.snapshot = {
            status: 'resolved',
            mode: this.snapshot.mode,
            analytics: preferences.analytics,
            marketing,
            gpcApplied,
            gcmV2,
            updatedAt: new Date().toISOString(),
        };
        this.pushGtagConsent('update', gcmV2, false);
        this.persistCookie();
        // Enforce active cookie deletion immediately if consent is denied or withdrawn.
        if (!marketing) {
            this.storage.deleteCookie('_fbp', { domain: this.cookieDomain });
            this.storage.deleteCookie('_fbc', { domain: this.cookieDomain });
        }
        if (!preferences.analytics) {
            this.storage.deleteCookie('_cm_anon_id', { domain: this.cookieDomain });
        }
        this.notify();
        return this.getSnapshot();
    }
    persistCookie() {
        this.storage.setCookie(CONSENT_COOKIE_NAME, JSON.stringify({
            analytics: this.snapshot.analytics,
            marketing: this.snapshot.marketing,
            mode: this.snapshot.mode,
            updatedAt: this.snapshot.updatedAt,
        }), {
            maxAgeSeconds: SIX_MONTHS_SECONDS,
            domain: this.cookieDomain,
            sameSite: 'Lax',
        });
    }
    resetToPending() {
        this.storage.deleteCookie(CONSENT_COOKIE_NAME, { domain: this.cookieDomain });
        this.storage.deleteCookie('_fbp', { domain: this.cookieDomain });
        this.storage.deleteCookie('_fbc', { domain: this.cookieDomain });
        this.storage.deleteCookie('_cm_anon_id', { domain: this.cookieDomain });
        const gpcApplied = detectGlobalPrivacyControl();
        const defaultSignals = toGcmV2(false, false);
        this.snapshot = {
            status: 'pending',
            mode: this.snapshot.mode,
            analytics: false,
            marketing: false,
            gpcApplied,
            gcmV2: defaultSignals,
        };
        this.pushGtagConsent('default', defaultSignals, true);
        this.notify();
        return this.getSnapshot();
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
    notify() {
        const snap = this.getSnapshot();
        for (const listener of this.listeners) {
            listener(snap);
        }
    }
}
//# sourceMappingURL=consent.js.map