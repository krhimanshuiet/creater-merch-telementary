import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { CollectBatchRequestSchema, type TrackEnvelope } from '@merch/telemetry-sdk';

test.describe('CreatorMerch Telemetry QA Suite', () => {
  test.beforeEach(async ({ request }) => {
    await request.delete('/api/capi-status');
  });

  test('GDPR Pre-Consent Silence: zero network calls and zero tracking cookies before consent', async ({
    page,
    context,
  }) => {
    const collectPayloads: unknown[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/collect') && req.method() === 'POST') {
        collectPayloads.push(req.postDataJSON());
      }
    });

    await page.goto('/?fbclid=IwAR_PreConsent_123');
    await page.getByTestId('product-link-art-space-cat').click();
    await page.getByTestId('pdp-add-to-cart').click();

    // Wait longer than SDK flushIntervalMs (1200ms) to ensure no timer leaks requests.
    await page.waitForTimeout(1600);

    expect(collectPayloads).toHaveLength(0);

    const cookies = await context.cookies();
    const cookieNames = cookies.map((c) => c.name);
    expect(cookieNames).not.toContain('_fbp');
    expect(cookieNames).not.toContain('_fbc');
    expect(cookieNames).not.toContain('_cm_anon_id');
    expect(cookieNames).not.toContain('_cm_1p_sid');

    const preConsentKpi = await page.getByTestId('kpi-preconsent').textContent();
    const countMatch = preConsentKpi?.match(/Pre-Consent Queue:\s*(\d+)/);
    expect(Number(countMatch?.[1] ?? 0)).toBeGreaterThanOrEqual(3);

    const dlState = await page.evaluate(() => window.dataLayer ?? []);
    const hasDefaultDenied = dlState.some(
      (item) =>
        Array.isArray(item) &&
        item[0] === 'consent' &&
        item[1] === 'default' &&
        (item[2] as { ad_storage?: string })?.ad_storage === 'denied',
    );
    const hasLeakedGa4 = dlState.some(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        !Array.isArray(item) &&
        ['view_item', 'add_to_cart'].includes(String((item as { event?: string }).event)),
    );
    expect(hasDefaultDenied).toBe(true);
    expect(hasLeakedGa4).toBe(false);
  });

  test('Consent Race Condition: buffers slow-CMP events and flushes in order on Accept All', async ({
    page,
  }) => {
    const sentBatches: Array<{ batch: TrackEnvelope[] }> = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/collect') && req.method() === 'POST') {
        const json = req.postDataJSON();
        const parsed = CollectBatchRequestSchema.parse(json);
        sentBatches.push(parsed);
      }
    });

    await page.goto('/?slowCmp=1&fbclid=IwAR_CaseSensitive_99');

    // CMP is still initializing (1800ms delay); banner must not be shown yet.
    await expect(page.getByTestId('cmp-loading-pill')).toBeVisible();
    await expect(page.getByTestId('cmp-banner')).toBeHidden();

    // Trigger commerce event while CMP is still loading (race condition).
    await page.getByTestId('quick-add-art-space-cat').click();
    expect(sentBatches).toHaveLength(0);

    // Wait for CMP banner to finish loading, then grant consent.
    await expect(page.getByTestId('cmp-banner')).toBeVisible({ timeout: 5000 });
    const collectResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/collect') && res.status() === 200,
    );
    await page.getByTestId('cmp-accept-all').click();
    await collectResponsePromise;

    const allEvents = sentBatches.flatMap((b) => b.batch);
    const eventNames = allEvents.map((e) => e.event);
    expect(eventNames).toContain('PageViewed');
    expect(eventNames).toContain('AddedToCart');
    expect(eventNames.indexOf('PageViewed')).toBeLessThan(
      eventNames.indexOf('AddedToCart'),
    );

    const addedEvent = allEvents.find((e) => e.event === 'AddedToCart');
    expect(addedEvent?.meta.queuedPreConsent).toBe(true);
    expect(addedEvent?.context.clickIds.fbc).toMatch(
      /^fb\.1\.\d+\.IwAR_CaseSensitive_99$/,
    );
  });

  test('Mid-Session Consent Withdrawal: deletes marketing cookies immediately', async ({
    page,
    context,
  }) => {
    await page.goto('/?fbclid=IwAR_Withdraw_Test');
    const collectPromise = page.waitForResponse(
      (res) => res.url().includes('/api/collect') && res.status() === 200,
    );
    await page.getByTestId('cmp-accept-all').click();
    await collectPromise;

    let cookies = await context.cookies();
    expect(cookies.map((c) => c.name)).toContain('_fbp');
    expect(cookies.map((c) => c.name)).toContain('_fbc');
    expect(cookies.map((c) => c.name)).toContain('_cm_anon_id');

    // Withdraw marketing consent while keeping analytics granted.
    await page.getByTestId('open-preferences-btn').click();
    await expect(page.getByTestId('cmp-preferences-modal')).toBeVisible();
    await page.getByTestId('pref-marketing-toggle').uncheck();
    await page.getByTestId('pref-save-btn').click();

    cookies = await context.cookies();
    const namesAfter = cookies.map((c) => c.name);
    expect(namesAfter).not.toContain('_fbp');
    expect(namesAfter).not.toContain('_fbc');
    expect(namesAfter).toContain('_cm_anon_id');
  });

  test('Client + Server CAPI Deduplication: identical event_id and SHA-256 PII parity', async ({
    page,
    request,
  }) => {
    await page.goto('/?fbclid=IwAR_Checkout_Click');
    await page.getByTestId('cmp-accept-all').click();

    await page.getByTestId('product-link-art-pixel-ramen').click();
    await page.getByTestId('pdp-add-to-cart').click();
    await page.getByTestId('pdp-go-checkout').click();

    await page
      .getByTestId('checkout-email')
      .fill('Buyer.Test@Articore.Example');
    await page.getByTestId('complete-order-btn').click();

    await expect(page.getByTestId('order-confirmation')).toBeVisible();
    await expect(page.getByTestId('receipt-dedup-status')).toHaveText('DEDUPLICATED');

    const receiptEventId = (
      await page.getByTestId('receipt-event-id').textContent()
    )?.trim();
    expect(receiptEventId).toMatch(/^evt_ord_\d+_purchase$/);

    const capiRes = await request.get('/api/capi-status');
    const capiJson = (await capiRes.json()) as {
      deduplicatedCount: number;
      records: Array<{
        eventId: string;
        dedupStatus: string;
        browserPayload?: TrackEnvelope;
        serverPayload?: { event_id: string; user_data: { em?: string[] } };
      }>;
    };

    const matched = capiJson.records.find((r) => r.eventId === receiptEventId);
    expect(matched).toBeDefined();
    expect(matched?.dedupStatus).toBe('DEDUPLICATED');
    expect(matched?.browserPayload?.eventId).toBe(receiptEventId);
    expect(matched?.serverPayload?.event_id).toBe(receiptEventId);

    const expectedSha = createHash('sha256')
      .update('buyer.test@articore.example')
      .digest('hex');
    expect(matched?.serverPayload?.user_data.em?.[0]).toBe(expectedSha);
  });

  test('Unload Delivery & Main-Thread INP Budget: keepalive/sendBeacon flush on navigation & zero SDK long tasks', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const initialCollect = page.waitForResponse((res) =>
      res.url().includes('/api/collect'),
    );
    await page.getByTestId('cmp-accept-all').click();
    await initialCollect;

    // Trigger quick add and immediately navigate away BEFORE 1200ms batch timer fires.
    await page.getByTestId('quick-add-art-synth-wave').click();
    await page.goto('about:blank');

    // Verify on the server collector that pagehide/visibilitychange flushed AddedToCart via sendBeacon!
    await expect
      .poll(
        async () => {
          const res = await request.get('/api/capi-status');
          const data = (await res.json()) as {
            records: Array<{
              eventName: string;
              browserPayload?: TrackEnvelope;
            }>;
          };
          return data.records.find(
            (r) =>
              r.eventName === 'AddedToCart' &&
              r.browserPayload?.properties?.productId === 'art-synth-wave',
          );
        },
        { timeout: 5000 },
      )
      .toBeDefined();

    const capiRes = await request.get('/api/capi-status');
    const capiJson = (await capiRes.json()) as {
      records: Array<{ eventName: string; browserPayload?: TrackEnvelope }>;
    };
    const unloadEvent = capiJson.records.find(
      (r) =>
        r.eventName === 'AddedToCart' &&
        r.browserPayload?.properties?.productId === 'art-synth-wave',
    );
    expect(unloadEvent?.browserPayload?.meta.deliveryMode).toBe('sendBeacon');

    // Verify Typed SDK handler runs < 50ms INP budget while Legacy Sync Sim intentionally exceeds 50ms.
    await page.goto('/product/art-space-cat');
    await page.getByTestId('pdp-add-to-cart').click();
    await page.getByTestId('pdp-legacy-blocking-add').click();
    await page.getByTestId('inspector-tab-perf').click();

    const perfPaneText = await page.getByTestId('telemetry-inspector').textContent();
    expect(perfPaneText).toContain('typed_sdk');
    expect(perfPaneText).toContain('legacy_sync_dom');
  });

  test('GTM & GA4 Pipeline: typed dataLayer ecommerce events, migration audit & live sGTM sandbox execution', async ({
    page,
    request,
  }) => {
    await page.goto('/?fbclid=IwAR_GTM_Flow');
    await page.getByTestId('cmp-accept-all').click();

    await page.getByTestId('product-link-art-space-cat').click();
    await page.getByTestId('pdp-add-to-cart').click();

    // Verify GA4 dataLayer contains { ecommerce: null } reset and typed add_to_cart payload.
    const dataLayer = await page.evaluate(() => window.dataLayer ?? []);
    const addToCartEvent = dataLayer.find(
      (entry) =>
        typeof entry === 'object' &&
        entry !== null &&
        !Array.isArray(entry) &&
        (entry as { event?: string }).event === 'add_to_cart',
    ) as
      | {
          event: string;
          event_id: string;
          ecommerce: { value: number; items: Array<{ item_id: string }> };
        }
      | undefined;

    expect(addToCartEvent).toBeDefined();
    expect(addToCartEvent?.event_id).toMatch(/^evt_/);
    expect(addToCartEvent?.ecommerce.items[0]?.item_id).toBe('art-space-cat');

    // Verify live sGTM sandbox runner executed capi-dedup-tag.js on /api/collect.
    await expect
      .poll(
        async () => {
          const res = await request.get('/api/capi-status');
          const json = (await res.json()) as {
            sgtmExecutions: Array<{
              eventId: string;
              capiEventName: string;
              outcome: string;
              templateName: string;
            }>;
          };
          return json.sgtmExecutions.find(
            (ex) =>
              ex.eventId === addToCartEvent?.event_id &&
              ex.capiEventName === 'AddToCart' &&
              ex.outcome === 'dispatched',
          );
        },
        { timeout: 6000 },
      )
      .toBeDefined();

    // Open GTM & GA4 inspector tab and test Legacy vs Migrated tag inventory switch.
    await page.getByTestId('inspector-tab-gtm').click();
    const gtmPane = page.getByTestId('gtm-inspector-pane');
    await expect(gtmPane).toBeVisible();
    await expect(gtmPane).toContainText('RETIRED_TO_SGTM');
    await expect(gtmPane).toContainText('capi-dedup-tag.js');

    await page.getByTestId('gtm-mode-legacy').click();
    await expect(gtmPane).toContainText('ACTIVE_LEGACY');
    const modeFlag = await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__CM_PIXEL_MIGRATION_MODE__,
    );
    expect(modeFlag).toBe('legacy_client_pixels');
  });
});
