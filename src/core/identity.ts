export type IdentitySource = 'randomUUID' | 'getRandomValues';

export class IdentityGenerationError extends Error {
  constructor(message = 'No supported secure random source available') {
    super(message);
    this.name = 'IdentityGenerationError';
  }
}

function formatUuidV4(bytes: Uint8Array): string {
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Portable lab identity generation.
 * Prefers crypto.randomUUID(); falls back to crypto.getRandomValues().
 * Does not use Math.random() or timestamps as the sole source.
 * Generated identities are not authentication credentials.
 */
/**
 * @param cryptoImpl Pass an explicit Crypto implementation for tests.
 *   Omit to use globalThis.crypto. Pass `null` to simulate a missing crypto object.
 */
export function createLabIdentity(
  cryptoImpl: Crypto | null = globalThis.crypto ?? null,
): { id: string; source: IdentitySource } {
  if (cryptoImpl && typeof cryptoImpl.randomUUID === 'function') {
    return { id: cryptoImpl.randomUUID(), source: 'randomUUID' };
  }

  if (cryptoImpl && typeof cryptoImpl.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoImpl.getRandomValues(bytes);
    // RFC 4122 version 4 / variant bits
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    return { id: formatUuidV4(bytes), source: 'getRandomValues' };
  }

  throw new IdentityGenerationError();
}
