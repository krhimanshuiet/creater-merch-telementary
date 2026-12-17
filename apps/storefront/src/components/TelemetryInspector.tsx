'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useStorefront } from '@/context/StorefrontContext';
import type { CapiRecord } from '@/lib/capi-store';
import type { SgtmExecutionRecord } from '@/lib/sgtm-runner';

type InspectorTab = 'events' | 'gtm' | 'consent' | 'identity' | 'capi' | 'perf';

interface CapiApiSnapshot {
  totalRequestsReceived: number;
  totalEventsTracked: number;
  deduplicatedCount: number;
  records: CapiRecord[];
  sgtmExecutions: SgtmExecutionRecord[];
}

export function TelemetryInspector() {
  const {
    telemetry,
    snapshot,
    inspectorOpen,
    setInspectorOpen,
    slowCmpMs,
    setSlowCmpMs,
    setPreferencesOpen,
    interactionSamples,
    longTasks,
  } = useStorefront();

  const [activeTab, setActiveTab] = useState<InspectorTab>('events');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [payloadView, setPayloadView] = useState<'envelope' | 'rudderstack'>('envelope');
  const [capiData, setCapiData] = useState<CapiApiSnapshot | null>(null);

  const fetchCapiStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/capi-status');
      if (res.ok) {
        setCapiData((await res.json()) as CapiApiSnapshot);
      }
    } catch {
      // Ignore transient network errors inside inspector.
    }
  }, []);

  useEffect(() => {
    if (inspectorOpen && (activeTab === 'capi' || activeTab === 'gtm')) {
      void fetchCapiStatus();
    }
  }, [inspectorOpen, activeTab, snapshot.queue.flushedCount, fetchCapiStatus]);

  if (!inspectorOpen) {
    return null;
  }

  const selectedEntry =
    snapshot.recentEvents.find((e) => e.id === selectedEventId) ??
    snapshot.recentEvents[0];

  return (
    <aside
      data-testid="telemetry-inspector"
      className="inspector-drawer"
      aria-label="Under-the-hood Telemetry Inspector"
    >
      <div className="inspector-topbar">
        <div className="inspector-title-group">
          <span className="inspector-badge">LIVE TELEMETRY DEVTOOLS</span>
          <span className="kpi-pill">
            Brand: <strong>{snapshot.brand.brandId}</strong>
          </span>
          <span className="kpi-pill" data-testid="kpi-preconsent">
            Pre-Consent Queue: <strong>{snapshot.queue.preConsentCount}</strong>
          </span>
          <span className="kpi-pill" data-testid="kpi-flushed">
            Flushed: <strong>{snapshot.queue.flushedCount}</strong>
          </span>
          <span className="kpi-pill">
            Dropped: <strong>{snapshot.queue.droppedCount}</strong>
          </span>
          <span
            className={`kpi-pill ${
              snapshot.consent.status === 'pending' ? 'pill-warn' : 'pill-ok'
            }`}
            data-testid="kpi-consent-status"
          >
            Consent: <strong>{snapshot.consent.status}</strong> ({snapshot.consent.mode})
          </span>
        </div>

        <div className="inspector-controls">
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => void telemetry.flush()}
          >
            Flush Batch
          </button>
          <button
            type="button"
            data-testid="reset-demo-consent-btn"
            className="btn btn-ghost btn-xs"
            onClick={async () => {
              telemetry.resetConsentForDemo();
              await fetch('/api/capi-status', { method: 'DELETE' }).catch(() => {});
              setCapiData(null);
            }}
          >
            Reset Demo
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => setInspectorOpen(false)}
          >
            Close
          </button>
        </div>
      </div>

      <div className="inspector-tabs">
        {(
          [
            ['events', `Events (${snapshot.recentEvents.length})`],
            ['gtm', `GTM & GA4 (${snapshot.gtm.dataLayerHistory.length})`],
            ['consent', 'Consent & GCMv2'],
            ['identity', 'Identity & Cookies (ITP)'],
            ['capi', 'Server CAPI Dedup'],
            ['perf', 'INP & Long Tasks'],
          ] as Array<[InspectorTab, string]>
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            data-testid={`inspector-tab-${tabKey}`}
            className={`tab-btn ${activeTab === tabKey ? 'tab-active' : ''}`}
            onClick={() => setActiveTab(tabKey)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="inspector-body">
        {activeTab === 'events' && (
          <div className="inspector-split">
            <div className="event-list">
              {snapshot.recentEvents.length === 0 ? (
                <div className="empty-state">No events emitted yet. Browse or click Add to Cart.</div>
              ) : (
                snapshot.recentEvents.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`event-row ${
                      selectedEntry?.id === entry.id ? 'event-row-active' : ''
                    }`}
                    onClick={() => setSelectedEventId(entry.id)}
                  >
                    <span className={`status-tag status-${entry.status}`}>
                      {entry.status}
                    </span>
                    <span className="event-name">{entry.event}</span>
                    <span className="event-meta">
                      {entry.processingMs}ms · {entry.deliveryMode}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="payload-pane">
              {selectedEntry ? (
                <>
                  <div className="payload-header">
                    <span>
                      <code>{selectedEntry.eventId}</code>
                    </span>
                    <div className="payload-toggle">
                      <button
                        type="button"
                        className={`btn btn-xs ${
                          payloadView === 'envelope' ? 'btn-primary' : 'btn-ghost'
                        }`}
                        onClick={() => setPayloadView('envelope')}
                      >
                        1P SDK Envelope
                      </button>
                      <button
                        type="button"
                        className={`btn btn-xs ${
                          payloadView === 'rudderstack' ? 'btn-primary' : 'btn-ghost'
                        }`}
                        onClick={() => setPayloadView('rudderstack')}
                      >
                        RudderStack Map
                      </button>
                    </div>
                  </div>
                  <pre className="json-pre">
                    {JSON.stringify(
                      payloadView === 'envelope'
                        ? selectedEntry.envelope
                        : telemetry.toRudderStackPayload(selectedEntry.envelope),
                      null,
                      2,
                    )}
                  </pre>
                </>
              ) : (
                <div className="empty-state">Select an event to inspect its payload.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'gtm' && (
          <div className="gtm-pane" data-testid="gtm-inspector-pane">
            <div className="capi-toolbar">
              <span>
                Pixel Migration Mode:{' '}
                <strong>
                  {snapshot.gtm.migrationMode === 'migrated_sgtm_cloud'
                    ? 'Migrated (Client Pixels Retired -> sGTM & Cloud)'
                    : 'Legacy (Client Pixels Active)'}
                </strong>
              </span>
              <div className="btn-group">
                <button
                  type="button"
                  data-testid="gtm-mode-migrated"
                  className={`btn btn-xs ${
                    snapshot.gtm.migrationMode === 'migrated_sgtm_cloud'
                      ? 'btn-primary'
                      : 'btn-ghost'
                  }`}
                  onClick={() => telemetry.setPixelMigrationMode('migrated_sgtm_cloud')}
                >
                  Migrated: sGTM Cloud
                </button>
                <button
                  type="button"
                  data-testid="gtm-mode-legacy"
                  className={`btn btn-xs ${
                    snapshot.gtm.migrationMode === 'legacy_client_pixels'
                      ? 'btn-warn'
                      : 'btn-ghost'
                  }`}
                  onClick={() => telemetry.setPixelMigrationMode('legacy_client_pixels')}
                >
                  Legacy: Client Pixels
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() => void fetchCapiStatus()}
                >
                  Refresh sGTM Logs
                </button>
              </div>
            </div>

            <div className="gtm-grid">
              <div className="info-card">
                <h4>GTM Tag Inventory &amp; Decommission Audit (Days 1–90)</h4>
                <div className="capi-table-wrap">
                  <table className="capi-table">
                    <thead>
                      <tr>
                        <th>Tag / Template</th>
                        <th>Container</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.gtm.tagInventory.map((tag) => (
                        <tr key={tag.id}>
                          <td>
                            <div>{tag.name}</div>
                            <div className="muted-text" style={{ fontSize: '0.7rem' }}>
                              {tag.impactNote}
                            </div>
                          </td>
                          <td>
                            <code>{tag.container}</code>
                          </td>
                          <td>
                            <span className={`dedup-badge tag-${tag.status}`}>
                              {tag.status.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="info-card">
                <h4>Live window.dataLayer (GCMv2 + GA4 Ecommerce)</h4>
                <div className="dl-stack">
                  {snapshot.gtm.dataLayerHistory.map((dl) => (
                    <details key={dl.id} className="dl-item">
                      <summary>
                        <code>{dl.event}</code>
                        {dl.eventId ? (
                          <span className="muted-text"> · {dl.eventId}</span>
                        ) : null}
                      </summary>
                      <pre className="json-pre">
                        {JSON.stringify(dl.payload, null, 2)}
                      </pre>
                    </details>
                  ))}
                </div>
              </div>

              <div className="info-card">
                <h4>Live sGTM Sandbox Executions (capi-dedup-tag.js)</h4>
                {!capiData || capiData.sgtmExecutions.length === 0 ? (
                  <div className="muted-text">
                    No funnel events executed in sGTM sandbox yet. Grant consent and view/add a product.
                  </div>
                ) : (
                  <div className="dl-stack">
                    {capiData.sgtmExecutions.map((exec) => (
                      <details key={exec.id} className="dl-item">
                        <summary>
                          <span
                            className={`dedup-badge ${
                              exec.outcome === 'dispatched'
                                ? 'dedup-DEDUPLICATED'
                                : exec.outcome === 'blocked_by_consent'
                                  ? 'tag-retired_to_sgtm'
                                  : 'dedup-BLOCKED_BY_CONSENT'
                            }`}
                          >
                            {exec.outcome}
                          </span>{' '}
                          <strong>{exec.capiEventName}</strong>{' '}
                          <span className="muted-text">({exec.eventId})</span>
                        </summary>
                        <div className="muted-text" style={{ fontSize: '0.72rem', margin: '0.25rem 0' }}>
                          {exec.logs.join(' | ')}
                        </div>
                        {exec.capiPayload && (
                          <pre className="json-pre">
                            {JSON.stringify(exec.capiPayload, null, 2)}
                          </pre>
                        )}
                      </details>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'consent' && (
          <div className="inspector-grid">
            <div className="info-card">
              <h4>Google Consent Mode v2 Signals</h4>
              <div className="kv-list">
                {Object.entries(snapshot.consent.gcmV2).map(([k, v]) => (
                  <div key={k} className="kv-row">
                    <code>{k}</code>
                    <span className={v === 'granted' ? 'text-ok' : 'text-warn'}>{v}</span>
                  </div>
                ))}
                <div className="kv-row">
                  <code>globalPrivacyControl (GPC)</code>
                  <span>{String(snapshot.consent.gpcApplied)}</span>
                </div>
              </div>
            </div>

            <div className="info-card">
              <h4>Orchestration Controls</h4>
              <div className="control-stack">
                <div className="control-row">
                  <span>Consent Mode:</span>
                  <div className="btn-group">
                    <button
                      type="button"
                      className={`btn btn-xs ${
                        snapshot.consent.mode === 'basic' ? 'btn-primary' : 'btn-ghost'
                      }`}
                      onClick={() => telemetry.setConsentMode('basic')}
                    >
                      Basic (0 calls if denied)
                    </button>
                    <button
                      type="button"
                      className={`btn btn-xs ${
                        snapshot.consent.mode === 'advanced' ? 'btn-primary' : 'btn-ghost'
                      }`}
                      onClick={() => telemetry.setConsentMode('advanced')}
                    >
                      Advanced (cookieless pings)
                    </button>
                  </div>
                </div>

                <div className="control-row">
                  <span>Simulate Slow CMP Load:</span>
                  <button
                    type="button"
                    data-testid="toggle-slow-cmp"
                    className={`btn btn-xs ${slowCmpMs > 0 ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => {
                      setSlowCmpMs(slowCmpMs > 0 ? 0 : 1800);
                      telemetry.resetConsentForDemo();
                    }}
                  >
                    {slowCmpMs > 0 ? '1800ms Delay ON (Reset & Test)' : 'Off (Enable 1.8s Race Sim)'}
                  </button>
                </div>

                <div className="control-row">
                  <span>Quick Actions:</span>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => setPreferencesOpen(true)}
                    >
                      Open Preferences Modal
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-primary"
                      onClick={() => telemetry.updateConsent({ analytics: true, marketing: true })}
                    >
                      Grant All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'identity' && (
          <div className="inspector-grid">
            <div className="info-card">
              <h4>ID+ &amp; Click Identifiers</h4>
              <div className="kv-list">
                <div className="kv-row">
                  <span>anonymousId (persisted):</span>
                  <code>{snapshot.identity.anonymousId ?? 'null (analytics consent required)'}</code>
                </div>
                <div className="kv-row">
                  <span>userId:</span>
                  <code>{snapshot.identity.userId ?? 'anonymous'}</code>
                </div>
                <div className="kv-row">
                  <span>hashedEmail (SHA-256):</span>
                  <code>{snapshot.identity.hashedEmail ?? 'not identified'}</code>
                </div>
                <div className="kv-row">
                  <span>_fbp cookie:</span>
                  <code>{snapshot.clickIds.fbp ?? 'not set'}</code>
                </div>
                <div className="kv-row">
                  <span>_fbc cookie:</span>
                  <code>{snapshot.clickIds.fbc ?? 'not set'}</code>
                </div>
                <div className="kv-row">
                  <span>URL fbclid captured:</span>
                  <code>{snapshot.clickIds.fbclid ?? 'none (try ?fbclid=Test123)'}</code>
                </div>
              </div>
            </div>

            <div className="info-card">
              <h4>First-Party Cookies &amp; Safari ITP Mitigation</h4>
              <div className="kv-list">
                {Object.keys(snapshot.cookies).length === 0 ? (
                  <div className="muted-text">No client JS cookies written yet.</div>
                ) : (
                  Object.entries(snapshot.cookies).map(([k, v]) => (
                    <div key={k} className="kv-row">
                      <code>{k}</code>
                      <code className="truncate-val">{v}</code>
                    </div>
                  ))
                )}
              </div>
              <p className="itp-note">
                <strong>ITP Note:</strong> Client JS cookies cap at 7d (24h with{' '}
                <code>fbclid</code>). Requests to <code>/api/collect</code> also set{' '}
                <code>HttpOnly</code> first-party server cookies (<code>_cm_1p_sid</code>,{' '}
                <code>_cm_1p_fbc</code>) visible in Chrome DevTools → Application → Cookies.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'capi' && (
          <div className="capi-pane">
            <div className="capi-toolbar">
              <span>
                Server CAPI Store · Total Events:{' '}
                <strong>{capiData?.totalEventsTracked ?? 0}</strong> · Deduplicated:{' '}
                <strong className="text-ok">{capiData?.deduplicatedCount ?? 0}</strong>
              </span>
              <div className="btn-group">
                <button
                  type="button"
                  data-testid="refresh-capi-btn"
                  className="btn btn-xs btn-secondary"
                  onClick={() => void fetchCapiStatus()}
                >
                  Refresh
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  onClick={async () => {
                    await fetch('/api/capi-status', { method: 'DELETE' });
                    void fetchCapiStatus();
                  }}
                >
                  Clear Server Store
                </button>
              </div>
            </div>

            {!capiData || capiData.records.length === 0 ? (
              <div className="empty-state">
                No events flushed to /api/collect yet. Grant consent or complete checkout to see client/server deduplication.
              </div>
            ) : (
              <div className="capi-table-wrap">
                <table className="capi-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Event</th>
                      <th>Deterministic event_id</th>
                      <th>Browser</th>
                      <th>Server Webhook</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {capiData.records.map((rec) => (
                      <tr key={rec.eventId}>
                        <td>
                          <span className={`dedup-badge dedup-${rec.dedupStatus}`}>
                            {rec.dedupStatus}
                          </span>
                        </td>
                        <td>{rec.eventName}</td>
                        <td>
                          <code>{rec.eventId}</code>
                        </td>
                        <td>{rec.browserReceivedAt ? 'Received' : '—'}</td>
                        <td>{rec.serverReceivedAt ? 'Received' : '—'}</td>
                        <td className="muted-text">{rec.metaCapiAction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'perf' && (
          <div className="inspector-grid">
            <div className="info-card">
              <h4>Click Handler Main-Thread Cost (INP Protection)</h4>
              {interactionSamples.length === 0 ? (
                <div className="muted-text">
                  Click &quot;Add to Cart&quot; or &quot;Test Legacy Blocking Click&quot; on a product page to compare.
                </div>
              ) : (
                <div className="kv-list">
                  {interactionSamples.map((sample) => (
                    <div key={sample.id} className="kv-row">
                      <span>{sample.label}</span>
                      <span
                        className={
                          sample.handlerDurationMs > 50 ? 'text-warn' : 'text-ok'
                        }
                      >
                        {sample.handlerDurationMs} ms ({sample.mode})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="info-card">
              <h4>Browser Long Tasks (&gt; 50ms via PerformanceObserver)</h4>
              {longTasks.length === 0 ? (
                <div className="text-ok">
                  0 long tasks detected during telemetry operations.
                </div>
              ) : (
                <div className="kv-list">
                  {longTasks.map((task) => (
                    <div key={task.id} className="kv-row">
                      <span>{task.name} @ {task.startTimeMs}ms</span>
                      <span className="text-warn">{task.durationMs} ms</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
