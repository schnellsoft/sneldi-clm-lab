import { ComponentRegistry } from './component-registry.ts';
import { createLabIdentity } from './identity.ts';
import {
  CLM_PROTOCOL_ID,
  CLM_PROTOCOL_VERSION,
} from './protocol.ts';
import type {
  ComponentRegistration,
  LogicalEnvironmentSnapshot,
  LogicalRoot,
  RegisterResult,
} from './types.ts';

export function createLogicalRoot(
  id: string = createLabIdentity().id,
): LogicalRoot {
  const registry = new ComponentRegistry();
  const environmentId = id;

  return {
    get protocolId() {
      return CLM_PROTOCOL_ID;
    },
    get protocolVersion() {
      return CLM_PROTOCOL_VERSION;
    },
    get id() {
      return environmentId;
    },
    register(member: ComponentRegistration): RegisterResult {
      return registry.register(member);
    },
    resolveInstance(instanceId: string): ComponentRegistration | undefined {
      return registry.resolve(instanceId);
    },
    snapshot(): LogicalEnvironmentSnapshot {
      return {
        environmentId,
        protocolId: CLM_PROTOCOL_ID,
        protocolVersion: CLM_PROTOCOL_VERSION,
        members: Object.freeze(registry.list()),
      };
    },
  };
}

export type { LogicalRoot };
