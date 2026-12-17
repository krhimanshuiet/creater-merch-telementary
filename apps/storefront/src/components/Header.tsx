'use client';

import React from 'react';
import Link from 'next/link';
import { useStorefront } from '@/context/StorefrontContext';

export function Header() {
  const {
    brandId,
    switchBrand,
    itemCount,
    snapshot,
    inspectorOpen,
    setInspectorOpen,
    setPreferencesOpen,
  } = useStorefront();

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-left">
          <Link href="/" className="brand-logo">
            <span className="brand-dot" />
            <span>CreatorMerch</span>
            <span className="brand-sub">Telemetry Lab</span>
          </Link>

          <div className="brand-switcher" role="group" aria-label="Brand Simulator">
            <button
              type="button"
              data-testid="brand-redbubble"
              className={`chip-btn ${brandId === 'redbubble' ? 'chip-active-rb' : ''}`}
              onClick={() => switchBrand('redbubble')}
            >
              Redbubble (SSR)
            </button>
            <button
              type="button"
              data-testid="brand-teepublic"
              className={`chip-btn ${brandId === 'teepublic' ? 'chip-active-tp' : ''}`}
              onClick={() => switchBrand('teepublic')}
            >
              TeePublic (SPA)
            </button>
          </div>
        </div>

        <nav className="header-nav">
          <Link href="/" className="nav-link">
            Discovery
          </Link>
          <Link href="/checkout" className="nav-link" data-testid="nav-checkout">
            Cart &amp; Checkout ({itemCount})
          </Link>
          <button
            type="button"
            data-testid="open-preferences-btn"
            className="btn btn-ghost btn-sm"
            onClick={() => setPreferencesOpen(true)}
          >
            Consent ({snapshot.consent.status === 'pending'
              ? 'Pending'
              : `${snapshot.consent.analytics ? 'A' : '-'}/${snapshot.consent.marketing ? 'M' : '-'}`})
          </button>
          <button
            type="button"
            data-testid="toggle-inspector-btn"
            className="btn btn-secondary btn-sm"
            onClick={() => setInspectorOpen(!inspectorOpen)}
          >
            {inspectorOpen ? 'Hide' : 'Show'} Telemetry DevTools ({snapshot.recentEvents.length})
          </button>
        </nav>
      </div>
    </header>
  );
}
