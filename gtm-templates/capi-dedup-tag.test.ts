import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const templateSource = fs.readFileSync(
  path.resolve(process.cwd(), 'gtm-templates/capi-dedup-tag.js'),
  'utf8',
);

interface MockSandboxOptions {
  eventData: Record<string, unknown>;
  cookies?: Record<string, string[]>;
  templateFields?: Record<string, unknown>;
}

function executeSandboxedTemplate(opts: MockSandboxOptions) {
  const gtmOnSuccess = vi.fn();
  const gtmOnFailure = vi.fn();
  const setCookie = vi.fn();
  const logToConsole = vi.fn();
  const sendHttpRequest = vi.fn(
    (
      _url: string,
      callback: (statusCode: number, headers: Record<string, string>, body: string) => void,
    ) => {
      callback(200, {}, '{"events_received":1}');
    },
  );

  const apiMap: Record<string, unknown> = {
    getAllEventData: () => opts.eventData,
    getCookieValues: (name: string) => opts.cookies?.[name] ?? [],
    setCookie,
    sendHttpRequest,
    sha256Sync: (val: string) => createHash('sha256').update(val).digest('hex'),
    logToConsole,
    getTimestampMillis: () => 1700000000500,
    makeInteger: (num: number) => Math.floor(num),
    JSON,
  };

  const sandboxRequire = (moduleName: string) => {
    if (!(moduleName in apiMap)) {
      throw new Error(`Sandbox permission error: unauthorized require('${moduleName}')`);
    }
    return apiMap[moduleName];
  };

  const sandboxGlobals = {
    require: sandboxRequire,
    data: {
      pixelId: '1234567890',
      accessToken: 'secret_token',
      capiEndpoint: 'https://capi.example.com/events',
      refreshFirstPartyCookies: true,
      gtmOnSuccess,
      gtmOnFailure,
      ...opts.templateFields,
    },
    // Intentionally omit window, document, fetch, eval.
  };

  const wrapped = `(function() {\n${templateSource}\n})()`;
  vm.runInNewContext(wrapped, sandboxGlobals);

  return {
    gtmOnSuccess,
    gtmOnFailure,
    setCookie,
    sendHttpRequest,
    logToConsole,
  };
}

describe('sGTM Sandboxed JS Custom Template (capi-dedup-tag.js)', () => {
  it('blocks outbound CAPI requests when ad_storage consent is denied', () => {
    const res = executeSandboxedTemplate({
      eventData: {
        'x-consent-ad-storage': 'denied',
        event_name: 'Purchase',
        event_id: 'evt_order_100',
      },
    });

    expect(res.sendHttpRequest).not.toHaveBeenCalled();
    expect(res.setCookie).not.toHaveBeenCalled();
    expect(res.gtmOnSuccess).toHaveBeenCalledTimes(1);
    expect(res.gtmOnFailure).not.toHaveBeenCalled();
  });

  it('dispatches deduplicated CAPI payload with SHA-256 PII and seconds timestamp when consented', () => {
    const res = executeSandboxedTemplate({
      eventData: {
        'x-consent-ad-storage': 'granted',
        event_name: 'Purchase',
        event_id: 'evt_order_42_purchase',
        transaction_id: 'order_42',
        value: 64.5,
        currency: 'USD',
        user_email: '  Buyer@RedbubbleSim.com ',
        ip_override: '203.0.113.10',
        user_agent: 'Mozilla/5.0',
        page_location: 'https://merch.example.com/checkout',
      },
      cookies: {
        _fbp: ['fb.1.1700000000000.1234567890'],
        _fbc: ['fb.1.1700000000000.IwAR_Click_99'],
      },
    });

    expect(res.gtmOnSuccess).toHaveBeenCalledTimes(1);
    expect(res.sendHttpRequest).toHaveBeenCalledTimes(1);
    expect(res.setCookie).toHaveBeenCalledWith(
      '_fbc',
      'fb.1.1700000000000.IwAR_Click_99',
      expect.objectContaining({ httpOnly: true, secure: true, sameSite: 'Lax' }),
    );

    const call = res.sendHttpRequest.mock.calls[0];
    const body = JSON.parse(String(call?.[3]));
    const event = body.data[0];

    expect(event.event_id).toBe('evt_order_42_purchase');
    expect(event.event_time).toBe(1700000000); // Seconds, not milliseconds!
    expect(event.user_data.em[0]).toBe(
      createHash('sha256').update('buyer@redbubblesim.com').digest('hex'),
    );
    expect(event.user_data.fbc).toBe('fb.1.1700000000000.IwAR_Click_99');
  });

  it('fails gracefully when deterministic event_id is missing', () => {
    const res = executeSandboxedTemplate({
      eventData: {
        'x-consent-ad-storage': 'granted',
        event_name: 'Purchase',
      },
    });

    expect(res.sendHttpRequest).not.toHaveBeenCalled();
    expect(res.gtmOnFailure).toHaveBeenCalledTimes(1);
  });
});
