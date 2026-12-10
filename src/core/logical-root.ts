import { ComponentRegistry } from './component-registry.ts';
import type {
  ComponentRegistration,
  LogicalEnvironmentSnapshot,
  LogicalRoot,
  RegisterResult,
} from './types.ts';

function createEnvironmentId(): string {
  return crypto.randomUUID();
}

export function createLogicalRoot(id: string = createEnvironmentId()): LogicalRoot {
  const registry = new ComponentRegistry();

  return {
    get id() {
      return id;
    },
    register(member: ComponentRegistration): RegisterResult {
      return registry.register(member);
    },
    unregister(instanceId: string): boolean {
      return registry.unregister(instanceId);
    },
    resolveInstance(instanceId: string): ComponentRegistration | undefined {
      return registry.resolve(instanceId);
    },
    snapshot(): LogicalEnvironmentSnapshot {
      return {
        environmentId: id,
        members: Object.freeze(registry.list()),
      };
    },
  };
}

export type { LogicalRoot };
