import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const clientTemplateSource = fs.readFileSync(
  path.resolve(process.cwd(), 'gtm-templates/client-datalayer-bridge-tag.js'),
  'utf8',
);

interface ClientSandboxOptions {
  dataLayerValues: Record<string, unknown>;
  windowValues?: Record<string, unknown>;
  consent?: Record<string, boolean>;
  templateFields?: Record<string, unknown>;
}

function executeClientTemplate(opts: ClientSandboxOptions) {
  const gtmOnSuccess = vi.fn();
  const gtmOnFailure = vi.fn();
  const logToConsole = vi.fn();
  const callInWindow = vi.fn(() => true);
  const sendPixel = vi.fn((_url: string, onSuccess: () => void) => {
    onSuccess();
  });

  const apiMap: Record<string, unknown> = {
    copyFromDataLayer: (key: string) => opts.dataLayerValues[key],
    copyFromWindow: (key: string) => opts.windowValues?.[key],
    callInWindow,
    isConsentGranted: (key: string) => opts.consent?.[key] ?? false,
    sendPixel,
    logToConsole,
    JSON,
  };

  const sandboxRequire = (moduleName: string) => {
    if (!(moduleName in apiMap)) {
      throw new Error(`Client GTM permission violation: unauthorized require('${moduleName}')`);
    }
    return apiMap[moduleName];
  };

  const sandboxGlobals = {
    require: sandboxRequire,
    data: {
      migrationMode: 'migrated_sgtm_cloud',
      legacyPixelEndpoint: 'https://legacy-pixel.example.com/tr',
      gtmOnSuccess,
      gtmOnFailure,
      ...opts.templateFields,
    },
  };

  vm.runInNewContext(`(function() {\n${clientTemplateSource}\n})()`, sandboxGlobals);

  return {
    gtmOnSuccess,
    gtmOnFailure,
    callInWindow,
    sendPixel,
    logToConsole,
  };
}

describe('Client-Side GTM Sandboxed JS Custom Template (client-datalayer-bridge-tag.js)', () => {
  it('blocks execution when both analytics_storage and ad_storage are denied', () => {
    const res = executeClientTemplate({
      consent: { analytics_storage: false, ad_storage: false },
      dataLayerValues: { event: 'add_to_cart', event_id: 'evt_1' },
    });

    expect(res.sendPixel).not.toHaveBeenCalled();
    expect(res.callInWindow).not.toHaveBeenCalled();
    expect(res.gtmOnSuccess).toHaveBeenCalledTimes(1);
    expect(res.gtmOnFailure).not.toHaveBeenCalled();
  });

  it('aborts with gtmOnFailure when deterministic event_id is missing from dataLayer', () => {
    const res = executeClientTemplate({
      consent: { analytics_storage: true, ad_storage: true },
      dataLayerValues: { event: 'add_to_cart' },
    });

    expect(res.callInWindow).not.toHaveBeenCalled();
    expect(res.gtmOnFailure).toHaveBeenCalledTimes(1);
  });

  it('routes typed GA4 dataLayer payload to 1P/sGTM bridge without legacy pixel in migrated mode', () => {
    const res = executeClientTemplate({
      consent: { analytics_storage: true, ad_storage: true },
      dataLayerValues: {
        event: 'add_to_cart',
        event_id: 'evt_cart_99',
        brand_id: 'redbubble',
        ecommerce: {
          currency: 'USD',
          value: 48,
          items: [{ item_id: 'art-space-cat', item_name: 'Space Cat Hoodie', price: 48 }],
        },
      },
      windowValues: {
        __CM_PIXEL_MIGRATION_MODE__: 'migrated_sgtm_cloud',
      },
    });

    expect(res.sendPixel).not.toHaveBeenCalled();
    expect(res.callInWindow).toHaveBeenCalledTimes(1);
    const dispatched = JSON.parse(String(res.callInWindow.mock.calls[0]?.[1]));
    expect(dispatched.eventId).toBe('evt_cart_99');
    expect(dispatched.ecommerce.value).toBe(48);
    expect(res.gtmOnSuccess).toHaveBeenCalledTimes(1);
  });

  it('fires legacy pixel only when migrationMode is legacy_client_pixels and ad_storage is granted', () => {
    const res = executeClientTemplate({
      consent: { analytics_storage: true, ad_storage: true },
      dataLayerValues: {
        event: 'purchase',
        event_id: 'evt_ord_7_purchase',
        ecommerce: { currency: 'USD', value: 64.5 },
      },
      windowValues: {
        __CM_PIXEL_MIGRATION_MODE__: 'legacy_client_pixels',
      },
    });

    expect(res.sendPixel).toHaveBeenCalledTimes(1);
    expect(res.sendPixel.mock.calls[0]?.[0]).toContain('ev=purchase&eid=evt_ord_7_purchase&v=64.5');
    expect(res.gtmOnSuccess).toHaveBeenCalledTimes(1);
  });
});
