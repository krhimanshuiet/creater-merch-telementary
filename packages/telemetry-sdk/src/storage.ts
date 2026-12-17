export interface CookieWriteOptions {
  maxAgeSeconds?: number;
  path?: string;
  domain?: string;
  sameSite?: 'Lax' | 'Strict' | 'None';
  secure?: boolean;
}

/**
 * Resilient storage & cookie helper that fails over cleanly to an in-memory map
 * when browser storage is blocked (e.g., Safari Private Mode, full quota, or SSR).
 */
export class SafeStorage {
  private memoryStore = new Map<string, string>();
  private memoryCookies = new Map<string, string>();

  getItem(key: string): string | null {
    if (typeof window !== 'undefined') {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      } catch {
        // Fallback silently to in-memory map on SecurityError / QuotaExceededError.
      }
    }
    return this.memoryStore.get(key) ?? null;
  }

  setItem(key: string, value: string): boolean {
    this.memoryStore.set(key, value);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  removeItem(key: string): void {
    this.memoryStore.delete(key);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage restrictions.
      }
    }
  }

  getCookie(name: string): string | null {
    if (typeof document !== 'undefined') {
      try {
        const pairs = document.cookie ? document.cookie.split('; ') : [];
        for (const pair of pairs) {
          const idx = pair.indexOf('=');
          if (idx === -1) continue;
          const k = decodeURIComponent(pair.slice(0, idx));
          if (k === name) {
            return decodeURIComponent(pair.slice(idx + 1));
          }
        }
      } catch {
        // Fallback to memory cookies.
      }
    }
    return this.memoryCookies.get(name) ?? null;
  }

  setCookie(name: string, value: string, options: CookieWriteOptions = {}): void {
    this.memoryCookies.set(name, value);
    if (typeof document === 'undefined') return;

    try {
      const parts = [
        `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
        `Path=${options.path ?? '/'}`,
        `SameSite=${options.sameSite ?? 'Lax'}`,
      ];

      if (options.maxAgeSeconds !== undefined) {
        parts.push(`Max-Age=${Math.floor(options.maxAgeSeconds)}`);
      }
      if (options.domain) {
        parts.push(`Domain=${options.domain}`);
      }
      if (options.secure || (typeof location !== 'undefined' && location.protocol === 'https:')) {
        parts.push('Secure');
      }

      document.cookie = parts.join('; ');
    } catch {
      // Never crash storefront when cookie writes are restricted.
    }
  }

  deleteCookie(name: string, options: Pick<CookieWriteOptions, 'path' | 'domain'> = {}): void {
    this.memoryCookies.delete(name);
    if (typeof document === 'undefined') return;

    try {
      const parts = [
        `${encodeURIComponent(name)}=`,
        `Path=${options.path ?? '/'}`,
        'Max-Age=0',
        'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
        'SameSite=Lax',
      ];
      if (options.domain) {
        parts.push(`Domain=${options.domain}`);
      }
      document.cookie = parts.join('; ');
    } catch {
      // Ignore cookie errors.
    }
  }

  listClientCookies(): Record<string, string> {
    const result: Record<string, string> = {};
    if (typeof document !== 'undefined') {
      try {
        const pairs = document.cookie ? document.cookie.split('; ') : [];
        for (const pair of pairs) {
          const idx = pair.indexOf('=');
          if (idx === -1) continue;
          const k = decodeURIComponent(pair.slice(0, idx));
          result[k] = decodeURIComponent(pair.slice(idx + 1));
        }
      } catch {
        // Ignore.
      }
    }
    return result;
  }
}
