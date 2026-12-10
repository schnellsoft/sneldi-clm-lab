import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { resolveEnvironment } from '../core/environment-resolver.ts';
import type { LogicalRoot, RegistrationStatus } from '../core/types.ts';

export interface LogicalEnvironmentControllerOptions {
  environment?: LogicalRoot;
  instanceId?: string;
}

type Host = ReactiveControllerHost & HTMLElement;

const INSTANCE_ID_KEY = Symbol.for('sneldi-clm-lab.v1.instanceId');

function readStoredInstanceId(host: HTMLElement): string | undefined {
  const value = Reflect.get(host, INSTANCE_ID_KEY);
  return typeof value === 'string' ? value : undefined;
}

function storeInstanceId(host: HTMLElement, instanceId: string): void {
  Object.defineProperty(host, INSTANCE_ID_KEY, {
    value: instanceId,
    writable: false,
    enumerable: false,
    configurable: true,
  });
}

function resolveInstanceId(host: HTMLElement, explicit?: string): string {
  if (explicit) {
    const stored = readStoredInstanceId(host);
    if (stored && stored !== explicit) {
      return stored;
    }
    if (!stored) {
      storeInstanceId(host, explicit);
    }
    return explicit;
  }

  const stored = readStoredInstanceId(host);
  if (stored) {
    return stored;
  }

  const fromAttribute = host.getAttribute('instance-id');
  if (fromAttribute) {
    storeInstanceId(host, fromAttribute);
    return fromAttribute;
  }

  const generated = crypto.randomUUID();
  storeInstanceId(host, generated);
  return generated;
}

export class LogicalEnvironmentController implements ReactiveController {
  #host: Host;
  #explicitInstanceId?: string;
  #injectedEnvironment?: LogicalRoot;
  #environment?: LogicalRoot;
  #instanceId?: string;
  #registrationStatus: RegistrationStatus = 'unregistered';

  constructor(host: Host, options: LogicalEnvironmentControllerOptions = {}) {
    this.#host = host;
    this.#injectedEnvironment = options.environment;
    this.#explicitInstanceId = options.instanceId;
    host.addController(this);
  }

  get instanceId(): string {
    if (!this.#instanceId) {
      this.#instanceId = resolveInstanceId(this.#host, this.#explicitInstanceId);
    }
    return this.#instanceId;
  }

  get environment(): LogicalRoot | undefined {
    return this.#environment;
  }

  get registrationStatus(): RegistrationStatus {
    return this.#registrationStatus;
  }

  /** Allow demo/tests to inject an environment before connect. */
  setEnvironment(environment: LogicalRoot | undefined): void {
    this.#injectedEnvironment = environment;
  }

  hostConnected(): void {
    this.#instanceId = resolveInstanceId(this.#host, this.#explicitInstanceId);

    const environment = resolveEnvironment({
      environment: this.#injectedEnvironment,
      document: this.#host.ownerDocument,
    });
    this.#environment = environment;

    const result = environment.register({
      instanceId: this.#instanceId,
      tagName: this.#host.tagName.toLowerCase(),
    });

    this.#registrationStatus = result.ok ? 'registered' : 'duplicate-rejected';
    this.#host.requestUpdate();
  }

  hostDisconnected(): void {
    if (
      this.#environment &&
      this.#instanceId &&
      this.#registrationStatus === 'registered'
    ) {
      this.#environment.unregister(this.#instanceId);
    }
    this.#registrationStatus = 'unregistered';
    this.#host.requestUpdate();
  }
}
