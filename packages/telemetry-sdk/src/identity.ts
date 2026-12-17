import type { SafeStorage } from './storage';

const ANON_ID_COOKIE = '_cm_anon_id';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export interface ExternalId {
  type: string;
  id: string;
}

export function normalizeEmailForHash(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Hashes normalized PII with SHA-256 hex using Web Crypto API.
 */
export async function sha256Hex(raw: string): Promise<string> {
  const normalized = raw.trim().toLowerCase();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Deterministic lightweight fallback only if crypto.subtle is absent in non-secure test contexts.
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export class IdentityManager {
  private memoryAnonymousId: string;
  private userId: string | null = null;
  private traits: Record<string, unknown> = {};
  private hashedEmail: string | undefined;
  private externalIds: ExternalId[] = [];

  constructor(
    private readonly storage: SafeStorage,
    private readonly idPlusPartnerId: string,
    private readonly cookieDomain?: string,
  ) {
    const existing = this.storage.getCookie(ANON_ID_COOKIE);
    this.memoryAnonymousId = existing ?? this.generateUuid();
  }

  private generateUuid(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  getAnonymousId(allowPersistence: boolean): string | null {
    if (!allowPersistence) {
      return null;
    }

    const persisted = this.storage.getCookie(ANON_ID_COOKIE);
    if (persisted) {
      this.memoryAnonymousId = persisted;
      return persisted;
    }

    this.storage.setCookie(ANON_ID_COOKIE, this.memoryAnonymousId, {
      maxAgeSeconds: ONE_YEAR_SECONDS,
      domain: this.cookieDomain,
      sameSite: 'Lax',
    });
    return this.memoryAnonymousId;
  }

  peekMemoryAnonymousId(): string {
    return this.memoryAnonymousId;
  }

  getUserId(): string | null {
    return this.userId;
  }

  getTraits(): Record<string, unknown> {
    return { ...this.traits };
  }

  getHashedEmail(): string | undefined {
    return this.hashedEmail;
  }

  getExternalIds(): ExternalId[] {
    return [...this.externalIds];
  }

  async identify(
    userId: string,
    traits: Record<string, unknown> = {},
    rawEmail?: string,
  ): Promise<void> {
    this.userId = userId;
    this.traits = { ...this.traits, ...traits };

    if (rawEmail && rawEmail.trim().length > 0) {
      this.hashedEmail = await sha256Hex(normalizeEmailForHash(rawEmail));
      this.upsertExternalId('idplus_email_sha256', this.hashedEmail);
    }

    this.upsertExternalId(
      this.idPlusPartnerId,
      `idp_${userId}_${this.memoryAnonymousId.slice(0, 8)}`,
    );
  }

  alias(newUserId: string): { previousId: string; userId: string } {
    const previousId = this.userId ?? this.memoryAnonymousId;
    this.userId = newUserId;
    this.upsertExternalId(
      this.idPlusPartnerId,
      `idp_${newUserId}_${this.memoryAnonymousId.slice(0, 8)}`,
    );
    return { previousId, userId: newUserId };
  }

  private upsertExternalId(type: string, id: string): void {
    const idx = this.externalIds.findIndex((item) => item.type === type);
    if (idx >= 0) {
      this.externalIds[idx] = { type, id };
    } else {
      this.externalIds.push({ type, id });
    }
  }

  clearPersistedIdentity(): void {
    this.storage.deleteCookie(ANON_ID_COOKIE, { domain: this.cookieDomain });
  }

  resetAll(): void {
    this.clearPersistedIdentity();
    this.memoryAnonymousId = this.generateUuid();
    this.userId = null;
    this.traits = {};
    this.hashedEmail = undefined;
    this.externalIds = [];
  }
}
