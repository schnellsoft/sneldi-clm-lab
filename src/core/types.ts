export interface ComponentRegistration {
  readonly instanceId: string;
  readonly tagName: string;
}

export type RegisterResult =
  | { ok: true }
  | { ok: false; reason: 'duplicate-instance-id' };

export interface LogicalEnvironmentSnapshot {
  readonly environmentId: string;
  readonly members: ReadonlyArray<ComponentRegistration>;
}

export interface LogicalRoot {
  readonly id: string;
  register(member: ComponentRegistration): RegisterResult;
  unregister(instanceId: string): boolean;
  resolveInstance(instanceId: string): ComponentRegistration | undefined;
  snapshot(): LogicalEnvironmentSnapshot;
}

export type RegistrationStatus =
  | 'unregistered'
  | 'registered'
  | 'duplicate-rejected';
