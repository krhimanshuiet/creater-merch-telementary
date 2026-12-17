import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TelemetryClient, fbcMatchesFbclid, formatFbc, generateEventId, generateFbp, } from '../index';
function clearAllCookies() {
    for (const cookie of document.cookie.split('; ')) {
        const eq = cookie.indexOf('=');
        const name = eq > -1 ? cookie.slice(0, eq) : cookie;
        if (name) {
            document.cookie = `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
        }
    }
}
describe('@merch/telemetry-sdk', () => {
    beforeEach(() => {
        clearAllCookies();
        if (typeof localStorage !== 'undefined' && typeof localStorage.clear === 'function') {
            localStorage.clear();
        }
        window.dataLayer = [];
        window.history.replaceState({}, '', '/');
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });
    it('guarantees zero network calls and zero marketing cookies prior to consent', async () => {
        const fetchMock = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
        window.history.replaceState({}, '', '/product/space-cat?fbclid=IwAR_CaseSensitive_123');
        const client = new TelemetryClient({
            brandId: 'redbubble',
            fetchImpl: fetchMock,
            autoBindLifecycle: false,
        });
        client.track('ProductViewed', {
            productId: 'art-1',
            sku: 'SKU-1',
            title: 'Space Cat Hoodie',
            artistId: 'artist-9',
            category: 'Hoodies',
            price: 48,
            currency: 'USD',
        });
        client.track('AddedToCart', {
            productId: 'art-1',
            sku: 'SKU-1',
            title: 'Space Cat Hoodie',
            artistId: 'artist-9',
            quantity: 1,
            price: 48,
            cartValue: 48,
            currency: 'USD',
        });
        await client.flush();
        expect(fetchMock).not.toHaveBeenCalled();
        expect(document.cookie).not.toContain('_fbp');
        expect(document.cookie).not.toContain('_fbc');
        expect(document.cookie).not.toContain('_cm_anon_id');
        expect(client.getInspectorSnapshot().queue.preConsentCount).toBe(2);
        client.destroy();
    });
    it('buffers pre-consent race events and flushes them in order once consent is granted', async () => {
        const receivedBatches = [];
        const fetchMock = vi.fn(async (_url, init) => {
            receivedBatches.push(JSON.parse(String(init?.body)));
            return new Response('{"ok":true}', { status: 200 });
        });
        window.history.replaceState({}, '', '/?fbclid=IwAR_RaceTest_99');
        const client = new TelemetryClient({
            brandId: 'teepublic',
            fetchImpl: fetchMock,
            autoBindLifecycle: false,
        });
        client.page({
            path: '/',
            routePattern: '/',
            title: 'Home',
            renderMode: 'spa',
        });
        client.track('AddedToCart', {
            productId: 'art-2',
            sku: 'SKU-2',
            title: 'Pixel Ramen Tee',
            artistId: 'artist-4',
            quantity: 1,
            price: 24,
            cartValue: 24,
            currency: 'USD',
        });
        expect(fetchMock).not.toHaveBeenCalled();
        // Simulate user clicking "Accept All" on CMP after early interactions.
        client.updateConsent({ analytics: true, marketing: true });
        await vi.waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });
        const batch = receivedBatches[0]?.batch ?? [];
        expect(batch.map((e) => e.event)).toEqual(['PageViewed', 'AddedToCart']);
        expect(batch[0]?.context.clickIds.fbc).toMatch(/^fb\.1\.\d+\.IwAR_RaceTest_99$/);
        expect(document.cookie).toContain('_fbp=');
        expect(document.cookie).toContain('_fbc=');
        client.destroy();
    });
    it('deletes marketing cookies and strips PII when marketing consent is withdrawn', async () => {
        const fetchMock = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
        window.history.replaceState({}, '', '/?fbclid=ClickKeepCase');
        const client = new TelemetryClient({
            fetchImpl: fetchMock,
            autoBindLifecycle: false,
        });
        client.updateConsent({ analytics: true, marketing: true });
        await client.identify('user_42', { plan: 'pro' }, '  TestUser@Example.COM ');
        expect(document.cookie).toContain('_fbp=');
        expect(document.cookie).toContain('_fbc=');
        expect(client.getInspectorSnapshot().identity.hashedEmail).toMatch(/^[a-f0-9]{64}|fnv1a_/);
        // Withdraw marketing consent mid-session.
        client.updateConsent({ analytics: true, marketing: false });
        expect(document.cookie).not.toContain('_fbp=');
        expect(document.cookie).not.toContain('_fbc=');
        expect(client.getConsent().gcmV2.ad_storage).toBe('denied');
        expect(client.getConsent().gcmV2.analytics_storage).toBe('granted');
        client.destroy();
    });
    it('caps pre-consent queue at maxQueueSize without memory leaks', () => {
        const client = new TelemetryClient({
            maxQueueSize: 3,
            autoBindLifecycle: false,
        });
        for (let i = 0; i < 5; i++) {
            client.track('SearchExecuted', {
                query: `cat_${i}`,
                resultCount: i,
            });
        }
        const stats = client.getInspectorSnapshot().queue;
        expect(stats.preConsentCount).toBe(3);
        expect(stats.droppedCount).toBe(2);
        client.destroy();
    });
    it('uses sendBeacon on unload flush when navigator.sendBeacon is available', async () => {
        const beaconMock = vi.fn(() => true);
        Object.defineProperty(navigator, 'sendBeacon', {
            value: beaconMock,
            configurable: true,
        });
        const client = new TelemetryClient({
            autoBindLifecycle: false,
        });
        client.updateConsent({ analytics: true, marketing: false });
        client.track('SearchExecuted', { query: 'synthwave', resultCount: 4 });
        const res = await client.flush({ preferBeacon: true, syncUnload: true });
        expect(beaconMock).toHaveBeenCalledTimes(1);
        expect(res?.transportUsed).toBe('sendBeacon');
        expect(res?.ok).toBe(true);
        client.destroy();
    });
    it('validates click ID formatting and deterministic event IDs', () => {
        expect(formatFbc('AbC123_xYz', 1700000000000)).toBe('fb.1.1700000000000.AbC123_xYz');
        expect(fbcMatchesFbclid('fb.1.1700000000000.AbC123_xYz', 'AbC123_xYz')).toBe(true);
        expect(fbcMatchesFbclid('fb.1.1700000000000.AbC123_xYz', 'abc123_xyz')).toBe(false);
        expect(generateFbp(1700000000000, 1234567890)).toBe('fb.1.1700000000000.1234567890');
        expect(generateEventId('order_1001_purchase')).toBe('evt_order_1001_purchase');
        expect(generateEventId('evt_order_1001_purchase')).toBe('evt_order_1001_purchase');
    });
    it('pushes GA4 ecommerce events to window.dataLayer with ecommerce:null reset only after consent', () => {
        const fetchMock = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
        const client = new TelemetryClient({
            brandId: 'redbubble',
            fetchImpl: fetchMock,
            autoBindLifecycle: false,
        });
        client.track('AddedToCart', {
            productId: 'art-1',
            sku: 'SKU-1',
            title: 'Space Cat Hoodie',
            artistId: 'artist_1',
            quantity: 1,
            price: 48,
            cartValue: 48,
            currency: 'USD',
        });
        // Only default consent command should exist in dataLayer prior to consent.
        expect(window.dataLayer?.some((entry) => entry.event === 'add_to_cart')).toBe(false);
        client.updateConsent({ analytics: true, marketing: true });
        const dl = window.dataLayer ?? [];
        const nullResetIdx = dl.findIndex((entry) => typeof entry === 'object' &&
            entry !== null &&
            'ecommerce' in entry &&
            entry.ecommerce === null);
        const addToCartIdx = dl.findIndex((entry) => typeof entry === 'object' &&
            entry !== null &&
            entry.event === 'add_to_cart');
        expect(nullResetIdx).toBeGreaterThan(-1);
        expect(addToCartIdx).toBeGreaterThan(nullResetIdx);
        const addEvent = dl[addToCartIdx];
        expect(addEvent.ecommerce.value).toBe(48);
        expect(addEvent.ecommerce.items[0]?.item_id).toBe('art-1');
        expect(client
            .getInspectorSnapshot()
            .gtm.tagInventory.find((t) => t.id === 'tag_legacy_meta_pixel')?.status).toBe('retired_to_sgtm');
        client.setPixelMigrationMode('legacy_client_pixels');
        expect(client
            .getInspectorSnapshot()
            .gtm.tagInventory.find((t) => t.id === 'tag_legacy_meta_pixel')?.status).toBe('active_legacy');
        client.destroy();
    });
});
//# sourceMappingURL=sdk.test.js.map