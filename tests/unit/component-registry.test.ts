import { describe, expect, it } from 'vitest';
import { ComponentRegistry } from '../../src/core/component-registry.ts';

describe('ComponentRegistry', () => {
  it('LAB01-AT-05/06: registers once and rejects duplicate ids without overwrite', () => {
    const registry = new ComponentRegistry();

    expect(
      registry.register({ instanceId: 'x', tagName: 'lab-component-a' }),
    ).toEqual({ ok: true });

    expect(
      registry.register({ instanceId: 'x', tagName: 'lab-component-b' }),
    ).toEqual({ ok: false, reason: 'duplicate-instance-id' });

    expect(registry.resolve('x')).toEqual({
      instanceId: 'x',
      tagName: 'lab-component-a',
    });
    expect(registry.size).toBe(1);
  });

  it('LAB01-AT-07: unregister removes membership', () => {
    const registry = new ComponentRegistry();
    registry.register({ instanceId: 'x', tagName: 'lab-component-a' });
    expect(registry.unregister('x')).toBe(true);
    expect(registry.resolve('x')).toBeUndefined();
    expect(registry.size).toBe(0);
  });
});
