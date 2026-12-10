import { createLogicalRoot } from './logical-root.ts';
import type { LogicalRoot } from './types.ts';

/** Well-known key shared across independently bundled modules that agree on the string. */
export const LOGICAL_ROOT_SYMBOL = Symbol.for('sneldi-clm-lab.v1.logicalRoot');

export interface ResolveEnvironmentOptions {
  /** Explicit injection wins over automatic discovery. */
  environment?: LogicalRoot;
  /** Discovery target; defaults to the global document when available. */
  document?: Document;
}

function requireDocument(documentRef?: Document): Document {
  if (documentRef) {
    return documentRef;
  }
  if (typeof document === 'undefined') {
    throw new Error(
      'resolveEnvironment requires a Document when no global document is available.',
    );
  }
  return document;
}

function readAmbientRoot(doc: Document): LogicalRoot | undefined {
  const value = Reflect.get(doc, LOGICAL_ROOT_SYMBOL);
  if (value && typeof value === 'object' && 'id' in value && 'register' in value) {
    return value as LogicalRoot;
  }
  return undefined;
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
 * Create-or-reuse the ambient LogicalRoot for a Document, or return an injected root.
 */
export function resolveEnvironment(
  options: ResolveEnvironmentOptions = {},
): LogicalRoot {
  if (options.environment) {
    return options.environment;
  }

  const doc = requireDocument(options.document);
  const existing = readAmbientRoot(doc);
  if (existing) {
    return existing;
  }

  const created = createLogicalRoot();
  attachAmbientRoot(doc, created);
  return created;
}

/**
 * Read the ambient Document root without creating one.
 * Used by diagnostics so the panel does not author the environment.
 */
export function peekEnvironment(documentRef?: Document): LogicalRoot | undefined {
  if (documentRef) {
    return readAmbientRoot(documentRef);
  }
  if (typeof document === 'undefined') {
    return undefined;
  }
  return readAmbientRoot(document);
}

/** Test helper: clear ambient attachment for an isolated Document. */
export function clearAmbientEnvironment(documentRef: Document): void {
  if (Reflect.has(documentRef, LOGICAL_ROOT_SYMBOL)) {
    Reflect.deleteProperty(documentRef, LOGICAL_ROOT_SYMBOL);
  }
}
