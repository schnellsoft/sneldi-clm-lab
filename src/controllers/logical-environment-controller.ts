import type { ReactiveController, ReactiveControllerHost } from 'lit';
import {
  EnvironmentResolutionError,
  resolveEnvironment,
} from '../core/environment-resolver.ts';
import { createLabIdentity } from '../core/identity.ts';
import type {
  LogicalRoot,
  RegistrationHandle,
  RegistrationStatus,
} from '../core/types.ts';

export interface LogicalEnvironmentControllerOptions {
  environment?: LogicalRoot;
  instanceId?: string;
}

type Host = ReactiveControllerHost & HTMLElement;

const INSTANCE_ID_KEY = Symbol.for('sneldi-clm-lab.v1.instanceId');

export class ConnectedInjectionError extends Error {
  constructor(
    message = 'Cannot change environment injection while connected',
  ) {
    super(message);
    this.name = 'ConnectedInjectionError';
  }
}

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
    if (stored) {
      return stored;
    }
    storeInstanceId(host, explicit);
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

  const generated = createLabIdentity().id;
  storeInstanceId(host, generated);
  return generated;
}

export class LogicalEnvironmentController implements ReactiveController {
  #host: Host;
  #explicitInstanceId?: string;
  /** Configured injection — preserved across disconnect. */
  #configuredEnvironment?: LogicalRoot;
  /** Currently connected environment — cleared on disconnect. */
  #connectedEnvironment?: LogicalRoot;
  #instanceId?: string;
  #activeHandle?: RegistrationHandle;
  #registrationStatus: RegistrationStatus = 'unregistered';
  #connected = false;

  constructor(host: Host, options: LogicalEnvironmentControllerOptions = {}) {
    this.#host = host;
    this.#configuredEnvironment = options.environment;
    this.#explicitInstanceId = options.instanceId;
    host.addController(this);
  }

  get instanceId(): string {
    if (!this.#instanceId) {
      this.#instanceId = resolveInstanceId(this.#host, this.#explicitInstanceId);
    }
    return this.#instanceId;
  }

  /** Active connected environment, if any. */
  get environment(): LogicalRoot | undefined {
    return this.#connectedEnvironment;
  }

  get configuredEnvironment(): LogicalRoot | undefined {
    return this.#configuredEnvironment;
  }

  get registrationStatus(): RegistrationStatus {
    return this.#registrationStatus;
  }

  get hasActiveRegistration(): boolean {
    return this.#activeHandle !== undefined;
  }

  /**
   * Configure injection before connect.
   * Rejects changes while connected to avoid silent membership corruption.
   */
  setEnvironment(environment: LogicalRoot | undefined): void {
    if (this.#connected) {
      throw new ConnectedInjectionError();
    }
    this.#configuredEnvironment = environment;
  }

  hostConnected(): void {
    this.#connected = true;
    this.#instanceId = resolveInstanceId(this.#host, this.#explicitInstanceId);

    // Idempotent guard: already registered for this connection cycle.
    if (this.#activeHandle) {
      return;
    }

    let environment: LogicalRoot;
    try {
      environment = resolveEnvironment({
        environment: this.#configuredEnvironment,
        document: this.#host.ownerDocument,
      });
    } catch (error) {
      if (error instanceof EnvironmentResolutionError) {
        this.#connectedEnvironment = undefined;
        this.#activeHandle = undefined;
        this.#registrationStatus = 'environment-rejected';
        this.#host.requestUpdate();
        return;
      }
      throw error;
    }

    this.#connectedEnvironment = environment;

    const result = environment.register({
      instanceId: this.#instanceId,
      tagName: this.#host.tagName.toLowerCase(),
    });

    if (result.ok) {
      this.#activeHandle = result.handle;
      this.#registrationStatus = 'registered';
    } else {
      this.#activeHandle = undefined;
      this.#registrationStatus = 'duplicate-rejected';
    }

    this.#host.requestUpdate();
  }

  hostDisconnected(): void {
    this.#releaseActiveRegistration();
    this.#connectedEnvironment = undefined;
    this.#registrationStatus = 'unregistered';
    this.#connected = false;
    // Preserve #configuredEnvironment and stable instance identity.
    this.#host.requestUpdate();
  }

  #releaseActiveRegistration(): void {
    if (!this.#activeHandle) {
      return;
    }
    this.#activeHandle.release();
    this.#activeHandle = undefined;
  }
}
