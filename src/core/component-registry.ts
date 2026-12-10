import type {
  ComponentRegistration,
  RegisterResult,
  RegistrationHandle,
} from './types.ts';

interface RegistryEntry {
  registration: ComponentRegistration;
  generation: number;
}

/**
 * Internal mutable membership store for a LogicalRoot.
 * Not part of the LAB-01.1 public API.
 */
export class ComponentRegistry {
  #members = new Map<string, RegistryEntry>();
  #nextGeneration = 1;

  register(member: ComponentRegistration): RegisterResult {
    if (this.#members.has(member.instanceId)) {
      return { ok: false, reason: 'duplicate-instance-id' };
    }

    const generation = this.#nextGeneration++;
    const registration: ComponentRegistration = {
      instanceId: member.instanceId,
      tagName: member.tagName,
    };
    this.#members.set(member.instanceId, { registration, generation });

    const handle: RegistrationHandle = {
      instanceId: member.instanceId,
      release: () => this.#release(member.instanceId, generation),
    };

    return { ok: true, handle };
  }

  #release(instanceId: string, generation: number): boolean {
    const entry = this.#members.get(instanceId);
    if (!entry || entry.generation !== generation) {
      return false;
    }
    this.#members.delete(instanceId);
    return true;
  }

  resolve(instanceId: string): ComponentRegistration | undefined {
    const entry = this.#members.get(instanceId);
    if (!entry) {
      return undefined;
    }
    return {
      instanceId: entry.registration.instanceId,
      tagName: entry.registration.tagName,
    };
  }

  list(): ComponentRegistration[] {
    return [...this.#members.values()].map((entry) => ({
      instanceId: entry.registration.instanceId,
      tagName: entry.registration.tagName,
    }));
  }

  get size(): number {
    return this.#members.size;
  }
}
