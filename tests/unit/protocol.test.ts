import { describe, expect, it } from 'vitest';
import { createLogicalRoot } from '../../src/core/logical-root.ts';
import {
  CLM_PROTOCOL_ID,
  CLM_PROTOCOL_VERSION,
  validateLogicalRoot,
} from '../../src/core/protocol.ts';

describe('protocol validation', () => {
  it('LAB011-AT-01: compatible roots are accepted', () => {
    const root = createLogicalRoot('ok');
    expect(validateLogicalRoot(root)).toEqual({ ok: true });
    expect(root.protocolId).toBe(CLM_PROTOCOL_ID);
    expect(root.protocolVersion).toBe(CLM_PROTOCOL_VERSION);
  });

  it('LAB011-AT-02: unsupported protocol versions are rejected', () => {
    const root = createLogicalRoot('v');
    const bad = {
      ...root,
      protocolVersion: 999,
      register: root.register.bind(root),
      resolveInstance: root.resolveInstance.bind(root),
      snapshot: root.snapshot.bind(root),
    };
    Object.defineProperty(bad, 'protocolId', { value: CLM_PROTOCOL_ID });
    Object.defineProperty(bad, 'id', { value: 'v' });
    expect(validateLogicalRoot(bad)).toEqual({
      ok: false,
      reason: 'unsupported-protocol-version',
    });
  });

  it('LAB011-AT-03: incomplete or invalid root interfaces are rejected', () => {
    expect(validateLogicalRoot(null)).toEqual({
      ok: false,
      reason: 'not-an-object',
    });
    expect(
      validateLogicalRoot({
        protocolId: CLM_PROTOCOL_ID,
        protocolVersion: CLM_PROTOCOL_VERSION,
        id: 'x',
      }),
    ).toEqual({ ok: false, reason: 'incomplete-interface' });
  });
});
