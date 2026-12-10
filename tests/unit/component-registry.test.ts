import { describe, expect, it } from 'vitest';
import { ComponentRegistry } from '../../src/core/component-registry.ts';

describe('ComponentRegistry', () => {
  it('LAB01-AT-05/06 + LAB011-AT-06: registers once and returns ownership handle', () => {
    const registry = new ComponentRegistry();

    const first = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }
    expect(first.handle.instanceId).toBe('x');

    expect(
      registry.register({ instanceId: 'x', tagName: 'lab-component-b' }),
    ).toEqual({ ok: false, reason: 'duplicate-instance-id' });

    expect(registry.resolve('x')).toEqual({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    expect(registry.size).toBe(1);
  });

  it('LAB011-AT-07: duplicate registration cannot release the original', () => {
    const registry = new ComponentRegistry();
    const first = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    const dup = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-b',
    });
    expect(dup.ok).toBe(false);
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }
    expect(first.handle.release()).toBe(true);
    expect(registry.resolve('x')).toBeUndefined();
  });

  it('LAB011-AT-08: repeated release is harmless', () => {
    const registry = new ComponentRegistry();
    const result = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(result.handle.release()).toBe(true);
    expect(result.handle.release()).toBe(false);
    expect(result.handle.release()).toBe(false);
  });

  it('LAB011-AT-09: stale handle cannot release a replacement registration', () => {
    const registry = new ComponentRegistry();
    const first = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    if (!first.ok) {
      throw new Error('expected success');
    }
    expect(first.handle.release()).toBe(true);

    const second = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-b',
    });
    if (!second.ok) {
      throw new Error('expected success');
    }

    expect(first.handle.release()).toBe(false);
    expect(registry.resolve('x')?.tagName).toBe('lab-component-b');
    expect(second.handle.release()).toBe(true);
  });

  it('LAB01-AT-07: release removes membership', () => {
    const registry = new ComponentRegistry();
    const result = registry.register({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(result.handle.release()).toBe(true);
    expect(registry.resolve('x')).toBeUndefined();
    expect(registry.size).toBe(0);
  });
});
