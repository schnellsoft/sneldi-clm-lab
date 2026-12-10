import { describe, expect, it } from 'vitest';
import { createLogicalRoot } from '../../src/core/logical-root.ts';
import {
  CLM_PROTOCOL_ID,
  CLM_PROTOCOL_VERSION,
} from '../../src/core/protocol.ts';

describe('LogicalRoot', () => {
  it('LAB01-AT-01: creates an environment with identity', () => {
    const root = createLogicalRoot('env-1');
    expect(root.id).toBe('env-1');
    expect(root.snapshot()).toEqual({
      environmentId: 'env-1',
      protocolId: CLM_PROTOCOL_ID,
      protocolVersion: CLM_PROTOCOL_VERSION,
      members: [],
    });
  });

  it('LAB01-AT-06: duplicate registration is deterministic and non-destructive', () => {
    const root = createLogicalRoot('env-dup');
    const first = root.register({
      instanceId: 'a1',
      tagName: 'lab-component-a',
    });
    expect(first.ok).toBe(true);
    expect(
      root.register({ instanceId: 'a1', tagName: 'lab-component-b' }),
    ).toEqual({
      ok: false,
      reason: 'duplicate-instance-id',
    });
    expect(root.resolveInstance('a1')?.tagName).toBe('lab-component-a');
  });

  it('LAB01-AT-07: ownership release unregisters membership', () => {
    const root = createLogicalRoot();
    const result = root.register({
      instanceId: 'a1',
      tagName: 'lab-component-a',
    });
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(result.handle.release()).toBe(true);
    expect(root.resolveInstance('a1')).toBeUndefined();
    expect(root.snapshot().members).toEqual([]);
  });

  it('LAB01-AT-12 / LAB011-AT-21: snapshot mutation cannot alter internal registry state', () => {
    const root = createLogicalRoot('env-snap');
    root.register({ instanceId: 'a1', tagName: 'lab-component-a' });

    const snap = root.snapshot();
    const mutableMembers = snap.members as Array<{
      instanceId: string;
      tagName: string;
    }>;

    expect(() => {
      mutableMembers.push({ instanceId: 'hack', tagName: 'lab-component-b' });
    }).toThrow();

    expect(root.snapshot().members).toEqual([
      { instanceId: 'a1', tagName: 'lab-component-a' },
    ]);
    expect(root.resolveInstance('hack')).toBeUndefined();
  });

  it('LAB01-AT-13: removing creator membership does not invalidate the environment', () => {
    const root = createLogicalRoot('env-persist');
    const creator = root.register({
      instanceId: 'creator',
      tagName: 'lab-component-a',
    });
    root.register({ instanceId: 'peer', tagName: 'lab-component-b' });
    if (!creator.ok) {
      throw new Error('expected success');
    }
    creator.handle.release();

    expect(root.id).toBe('env-persist');
    expect(root.resolveInstance('peer')).toEqual({
      instanceId: 'peer',
      tagName: 'lab-component-b',
    });
    expect(root.snapshot().environmentId).toBe('env-persist');
  });

  it('does not expose identity-only unregister on the public root', () => {
    const root = createLogicalRoot('env-api');
    expect(
      'unregister' in root &&
        typeof (root as { unregister?: unknown }).unregister === 'function',
    ).toBe(false);
  });
});
