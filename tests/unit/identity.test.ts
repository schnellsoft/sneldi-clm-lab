import { describe, expect, it } from 'vitest';
import {
  IdentityGenerationError,
  createLabIdentity,
} from '../../src/core/identity.ts';

describe('createLabIdentity', () => {
  it('LAB011-AT-17: falls back to getRandomValues when randomUUID is unavailable', () => {
    const bytes = new Uint8Array(16).fill(7);
    const cryptoStub = {
      getRandomValues: <T extends ArrayBufferView>(array: T): T => {
        const view = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
        view.set(bytes.subarray(0, view.length));
        return array;
      },
    } as Crypto;

    const result = createLabIdentity(cryptoStub);
    expect(result.source).toBe('getRandomValues');
    expect(result.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('prefers randomUUID when available', () => {
    const cryptoStub = {
      randomUUID: () => '11111111-2222-4333-8444-555555555555',
      getRandomValues: () => {
        throw new Error('should not be called');
      },
    } as unknown as Crypto;

    const result = createLabIdentity(cryptoStub);
    expect(result).toEqual({
      id: '11111111-2222-4333-8444-555555555555',
      source: 'randomUUID',
    });
  });

  it('LAB011-AT-18: missing supported random sources produce deterministic failure', () => {
    expect(() => createLabIdentity({} as Crypto)).toThrow(IdentityGenerationError);
    expect(() => createLabIdentity(null)).toThrow(IdentityGenerationError);
  });
});
