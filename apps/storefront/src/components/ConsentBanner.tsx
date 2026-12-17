'use client';

import React, { useEffect, useState } from 'react';
import { useStorefront } from '@/context/StorefrontContext';

export function ConsentBanner() {
  const {
    telemetry,
    snapshot,
    cmpReady,
    slowCmpMs,
    preferencesOpen,
    setPreferencesOpen,
  } = useStorefront();

  const [analyticsChoice, setAnalyticsChoice] = useState(snapshot.consent.analytics);
  const [marketingChoice, setMarketingChoice] = useState(snapshot.consent.marketing);

  useEffect(() => {
    setAnalyticsChoice(snapshot.consent.analytics);
    setMarketingChoice(snapshot.consent.marketing);
  }, [snapshot.consent.analytics, snapshot.consent.marketing]);

  const showBanner = cmpReady && snapshot.consent.status === 'pending';

  return (
    <>
      {!cmpReady && snapshot.consent.status === 'pending' && (
        <div
          data-testid="cmp-loading-pill"
          className="cmp-loading-pill"
          role="status"
        >
          CMP Initializing ({slowCmpMs}ms simulated delay) · Pre-Consent Firewall Active (0 network calls)
        </div>
      )}

      {showBanner && (
        <div
          data-testid="cmp-banner"
          className="cmp-banner"
          role="dialog"
          aria-label="Privacy & Telemetry Consent"
        >
          <div className="cmp-banner-copy">
            <strong>Privacy &amp; Consent Orchestrator (GDPR / CCPA)</strong>
            <p>
              Zero tracking network calls or marketing cookies fire until you choose.
              {snapshot.consent.gpcApplied && (
                <span className="gpc-badge"> GPC Signal Detected (Marketing Auto-Denied)</span>
              )}
            </p>
          </div>
          <div className="cmp-banner-actions">
            <button
              type="button"
              data-testid="cmp-reject-all"
              className="btn btn-ghost"
              onClick={() => telemetry.updateConsent({ analytics: false, marketing: false })}
            >
              Reject All
            </button>
            <button
              type="button"
              data-testid="cmp-analytics-only"
              className="btn btn-secondary"
              onClick={() => telemetry.updateConsent({ analytics: true, marketing: false })}
            >
              Analytics Only
            </button>
            <button
              type="button"
              data-testid="cmp-accept-all"
              className="btn btn-primary"
              onClick={() => telemetry.updateConsent({ analytics: true, marketing: true })}
            >
              Accept All
            </button>
          </div>
        </div>
      )}

      {preferencesOpen && (
        <div className="modal-backdrop" role="presentation">
          <div
            data-testid="cmp-preferences-modal"
            className="modal-card"
            role="dialog"
            aria-label="Cookie & Consent Preferences"
          >
            <h3>Manage Consent Preferences</h3>
            <p className="muted-text">
              Withdrawing Marketing consent immediately updates Google Consent Mode v2 and deletes{' '}
              <code>_fbp</code> / <code>_fbc</code> cookies.
            </p>

            <label className="pref-row">
              <div>
                <strong>Strictly Necessary</strong>
                <div className="muted-text">Cart state &amp; consent receipt cookie</div>
              </div>
              <input type="checkbox" checked disabled />
            </label>

            <label className="pref-row">
              <div>
                <strong>Analytics Storage (GA4 / RudderStack)</strong>
                <div className="muted-text">Controls <code>analytics_storage</code> &amp; <code>_cm_anon_id</code></div>
              </div>
              <input
                data-testid="pref-analytics-toggle"
                type="checkbox"
                checked={analyticsChoice}
                onChange={(e) => setAnalyticsChoice(e.target.checked)}
              />
            </label>

            <label className="pref-row">
              <div>
                <strong>Marketing &amp; Ad CAPI (Meta / Google Ads)</strong>
                <div className="muted-text">
                  Controls <code>ad_storage</code>, <code>ad_user_data</code>, <code>_fbp</code>, <code>_fbc</code>
                </div>
              </div>
              <input
                data-testid="pref-marketing-toggle"
                type="checkbox"
                checked={marketingChoice}
                disabled={snapshot.consent.gpcApplied}
                onChange={(e) => setMarketingChoice(e.target.checked)}
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setPreferencesOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="pref-save-btn"
                className="btn btn-primary"
                onClick={() => {
                  telemetry.updateConsent({
                    analytics: analyticsChoice,
                    marketing: marketingChoice,
                  });
                  setPreferencesOpen(false);
                }}
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
