import type { LogicalRoot } from './types.ts';

/** Stable laboratory protocol identity. Not a production SNELDI claim. */
export const CLM_PROTOCOL_ID = 'sneldi-clm-lab' as const;

/** Exact protocol version required by LAB-01.1 (no negotiation). */
export const CLM_PROTOCOL_VERSION = 1 as const;

export type EnvironmentCompatibilityFailure =
  | 'missing-protocol-id'
  | 'unsupported-protocol-version'
  | 'missing-environment-id'
  | 'incomplete-interface'
  | 'not-an-object';

export interface EnvironmentCompatibilityResult {
  readonly ok: boolean;
  readonly reason?: EnvironmentCompatibilityFailure;
}

/**
 * Duck-typed compatibility check. No instanceof.
 * Exact protocol version match only.
 */
export function validateLogicalRoot(
  value: unknown,
): EnvironmentCompatibilityResult {
  if (value === null || typeof value !== 'object') {
    return { ok: false, reason: 'not-an-object' };
  }

  const candidate = value as Record<string, unknown>;

  if (!('protocolId' in candidate) || candidate.protocolId !== CLM_PROTOCOL_ID) {
    return { ok: false, reason: 'missing-protocol-id' };
  }

  if (
    !('protocolVersion' in candidate) ||
    candidate.protocolVersion !== CLM_PROTOCOL_VERSION
  ) {
    return { ok: false, reason: 'unsupported-protocol-version' };
  }

  if (typeof candidate.id !== 'string' || candidate.id.length === 0) {
    return { ok: false, reason: 'missing-environment-id' };
  }

  if (
    typeof candidate.register !== 'function' ||
    typeof candidate.resolveInstance !== 'function' ||
    typeof candidate.snapshot !== 'function'
  ) {
    return { ok: false, reason: 'incomplete-interface' };
  }

  return { ok: true };
}

export function isCompatibleLogicalRoot(value: unknown): value is LogicalRoot {
  return validateLogicalRoot(value).ok;
}
