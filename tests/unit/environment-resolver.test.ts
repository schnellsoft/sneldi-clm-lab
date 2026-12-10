import { describe, expect, it } from 'vitest';
import {
  EnvironmentResolutionError,
  LOGICAL_ROOT_SYMBOL,
  clearAmbientEnvironment,
  inspectAmbientEnvironment,
  peekEnvironment,
  resolveEnvironment,
} from '../../src/core/environment-resolver.ts';
import { createLogicalRoot } from '../../src/core/logical-root.ts';
import {
  CLM_PROTOCOL_ID,
  CLM_PROTOCOL_VERSION,
} from '../../src/core/protocol.ts';

function makeDocument(): Document {
  return {} as Document;
}

describe('environment-resolver', () => {
  it('LAB01-AT-01: creates an ambient environment when none exists', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);

    expect(peekEnvironment(doc)).toBeUndefined();
    expect(inspectAmbientEnvironment(doc).state).toBe('absent');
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

  it('LAB01-AT-10 / LAB011-AT-01: explicit injection takes precedence over discovery', () => {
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

  it('peekEnvironment / inspect never create a root', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);
    expect(peekEnvironment(doc)).toBeUndefined();
    expect(inspectAmbientEnvironment(doc).state).toBe('absent');
    expect(peekEnvironment(doc)).toBeUndefined();
  });

  it('LAB011-AT-04: incompatible ambient properties remain unchanged', () => {
    const doc = makeDocument();
    const invalid = { broken: true };
    Object.defineProperty(doc, LOGICAL_ROOT_SYMBOL, {
      value: invalid,
      writable: false,
      enumerable: false,
      configurable: true,
    });

    expect(() => resolveEnvironment({ document: doc })).toThrow(
      EnvironmentResolutionError,
    );
    expect(Object.getOwnPropertyDescriptor(doc, LOGICAL_ROOT_SYMBOL)?.value).toBe(
      invalid,
    );
    const ambient = inspectAmbientEnvironment(doc);
    expect(ambient.state).toBe('incompatible');
  });

  it('LAB011-AT-05: invalid injected roots fail without ambient fallback', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);
    const ambient = resolveEnvironment({ document: doc });

    expect(() =>
      resolveEnvironment({
        document: doc,
        environment: { id: 'nope' } as never,
      }),
    ).toThrow(EnvironmentResolutionError);

    expect(peekEnvironment(doc)).toBe(ambient);
  });

  it('LAB011-AT-22: inherited ambient properties are not reused', () => {
    const inheritedRoot = createLogicalRoot('inherited');
    const proto = {};
    Object.defineProperty(proto, LOGICAL_ROOT_SYMBOL, {
      value: inheritedRoot,
      configurable: true,
    });
    const doc = Object.create(proto) as Document;

    expect(inspectAmbientEnvironment(doc).state).toBe('absent');
    const created = resolveEnvironment({ document: doc });
    expect(created).not.toBe(inheritedRoot);
    expect(Object.getOwnPropertyDescriptor(doc, LOGICAL_ROOT_SYMBOL)?.value).toBe(
      created,
    );
  });

  it('compatible ambient is accepted with protocol metadata', () => {
    const doc = makeDocument();
    clearAmbientEnvironment(doc);
    const root = resolveEnvironment({ document: doc });
    expect(root.protocolId).toBe(CLM_PROTOCOL_ID);
    expect(root.protocolVersion).toBe(CLM_PROTOCOL_VERSION);
  });
});
