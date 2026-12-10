export interface ComponentRegistration {
  readonly instanceId: string;
  readonly tagName: string;
}

export interface RegistrationHandle {
  readonly instanceId: string;
  /** Idempotent release of this specific registration ownership. */
  release(): boolean;
}

export type RegisterResult =
  | {
      ok: true;
      handle: RegistrationHandle;
    }
  | {
      ok: false;
      reason: 'duplicate-instance-id';
    };

export interface LogicalEnvironmentSnapshot {
  readonly environmentId: string;
  readonly protocolId: string;
  readonly protocolVersion: number;
  readonly members: ReadonlyArray<ComponentRegistration>;
}

export interface LogicalRoot {
  readonly protocolId: string;
  readonly protocolVersion: number;
  readonly id: string;
  register(member: ComponentRegistration): RegisterResult;
  resolveInstance(instanceId: string): ComponentRegistration | undefined;
  snapshot(): LogicalEnvironmentSnapshot;
}

export type RegistrationStatus =
  | 'unregistered'
  | 'registered'
  | 'duplicate-rejected'
  | 'environment-rejected';

export type AmbientDiscoveryState =
  | { readonly state: 'absent' }
  | { readonly state: 'compatible'; readonly environment: LogicalRoot }
  | {
      readonly state: 'incompatible';
      readonly reason: string;
      readonly present: true;
    };
