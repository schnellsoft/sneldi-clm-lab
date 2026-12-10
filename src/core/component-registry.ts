import type { ComponentRegistration, RegisterResult } from './types.ts';

/**
 * Internal mutable membership store for a LogicalRoot.
 * Not part of the LAB-01 public API.
 */
export class ComponentRegistry {
  #members = new Map<string, ComponentRegistration>();

  register(member: ComponentRegistration): RegisterResult {
    const existing = this.#members.get(member.instanceId);
    if (existing !== undefined) {
      return { ok: false, reason: 'duplicate-instance-id' };
    }
    this.#members.set(member.instanceId, {
      instanceId: member.instanceId,
      tagName: member.tagName,
    });
    return { ok: true };
  }

  unregister(instanceId: string): boolean {
    return this.#members.delete(instanceId);
  }

  resolve(instanceId: string): ComponentRegistration | undefined {
    const member = this.#members.get(instanceId);
    if (member === undefined) {
      return undefined;
    }
    return { instanceId: member.instanceId, tagName: member.tagName };
  }

  list(): ComponentRegistration[] {
    return [...this.#members.values()].map((member) => ({
      instanceId: member.instanceId,
      tagName: member.tagName,
    }));
  }

  get size(): number {
    return this.#members.size;
  }
}
