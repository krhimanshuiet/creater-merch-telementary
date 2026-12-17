import type { ClickIdContext } from './schemas';

/**
 * Formats a Meta _fbc cookie value strictly preserving case-sensitive fbclid.
 * Spec: fb.1.<creationTimeMs>.<fbclid>
 */
export function formatFbc(fbclid: string, timestampMs: number = Date.now()): string {
  const trimmed = fbclid.trim();
  return `fb.1.${timestampMs}.${trimmed}`;
}

/**
 * Generates a Meta _fbp browser identifier.
 * Spec: fb.1.<creationTimeMs>.<10-digit-random>
 */
export function generateFbp(
  timestampMs: number = Date.now(),
  random10Digit?: number,
): string {
  const rand =
    random10Digit ?? Math.floor(1_000_000_000 + Math.random() * 9_000_000_000);
  return `fb.1.${timestampMs}.${rand}`;
}

/**
 * Generates a deterministic deduplication key when a seed (e.g. orderId) is provided,
 * or a unique RFC-4122-like UUID for general events.
 */
export function generateEventId(deterministicSeed?: string): string {
  if (deterministicSeed && deterministicSeed.trim().length > 0) {
    const clean = deterministicSeed.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    return clean.startsWith('evt_') ? clean : `evt_${clean}`;
  }

  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `evt_${crypto.randomUUID()}`;
  }

  const rand = Math.random().toString(36).slice(2, 10);
  return `evt_${Date.now().toString(36)}_${rand}`;
}

/**
 * Extracts click IDs and UTM parameters from a URL search string without touching cookies.
 */
export function extractClickParamsFromSearch(search: string): Partial<ClickIdContext> {
  if (!search) return {};
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const fbclid = params.get('fbclid') ?? undefined;
  const gclid = params.get('gclid') ?? undefined;
  const ttclid = params.get('ttclid') ?? undefined;
  const utmSource = params.get('utm_source') ?? undefined;
  const utmMedium = params.get('utm_medium') ?? undefined;
  const utmCampaign = params.get('utm_campaign') ?? undefined;

  return {
    ...(fbclid ? { fbclid } : {}),
    ...(gclid ? { gclid } : {}),
    ...(ttclid ? { ttclid } : {}),
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
  };
}

/**
 * Checks whether an existing _fbc value already carries the same fbclid,
 * preventing unnecessary timestamp churn on repeat page loads.
 */
export function fbcMatchesFbclid(existingFbc: string | null | undefined, fbclid: string): boolean {
  if (!existingFbc) return false;
  const parts = existingFbc.split('.');
  if (parts.length < 4) return false;
  const existingClickId = parts.slice(3).join('.');
  return existingClickId === fbclid.trim();
}
