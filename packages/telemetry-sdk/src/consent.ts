import type { ConsentSnapshot, GcmV2Signals } from './schemas';
import type { SafeStorage } from './storage';

export const CONSENT_COOKIE_NAME = 'cm_consent_v1';
const SIX_MONTHS_SECONDS = 180 * 24 * 60 * 60;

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

function detectGlobalPrivacyControl(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true;
}

function toGcmV2(analytics: boolean, marketing: boolean): GcmV2Signals {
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
  private snapshot: ConsentSnapshot;
  private listeners = new Set<ConsentListener>();

  constructor(
    private readonly storage: SafeStorage,
    private readonly cookieDomain?: string,
    initialMode: ConsentMode = 'basic',
  ) {
    const gpcApplied = detectGlobalPrivacyControl();
    const persisted = this.readPersistedCookie(gpcApplied, initialMode);

    if (persisted) {
      this.snapshot = persisted;
      this.pushGtagConsent('default', persisted.gcmV2, false);
    } else {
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

  private readPersistedCookie(
    gpcApplied: boolean,
    fallbackMode: ConsentMode,
  ): ConsentSnapshot | null {
    const raw = this.storage.getCookie(CONSENT_COOKIE_NAME);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<ConsentPreferences> & {
        mode?: ConsentMode;
        updatedAt?: string;
      };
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
    } catch {
      return null;
    }
  }

  private pushGtagConsent(
    action: 'default' | 'update',
    signals: GcmV2Signals,
    includeWaitForUpdate: boolean,
  ): void {
    if (typeof window === 'undefined') return;
    window.dataLayer = window.dataLayer || [];
    const payload = includeWaitForUpdate
      ? { ...signals, wait_for_update: 500 }
      : signals;

    if (typeof window.gtag === 'function') {
      window.gtag('consent', action, payload);
    } else {
      window.dataLayer.push(['consent', action, payload]);
    }
  }

  getSnapshot(): ConsentSnapshot {
    return {
      ...this.snapshot,
      gcmV2: { ...this.snapshot.gcmV2 },
    };
  }

  isPending(): boolean {
    return this.snapshot.status === 'pending';
  }

  /**
   * Determines whether an event envelope may be transmitted over the network.
   * - pending: ALWAYS false (zero network calls prior to CMP resolution)
   * - resolved + basic mode: true only if analytics or marketing granted
   * - resolved + advanced mode: true (cookieless pings allowed even if both denied)
   */
  canTransmitNetwork(): boolean {
    if (this.snapshot.status === 'pending') return false;
    if (this.snapshot.mode === 'advanced') return true;
    return this.snapshot.analytics || this.snapshot.marketing;
  }

  canPersistAnalyticsCookies(): boolean {
    return this.snapshot.status === 'resolved' && this.snapshot.analytics;
  }

  canPersistMarketingCookies(): boolean {
    return (
      this.snapshot.status === 'resolved' &&
      this.snapshot.marketing &&
      !this.snapshot.gpcApplied
    );
  }

  setMode(mode: ConsentMode): ConsentSnapshot {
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

  updateConsent(preferences: ConsentPreferences): ConsentSnapshot {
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

  private persistCookie(): void {
    this.storage.setCookie(
      CONSENT_COOKIE_NAME,
      JSON.stringify({
        analytics: this.snapshot.analytics,
        marketing: this.snapshot.marketing,
        mode: this.snapshot.mode,
        updatedAt: this.snapshot.updatedAt,
      }),
      {
        maxAgeSeconds: SIX_MONTHS_SECONDS,
        domain: this.cookieDomain,
        sameSite: 'Lax',
      },
    );
  }

  resetToPending(): ConsentSnapshot {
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

  subscribe(listener: ConsentListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}
