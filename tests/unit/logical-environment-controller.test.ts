import { describe, expect, it, vi } from 'vitest';
import {
  ConnectedInjectionError,
  LogicalEnvironmentController,
} from '../../src/controllers/logical-environment-controller.ts';
import { createLogicalRoot } from '../../src/core/logical-root.ts';
import { LOGICAL_ROOT_SYMBOL } from '../../src/core/environment-resolver.ts';
import type { ReactiveController } from 'lit';

function makeDocument(): Document {
  return {} as Document;
}

function createHost(doc: Document, instanceIdAttr?: string) {
  const host = {
    ownerDocument: doc,
    tagName: 'LAB-COMPONENT-A',
    getAttribute: (name: string) =>
      name === 'instance-id' ? (instanceIdAttr ?? null) : null,
    requestUpdate: vi.fn(),
    addController: vi.fn((controller: ReactiveController) => {
      host.__controller = controller;
    }),
    removeController: vi.fn(),
    updateComplete: Promise.resolve(true),
    __controller: undefined as ReactiveController | undefined,
  };
  return host as unknown as HTMLElement & {
    requestUpdate: () => void;
    addController: (controller: ReactiveController) => void;
    removeController: (controller: ReactiveController) => void;
    updateComplete: Promise<boolean>;
  };
}

describe('LogicalEnvironmentController', () => {
  it('LAB011-AT-10/15: disconnection clears active env/handle; repeated disconnect is harmless', () => {
    const doc = makeDocument();
    const host = createHost(doc, 'ctrl-1');
    const controller = new LogicalEnvironmentController(host, {
      instanceId: 'ctrl-1',
    });

    controller.hostConnected();
    expect(controller.registrationStatus).toBe('registered');
    expect(controller.environment).toBeTruthy();
    expect(controller.hasActiveRegistration).toBe(true);
    const envId = controller.environment!.id;

    controller.hostDisconnected();
    expect(controller.registrationStatus).toBe('unregistered');
    expect(controller.environment).toBeUndefined();
    expect(controller.hasActiveRegistration).toBe(false);
    expect(controller.instanceId).toBe('ctrl-1');

    controller.hostDisconnected();
    expect(controller.registrationStatus).toBe('unregistered');
    expect(
      (Object.getOwnPropertyDescriptor(doc, LOGICAL_ROOT_SYMBOL)?.value as { id: string })
        .id,
    ).toBe(envId);
  });

  it('LAB011-AT-11/14: reconnection preserves identity; repeated connect does not duplicate', () => {
    const doc = makeDocument();
    const host = createHost(doc);
    const injected = createLogicalRoot('inject-persist');
    const controller = new LogicalEnvironmentController(host, {
      instanceId: 'stable-1',
      environment: injected,
    });

    controller.hostConnected();
    expect(controller.environment?.id).toBe('inject-persist');
    controller.hostDisconnected();

    expect(controller.configuredEnvironment?.id).toBe('inject-persist');
    expect(controller.instanceId).toBe('stable-1');

    controller.hostConnected();
    expect(controller.registrationStatus).toBe('registered');
    expect(controller.environment?.id).toBe('inject-persist');
    expect(injected.snapshot().members).toHaveLength(1);

    controller.hostConnected();
    expect(injected.snapshot().members).toHaveLength(1);
  });

  it('LAB011-AT-20: connected-state injection changes are rejected', () => {
    const doc = makeDocument();
    const host = createHost(doc, 'locked');
    const controller = new LogicalEnvironmentController(host, {
      instanceId: 'locked',
    });
    controller.hostConnected();
    expect(() => controller.setEnvironment(createLogicalRoot('nope'))).toThrow(
      ConnectedInjectionError,
    );
    controller.hostDisconnected();
    expect(() => controller.setEnvironment(createLogicalRoot('ok'))).not.toThrow();
  });
});
