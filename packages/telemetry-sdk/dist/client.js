import { getBrandConfig } from './brands';
import { extractClickParamsFromSearch, fbcMatchesFbclid, formatFbc, generateEventId, generateFbp, } from './clickIds';
import { ConsentManager } from './consent';
import { getTagInventory, isGa4EcommerceEvent, toGa4DataLayerEvent, } from './gtm';
import { IdentityManager } from './identity';
import { BoundedEventQueue, yieldToNextTask } from './queue';
import { validateEventPayload, } from './schemas';
import { SafeStorage } from './storage';
import { TelemetryTransport } from './transport';
export const SDK_VERSION = '1.0.0';
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;
const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;
const MARKETING_ONLY_EVENTS = new Set([
    'AddedToCart',
    'CheckoutStarted',
    'PurchaseCompleted',
]);
/**
 * Core under-the-hood telemetry orchestrator implementing:
 * - Strict TypeScript/Zod typed data layer
 * - Multi-brand runtime config (Redbubble vs. TeePublic)
 * - Pre-consent buffering & Google Consent Mode v2 orchestration
 * - First-party click ID capture (_fbc / _fbp) & ID+ stitching
 * - Non-blocking batching & keepalive/sendBeacon unload flushing
 */
export class TelemetryClient {
    storage = new SafeStorage();
    brandConfig;
    consentManager;
    identityManager;
    queue;
    transport;
    pendingClickParams = {};
    flushTimer = null;
    isFlushing = false;
    destroyed = false;
    maxBatchSize;
    flushIntervalMs;
    inspectorListeners = new Set();
    recentEvents = [];
    dataLayerHistory = [];
    pixelMigrationMode;
    lastTransportResult;
    teardownLifecycle;
    constructor(options = {}) {
        this.brandConfig = getBrandConfig(options.brandId ?? 'redbubble');
        this.maxBatchSize = options.maxBatchSize ?? 5;
        this.flushIntervalMs = options.flushIntervalMs ?? 1500;
        this.pixelMigrationMode = options.pixelMigrationMode ?? 'migrated_sgtm_cloud';
        this.consentManager = new ConsentManager(this.storage, this.brandConfig.cookieDomain, options.consentMode ?? 'basic');
        this.recordConsentDataLayerEntry('default', this.consentManager.getSnapshot());
        this.identityManager = new IdentityManager(this.storage, this.brandConfig.idPlusPartnerId, this.brandConfig.cookieDomain);
        this.queue = new BoundedEventQueue(options.maxQueueSize ?? 100);
        this.transport = new TelemetryTransport(options.fetchImpl);
        if (typeof window !== 'undefined') {
            this.syncMigrationWindowFlag();
            this.captureClickIdsFromUrl(window.location.search);
            this.syncFirstPartyMarketingCookiesIfAllowed();
            if (options.autoBindLifecycle !== false) {
                this.bindLifecycleListeners();
            }
        }
        this.consentManager.subscribe((snapshot) => {
            if (snapshot.status === 'resolved') {
                this.recordConsentDataLayerEntry('update', snapshot);
                this.syncFirstPartyMarketingCookiesIfAllowed();
                this.processPreConsentBuffer();
            }
            this.notifyInspector();
        });
    }
    bindLifecycleListeners() {
        if (typeof document === 'undefined' || typeof window === 'undefined')
            return;
        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                void this.flush({ preferBeacon: true, syncUnload: true });
            }
        };
        const onPageHide = () => {
            void this.flush({ preferBeacon: true, syncUnload: true });
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('pagehide', onPageHide);
        this.teardownLifecycle = () => {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('pagehide', onPageHide);
        };
    }
    setBrand(brandId) {
        this.brandConfig = getBrandConfig(brandId);
        this.notifyInspector();
    }
    getBrand() {
        return this.brandConfig;
    }
    syncMigrationWindowFlag() {
        if (typeof window !== 'undefined') {
            window.__CM_PIXEL_MIGRATION_MODE__ =
                this.pixelMigrationMode;
        }
    }
    setPixelMigrationMode(mode) {
        this.pixelMigrationMode = mode;
        this.syncMigrationWindowFlag();
        this.notifyInspector();
    }
    getPixelMigrationMode() {
        return this.pixelMigrationMode;
    }
    recordConsentDataLayerEntry(action, snapshot) {
        const entry = {
            id: `dl_consent_${Date.now()}_${this.dataLayerHistory.length}`,
            event: `consent.${action}`,
            pushedAt: new Date().toISOString(),
            blockedByConsent: false,
            payload: ['consent', action, snapshot.gcmV2],
        };
        this.dataLayerHistory = [entry, ...this.dataLayerHistory].slice(0, 40);
    }
    pushGa4ToDataLayer(envelope) {
        if (envelope.type === 'identify')
            return;
        const ga4Payload = toGa4DataLayerEvent(envelope);
        const ga4EventName = String(ga4Payload.event ?? envelope.event);
        if (typeof window !== 'undefined') {
            window.dataLayer = window.dataLayer || [];
            // Classic GA4/GTM safeguard: clear previous ecommerce object before pushing new items.
            if (isGa4EcommerceEvent(ga4EventName)) {
                window.dataLayer.push({ ecommerce: null });
            }
            window.dataLayer.push(ga4Payload);
        }
        const entry = {
            id: `dl_${envelope.eventId}_${this.dataLayerHistory.length}`,
            event: ga4EventName,
            eventId: envelope.eventId,
            pushedAt: new Date().toISOString(),
            blockedByConsent: false,
            payload: ga4Payload,
        };
        this.dataLayerHistory = [entry, ...this.dataLayerHistory].slice(0, 40);
    }
    captureClickIdsFromUrl(search) {
        const extracted = extractClickParamsFromSearch(search);
        if (Object.keys(extracted).length > 0) {
            this.pendingClickParams = { ...this.pendingClickParams, ...extracted };
            this.syncFirstPartyMarketingCookiesIfAllowed();
            this.notifyInspector();
        }
    }
    syncFirstPartyMarketingCookiesIfAllowed() {
        if (!this.consentManager.canPersistMarketingCookies()) {
            return;
        }
        const existingFbp = this.storage.getCookie('_fbp');
        if (!existingFbp) {
            this.storage.setCookie('_fbp', generateFbp(), {
                maxAgeSeconds: NINETY_DAYS_SECONDS,
                domain: this.brandConfig.cookieDomain,
                sameSite: 'Lax',
            });
        }
        if (this.pendingClickParams.fbclid) {
            const existingFbc = this.storage.getCookie('_fbc');
            if (!fbcMatchesFbclid(existingFbc, this.pendingClickParams.fbclid)) {
                this.storage.setCookie('_fbc', formatFbc(this.pendingClickParams.fbclid), {
                    maxAgeSeconds: NINETY_DAYS_SECONDS,
                    domain: this.brandConfig.cookieDomain,
                    sameSite: 'Lax',
                });
            }
        }
        if (this.pendingClickParams.gclid) {
            this.storage.setCookie('_cm_gclid', this.pendingClickParams.gclid, {
                maxAgeSeconds: THIRTY_DAYS_SECONDS,
                domain: this.brandConfig.cookieDomain,
                sameSite: 'Lax',
            });
        }
    }
    buildClickIdContext() {
        const allowMarketingCookies = this.consentManager.canPersistMarketingCookies();
        return {
            ...this.pendingClickParams,
            ...(allowMarketingCookies
                ? {
                    fbc: this.storage.getCookie('_fbc') ?? undefined,
                    fbp: this.storage.getCookie('_fbp') ?? undefined,
                }
                : {}),
        };
    }
    getConsent() {
        return this.consentManager.getSnapshot();
    }
    setConsentMode(mode) {
        const snap = this.consentManager.setMode(mode);
        if (snap.status === 'resolved') {
            this.processPreConsentBuffer();
        }
        this.notifyInspector();
        return snap;
    }
    updateConsent(preferences) {
        return this.consentManager.updateConsent(preferences);
    }
    resetConsentForDemo() {
        this.queue.clearAll();
        this.recentEvents = [];
        this.dataLayerHistory = [];
        if (typeof window !== 'undefined') {
            window.dataLayer = [];
        }
        this.identityManager.clearPersistedIdentity();
        const snap = this.consentManager.resetToPending();
        this.recordConsentDataLayerEntry('default', snap);
        this.notifyInspector();
        return snap;
    }
    async identify(userId, traits = {}, rawEmail) {
        await this.identityManager.identify(userId, traits, rawEmail);
        this.enqueueInternal('identify', '$identify', { userId, traits }, { requiresAnalytics: true, requiresMarketing: false });
    }
    alias(newUserId) {
        const result = this.identityManager.alias(newUserId);
        this.enqueueInternal('identify', '$alias', result, {
            requiresAnalytics: true,
            requiresMarketing: false,
        });
    }
    page(payload, options = {}) {
        return this.track('PageViewed', payload, {
            ...options,
            renderMode: payload.renderMode,
        });
    }
    track(event, payload, options = {}) {
        const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const validated = validateEventPayload(event, payload);
        const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start;
        return this.enqueueInternal(event === 'PageViewed' ? 'page' : 'track', event, validated, {
            ...options,
            requiresAnalytics: options.requiresAnalytics ?? true,
            requiresMarketing: options.requiresMarketing ?? MARKETING_ONLY_EVENTS.has(event),
        }, elapsed);
    }
    enqueueInternal(type, event, properties, options, initialProcessingMs = 0) {
        if (this.destroyed) {
            return generateEventId(options.eventId);
        }
        const nowMs = Date.now();
        const eventId = generateEventId(options.eventId);
        const consent = this.consentManager.getSnapshot();
        const isPending = consent.status === 'pending';
        const pagePath = typeof window !== 'undefined' ? window.location.pathname : '/';
        const pageUrl = typeof window !== 'undefined' ? window.location.href : 'http://localhost:3000/';
        const pageTitle = typeof document !== 'undefined' ? document.title : 'CreatorMerch Storefront';
        const allowAnalytics = this.consentManager.canPersistAnalyticsCookies();
        const allowMarketing = this.consentManager.canPersistMarketingCookies();
        const envelope = {
            eventId,
            type,
            event,
            brandId: this.brandConfig.brandId,
            timestamp: new Date(nowMs).toISOString(),
            clientTimestampMs: nowMs,
            anonymousId: this.identityManager.getAnonymousId(allowAnalytics),
            userId: allowAnalytics ? this.identityManager.getUserId() : null,
            properties,
            context: {
                page: {
                    path: pagePath,
                    url: pageUrl,
                    title: pageTitle,
                    renderMode: options.renderMode ?? 'spa',
                },
                clickIds: this.buildClickIdContext(),
                consent,
                externalIds: allowAnalytics
                    ? this.identityManager.getExternalIds()
                    : undefined,
                hashedEmail: allowMarketing
                    ? this.identityManager.getHashedEmail()
                    : undefined,
                rudderWriteKey: this.brandConfig.rudderWriteKey,
                sdkVersion: SDK_VERSION,
            },
            meta: {
                deliveryMode: consent.mode === 'advanced' && !consent.analytics && !consent.marketing
                    ? 'cookieless_ping'
                    : 'batch',
                processingMs: Number(initialProcessingMs.toFixed(3)),
                queuedPreConsent: isPending,
            },
        };
        const record = {
            envelope,
            requiresAnalytics: options.requiresAnalytics ?? true,
            requiresMarketing: options.requiresMarketing ?? false,
        };
        if (isPending) {
            this.queue.enqueuePreConsent(record);
            this.pushInspectorEntry(envelope, 'queued_pre_consent');
        }
        else if (this.isRecordPermitted(record.requiresAnalytics, record.requiresMarketing)) {
            this.pushGa4ToDataLayer(envelope);
            this.queue.enqueueReady(record);
            this.pushInspectorEntry(envelope, 'queued_batch');
            this.scheduleFlush();
        }
        else {
            this.pushInspectorEntry(envelope, 'dropped_consent_denied');
        }
        this.notifyInspector();
        return eventId;
    }
    isRecordPermitted(requiresAnalytics, requiresMarketing) {
        const snap = this.consentManager.getSnapshot();
        if (snap.status === 'pending')
            return false;
        if (snap.mode === 'advanced')
            return true;
        if (requiresMarketing && snap.marketing)
            return true;
        if (requiresAnalytics && snap.analytics && !requiresMarketing)
            return true;
        // Allow commerce events to fire analytics-only if analytics is granted even when marketing is denied,
        // while stripping marketing identifiers/cookies.
        if (requiresAnalytics && snap.analytics)
            return true;
        return false;
    }
    processPreConsentBuffer() {
        const buffered = this.queue.drainPreConsent();
        if (buffered.length === 0)
            return;
        const consent = this.consentManager.getSnapshot();
        const allowAnalytics = this.consentManager.canPersistAnalyticsCookies();
        const allowMarketing = this.consentManager.canPersistMarketingCookies();
        for (const item of buffered) {
            if (!this.isRecordPermitted(item.requiresAnalytics, item.requiresMarketing)) {
                this.updateInspectorStatus(item.envelope.eventId, 'dropped_consent_denied');
                continue;
            }
            // Enrich flushed pre-consent events with resolved consent & permitted IDs.
            const updatedEnvelope = {
                ...item.envelope,
                anonymousId: this.identityManager.getAnonymousId(allowAnalytics),
                userId: allowAnalytics ? this.identityManager.getUserId() : null,
                context: {
                    ...item.envelope.context,
                    clickIds: this.buildClickIdContext(),
                    consent,
                    externalIds: allowAnalytics
                        ? this.identityManager.getExternalIds()
                        : undefined,
                    hashedEmail: allowMarketing
                        ? this.identityManager.getHashedEmail()
                        : undefined,
                },
                meta: {
                    ...item.envelope.meta,
                    deliveryMode: consent.mode === 'advanced' && !consent.analytics && !consent.marketing
                        ? 'cookieless_ping'
                        : 'batch',
                },
            };
            this.pushGa4ToDataLayer(updatedEnvelope);
            this.queue.enqueueReady({
                ...item,
                envelope: updatedEnvelope,
            });
            this.updateInspectorStatus(item.envelope.eventId, 'queued_batch', updatedEnvelope);
        }
        if (this.queue.peekReady().length > 0) {
            void this.flush();
        }
    }
    scheduleFlush() {
        if (this.queue.peekReady().length >= this.maxBatchSize) {
            void this.flush();
            return;
        }
        if (this.flushTimer !== null)
            return;
        this.flushTimer = setTimeout(() => {
            this.flushTimer = null;
            void this.flush();
        }, this.flushIntervalMs);
    }
    async flush(options = {}) {
        if (this.flushTimer !== null) {
            clearTimeout(this.flushTimer);
            this.flushTimer = null;
        }
        if (!this.consentManager.canTransmitNetwork()) {
            return null;
        }
        if (this.isFlushing && !options.syncUnload) {
            return null;
        }
        // Yield past Next Paint during interactive flushes to keep INP pristine.
        if (!options.syncUnload) {
            await yieldToNextTask();
        }
        const batchRecords = options.syncUnload
            ? this.queue.drainAllReady()
            : this.queue.takeReadyBatch(this.maxBatchSize);
        if (batchRecords.length === 0) {
            return null;
        }
        this.isFlushing = true;
        try {
            const envelopes = batchRecords.map((r) => ({
                ...r.envelope,
                meta: {
                    ...r.envelope.meta,
                    deliveryMode: options.preferBeacon
                        ? 'sendBeacon'
                        : r.envelope.meta.deliveryMode === 'cookieless_ping'
                            ? 'cookieless_ping'
                            : 'keepalive',
                },
            }));
            const result = await this.transport.sendBatch(this.brandConfig.collectorEndpoint, envelopes, { preferBeacon: options.preferBeacon });
            this.lastTransportResult = result;
            if (result.ok) {
                this.queue.recordFlushed(envelopes.length);
                for (const env of envelopes) {
                    this.updateInspectorStatus(env.eventId, 'flushed', env);
                }
            }
            else {
                for (const env of envelopes) {
                    this.updateInspectorStatus(env.eventId, 'transport_failed', env);
                }
            }
            this.notifyInspector();
            return result;
        }
        finally {
            this.isFlushing = false;
            if (!options.syncUnload && this.queue.peekReady().length > 0) {
                this.scheduleFlush();
            }
        }
    }
    /**
     * Formats an envelope into a RudderStack-compatible JSON payload for inspection & CAPI demos.
     */
    toRudderStackPayload(envelope) {
        return {
            writeKey: envelope.context.rudderWriteKey,
            messageId: envelope.eventId,
            type: envelope.type,
            event: envelope.event,
            userId: envelope.userId,
            anonymousId: envelope.anonymousId,
            properties: envelope.properties,
            originalTimestamp: envelope.timestamp,
            context: {
                library: { name: '@merch/telemetry-sdk', version: envelope.context.sdkVersion },
                page: envelope.context.page,
                externalId: envelope.context.externalIds,
                consentManagement: envelope.context.consent.gcmV2,
            },
        };
    }
    pushInspectorEntry(envelope, status) {
        const entry = {
            id: `${envelope.eventId}_${this.recentEvents.length}`,
            event: envelope.event,
            eventId: envelope.eventId,
            status,
            processingMs: envelope.meta.processingMs,
            deliveryMode: envelope.meta.deliveryMode,
            queuedPreConsent: envelope.meta.queuedPreConsent,
            timestamp: envelope.timestamp,
            envelope,
        };
        this.recentEvents = [entry, ...this.recentEvents].slice(0, 40);
    }
    updateInspectorStatus(eventId, status, updatedEnvelope) {
        this.recentEvents = this.recentEvents.map((entry) => entry.eventId === eventId
            ? {
                ...entry,
                status,
                deliveryMode: updatedEnvelope?.meta.deliveryMode ?? entry.deliveryMode,
                envelope: updatedEnvelope ?? entry.envelope,
            }
            : entry);
    }
    getInspectorSnapshot() {
        return {
            brand: this.brandConfig,
            consent: this.consentManager.getSnapshot(),
            queue: this.queue.getStats(),
            identity: {
                anonymousId: this.identityManager.getAnonymousId(this.consentManager.canPersistAnalyticsCookies()),
                memoryAnonymousId: this.identityManager.peekMemoryAnonymousId(),
                userId: this.identityManager.getUserId(),
                hashedEmail: this.identityManager.getHashedEmail(),
                externalIds: this.identityManager.getExternalIds(),
            },
            clickIds: this.buildClickIdContext(),
            cookies: this.storage.listClientCookies(),
            recentEvents: [...this.recentEvents],
            lastTransportResult: this.lastTransportResult,
            gtm: {
                migrationMode: this.pixelMigrationMode,
                dataLayerHistory: [...this.dataLayerHistory],
                tagInventory: getTagInventory(this.pixelMigrationMode),
            },
        };
    }
    subscribeInspector(listener) {
        this.inspectorListeners.add(listener);
        listener(this.getInspectorSnapshot());
        return () => {
            this.inspectorListeners.delete(listener);
        };
    }
    notifyInspector() {
        const snap = this.getInspectorSnapshot();
        for (const listener of this.inspectorListeners) {
            listener(snap);
        }
    }
    destroy() {
        this.destroyed = true;
        if (this.flushTimer !== null) {
            clearTimeout(this.flushTimer);
            this.flushTimer = null;
        }
        this.teardownLifecycle?.();
        this.inspectorListeners.clear();
    }
}
//# sourceMappingURL=client.js.map