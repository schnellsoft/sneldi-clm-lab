import { createLogicalRoot } from './logical-root.ts';
import {
  isCompatibleLogicalRoot,
  validateLogicalRoot,
} from './protocol.ts';
import type { AmbientDiscoveryState, LogicalRoot } from './types.ts';

/** Well-known key shared across independently bundled modules that agree on the string. */
export const LOGICAL_ROOT_SYMBOL = Symbol.for('sneldi-clm-lab.v1.logicalRoot');

export class EnvironmentResolutionError extends Error {
  readonly code:
    | 'invalid-injected'
    | 'incompatible-ambient'
    | 'missing-document';

  constructor(
    code: EnvironmentResolutionError['code'],
    message: string,
  ) {
    super(message);
    this.name = 'EnvironmentResolutionError';
    this.code = code;
  }
}

export interface ResolveEnvironmentOptions {
  /** Explicit injection wins over automatic discovery when valid. */
  environment?: LogicalRoot;
  /** Discovery target; defaults to the global document when available. */
  document?: Document;
}

function requireDocument(documentRef?: Document): Document {
  if (documentRef) {
    return documentRef;
  }
  if (typeof document === 'undefined') {
    throw new EnvironmentResolutionError(
      'missing-document',
      'resolveEnvironment requires a Document when no global document is available.',
    );
  }
  return document;
}

/**
 * Own-property ambient inspection only — inherited properties are not reused.
 */
export function inspectAmbientEnvironment(
  documentRef?: Document,
): AmbientDiscoveryState {
  const doc = documentRef
    ? documentRef
    : typeof document !== 'undefined'
      ? document
      : undefined;

  if (!doc) {
    return { state: 'absent' };
  }

  const descriptor = Object.getOwnPropertyDescriptor(doc, LOGICAL_ROOT_SYMBOL);
  if (!descriptor) {
    return { state: 'absent' };
  }

  const value = descriptor.value;
  const validation = validateLogicalRoot(value);
  if (validation.ok && isCompatibleLogicalRoot(value)) {
    return { state: 'compatible', environment: value };
  }

  return {
    state: 'incompatible',
    reason: validation.reason ?? 'incomplete-interface',
    present: true,
  };
}

function attachAmbientRoot(doc: Document, root: LogicalRoot): void {
  Object.defineProperty(doc, LOGICAL_ROOT_SYMBOL, {
    value: root,
    writable: false,
    enumerable: false,
    configurable: true,
  });
}

/**
 * Create-or-reuse the ambient LogicalRoot for a Document, or return a validated injected root.
 * Invalid injection does not fall back to ambient discovery.
 * Incompatible ambient values are not replaced or treated as absence.
 */
export function resolveEnvironment(
  options: ResolveEnvironmentOptions = {},
): LogicalRoot {
  if (options.environment !== undefined) {
    const validation = validateLogicalRoot(options.environment);
    if (!validation.ok) {
      throw new EnvironmentResolutionError(
        'invalid-injected',
        `Injected environment rejected: ${validation.reason}`,
      );
    }
    return options.environment;
  }

  const doc = requireDocument(options.document);
  const ambient = inspectAmbientEnvironment(doc);

  if (ambient.state === 'compatible') {
    return ambient.environment;
  }

  if (ambient.state === 'incompatible') {
    throw new EnvironmentResolutionError(
      'incompatible-ambient',
      `Ambient environment rejected: ${ambient.reason}`,
    );
  }

  const created = createLogicalRoot();
  attachAmbientRoot(doc, created);
  return created;
}

/**
 * Read ambient Document state without creating or mutating.
 * Compatible → environment; absent/incompatible → undefined for the simple peek,
 * while inspectAmbientEnvironment exposes the full three-state model for diagnostics.
 */
export function peekEnvironment(documentRef?: Document): LogicalRoot | undefined {
  const ambient = inspectAmbientEnvironment(documentRef);
  return ambient.state === 'compatible' ? ambient.environment : undefined;
}

/** Test helper: clear ambient attachment for an isolated Document stand-in. */
export function clearAmbientEnvironment(documentRef: Document): void {
  if (Object.getOwnPropertyDescriptor(documentRef, LOGICAL_ROOT_SYMBOL)) {
    Reflect.deleteProperty(documentRef, LOGICAL_ROOT_SYMBOL);
  }
}
