# LAB-01 — Logical root discovery without a physical root WC

**Status:** experimentally verified in this laboratory repository  
**Does not** change production SNELDI architecture.

## 1. Architecture summary

LAB-01 proves that independently instantiated Lit Web Components can join one compatible logical environment without a dedicated physical root WC and without a mandatory application singleton façade.

Mechanism:

- Ambient discovery attaches at most one `LogicalRoot` to a `Document` under `Symbol.for('sneldi-clm-lab.v1.logicalRoot')`.
- `resolveEnvironment` create-or-reuses that ambient root, unless an explicit `environment` is injected.
- `LogicalEnvironmentController` registers on connect and unregisters on disconnect.
- `peekEnvironment` is read-only and never creates a root (used by diagnostics).

## 2. File tree

```text
sneldi-clm-lab/
├── src/
│   ├── core/
│   │   ├── types.ts
│   │   ├── component-registry.ts
│   │   ├── logical-root.ts
│   │   └── environment-resolver.ts
│   ├── controllers/
│   │   └── logical-environment-controller.ts
│   ├── components/
│   │   ├── lab-component-a.ts
│   │   ├── lab-component-b.ts
│   │   └── lab-diagnostics.ts
│   └── main.ts
├── tests/
│   ├── unit/
│   │   ├── component-registry.test.ts
│   │   ├── logical-root.test.ts
│   │   └── environment-resolver.test.ts
│   └── e2e/
│       └── lab-01.spec.ts
├── docs/LAB-01.md
├── index.html
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── package.json
├── pnpm-lock.yaml
├── .gitignore
└── README.md
```

## 3. Logical root public API

```ts
interface ComponentRegistration {
  readonly instanceId: string;
  readonly tagName: string;
}

type RegisterResult =
  | { ok: true }
  | { ok: false; reason: 'duplicate-instance-id' };

interface LogicalEnvironmentSnapshot {
  readonly environmentId: string;
  readonly members: ReadonlyArray<ComponentRegistration>;
}

interface LogicalRoot {
  readonly id: string;
  register(member: ComponentRegistration): RegisterResult;
  unregister(instanceId: string): boolean;
  resolveInstance(instanceId: string): ComponentRegistration | undefined;
  snapshot(): LogicalEnvironmentSnapshot;
}
```

Internal registry collections are not exposed. `snapshot().members` is a frozen copy.

## 4. Environment discovery mechanism

1. If `options.environment` is provided → return it (injection wins).
2. Else read `document[Symbol.for('sneldi-clm-lab.v1.logicalRoot')]`.
3. If present → reuse.
4. If absent → `createLogicalRoot()`, attach non-enumerably to the Document, return it.

`lab-component-a` and `lab-component-b` both use `LogicalEnvironmentController` and do not import each other.

## 5. Lifecycle and ownership rules

| Rule | Behavior |
|---|---|
| Ownership | No WC owns the ambient root; Document association holds it. |
| Scope | One ambient root per Document; injection may create additional roots. |
| Lifetime | Ambient root survives for the page; no empty-env teardown in LAB-01. |
| Connect | Resolve environment → register instance id. |
| Disconnect | Unregister if previously registered. |
| Reconnect / move | Same stable instance id; membership restored once after lifecycle. |
| Duplicate ids | Reject without overwriting the first registration. |

## 6. Acceptance test results

Executed on Node `v26.14.0`, pnpm `12.6.0`, Chromium via Playwright `1.65.2`.

| ID | Result | Layer |
|---|---|---|
| LAB01-AT-01 | PASS | unit + e2e |
| LAB01-AT-02 | PASS | unit + e2e |
| LAB01-AT-03 | PASS | e2e |
| LAB01-AT-04 | PASS | e2e |
| LAB01-AT-05 | PASS | unit + e2e |
| LAB01-AT-06 | PASS | unit + e2e |
| LAB01-AT-07 | PASS | unit + e2e |
| LAB01-AT-08 | PASS | e2e |
| LAB01-AT-09 | PASS | e2e |
| LAB01-AT-10 | PASS | unit + e2e |
| LAB01-AT-11 | PASS | e2e |
| LAB01-AT-12 | PASS | unit |
| LAB01-AT-13 | PASS | unit + e2e |

Command results:

- `pnpm typecheck` — PASS
- `pnpm test` — PASS (3 files, 11 tests)
- `pnpm build` — PASS
- `pnpm test:e2e` — PASS (7 tests)

No skipped or inconclusive acceptance tests.

## 7. Known limitations

- Shared discovery requires a shared Document and the same `Symbol.for` key string.
- Separate JS realms (iframes/workers) do not share ambient roots.
- Independently bundled modules that disagree on the key create separate environments.
- No empty-environment teardown.
- No scenarios, graphs, environmental awareness, backends, or production SNELDI coupling.

## 8. Potential implications for existing SNELDI architecture (unverified)

These are **not** approved production changes:

- Document-scoped ambient discovery *may* be a candidate CLM bootstrap pattern.
- Explicit injection *may* remain necessary for nested or multi-tenant surfaces.
- Physical root WCs are **not** proven obsolete; LAB-01 only shows they are unnecessary for this narrow hypothesis.
- Existing SNELDI principles must not be silently replaced based on this lab alone.

## 9. Recommendation for LAB-02

Proceed to LAB-02 only for the next approved experimental question (for example scoped multi-environment isolation or richer membership metadata). Do not treat LAB-01 as production integration authority.
