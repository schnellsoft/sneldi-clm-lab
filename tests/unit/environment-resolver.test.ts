import { describe, expect, it } from 'vitest';
import { createLogicalRoot } from '../../src/core/logical-root.ts';
import {
  clearAmbientEnvironment,
  peekEnvironment,
  resolveEnvironment,
} from '../../src/core/environment-resolver.ts';

/** Minimal Document stand-in — no jsdom dependency required for LAB-01. */
function makeDocument(): Document {
  return {} as Document;
}

describe('environment-resolver', () => {
  it('LAB01-AT-01: creates an ambient environment when none exists', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);

    expect(peekEnvironment(doc)).toBeUndefined();
    const root = resolveEnvironment({ document: doc });
    expect(root.id).toBeTruthy();
    expect(peekEnvironment(doc)).toBe(root);
  });

  it('LAB01-AT-02: second resolve discovers the same environment', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);

    const first = resolveEnvironment({ document: doc });
    const second = resolveEnvironment({ document: doc });
    expect(second).toBe(first);
    expect(second.id).toBe(first.id);
  });

  it('LAB01-AT-10: explicit injection takes precedence over discovery', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);

    const ambient = resolveEnvironment({ document: doc });
    const injected = createLogicalRoot('injected');

    const resolved = resolveEnvironment({
      document: doc,
      environment: injected,
    });

    expect(resolved).toBe(injected);
    expect(resolved.id).not.toBe(ambient.id);
    expect(peekEnvironment(doc)).toBe(ambient);
  });

  it('peekEnvironment never creates a root', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);
    expect(peekEnvironment(doc)).toBeUndefined();
    expect(peekEnvironment(doc)).toBeUndefined();
  });
});
