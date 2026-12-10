import { describe, expect, it } from 'vitest';
import { createLogicalRoot } from '../../src/core/logical-root.ts';

describe('LogicalRoot', () => {
  it('LAB01-AT-01: creates an environment with identity', () => {
    const root = createLogicalRoot('env-1');
    expect(root.id).toBe('env-1');
    expect(root.snapshot()).toEqual({
      environmentId: 'env-1',
      members: [],
    });
  });

  it('LAB01-AT-06: duplicate registration is deterministic and non-destructive', () => {
    const root = createLogicalRoot('env-dup');
    expect(root.register({ instanceId: 'a1', tagName: 'lab-component-a' })).toEqual({
      ok: true,
    });
    expect(root.register({ instanceId: 'a1', tagName: 'lab-component-b' })).toEqual({
      ok: false,
      reason: 'duplicate-instance-id',
    });
    expect(root.resolveInstance('a1')?.tagName).toBe('lab-component-a');
  });

  it('LAB01-AT-07: unregister releases registration', () => {
    const root = createLogicalRoot();
    root.register({ instanceId: 'a1', tagName: 'lab-component-a' });
    expect(root.unregister('a1')).toBe(true);
    expect(root.resolveInstance('a1')).toBeUndefined();
    expect(root.snapshot().members).toEqual([]);
  });

  it('LAB01-AT-12: snapshot mutation cannot alter internal registry state', () => {
    const root = createLogicalRoot('env-snap');
    root.register({ instanceId: 'a1', tagName: 'lab-component-a' });

    const snap = root.snapshot();
    const mutableMembers = snap.members as Array<{ instanceId: string; tagName: string }>;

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
    root.register({ instanceId: 'creator', tagName: 'lab-component-a' });
    root.register({ instanceId: 'peer', tagName: 'lab-component-b' });

    root.unregister('creator');

    expect(root.id).toBe('env-persist');
    expect(root.resolveInstance('peer')).toEqual({
      instanceId: 'peer',
      tagName: 'lab-component-b',
    });
    expect(root.snapshot().environmentId).toBe('env-persist');
  });
});
