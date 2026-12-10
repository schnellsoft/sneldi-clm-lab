# LAB-01.1 — Corrective consolidation

**Baseline commit:** `8a38c887690f711bf991d37b65472d5e5c92ec0a`
**Historical record:** [LAB-01.md](./LAB-01.md) (unchanged experiment narrative)

LAB-01.1 corrects integrity gaps in the demonstrated Document-scoped logical environment mechanism without expanding into LAB-02 architecture.

## Corrective findings addressed

| ID | Summary |
|---|---|
| F01 | Explicit protocol id/version validation (no `instanceof`) |
| F02 | Ownership-bound registration handles; remove public identity-only unregister |
| F03 | Disconnect clears connected env + handle; preserves injection + instance id |
| F04 | Cold-start injection creates no ambient root |
| F05 | Remove fixed-duration waits from acceptance tests |
| F07 | Absent / compatible / incompatible ambient states; own-property only |
| F08 | Idempotent connect/disconnect; reject connected-state injection changes |
| F09 | Fresh bare documents for A→B and B→A order verification |
| F10 | Portable identity generation (`randomUUID` / `getRandomValues`) |
| F06 | Deferred to LAB-03 |

## Implemented solutions

- `src/core/protocol.ts` — exact protocol compatibility checks.
- `src/core/identity.ts` — centralized portable identity generation.
- `ComponentRegistry` generations bind release handles to a specific registration.
- `inspectAmbientEnvironment` distinguishes absent / compatible / incompatible without mutation.
- `LogicalEnvironmentController` separates configured injection, connected environment, and active handle.
- Demo `?bare=1` mode starts with no auto-registered components.
- Diagnostics report incompatible ambient state without creating roots.

## Revised public interfaces

```ts
interface RegistrationHandle {
  readonly instanceId: string;
  release(): boolean; // idempotent; stale generations return false
}

type RegisterResult =
  | { ok: true; handle: RegistrationHandle }
  | { ok: false; reason: 'duplicate-instance-id' };

interface LogicalRoot {
  readonly protocolId: string;      // 'sneldi-clm-lab'
  readonly protocolVersion: number; // 1
  readonly id: string;
  register(member: ComponentRegistration): RegisterResult;
  resolveInstance(instanceId: string): ComponentRegistration | undefined;
  snapshot(): LogicalEnvironmentSnapshot;
  // no public unregister(instanceId)
}
```

## Protocol compatibility rules

- Identifier must equal `sneldi-clm-lab`.
- Version must equal `1` exactly (no negotiation).
- Required callables: `register`, `resolveInstance`, `snapshot`.
- Applied to ambient discovery and explicit injection.
- Invalid injection does **not** fall back to ambient creation/discovery.
- Incompatible ambient values are left unchanged and fail deterministically.

## Registration ownership semantics

- Successful registration returns a handle that alone can release that generation.
- Duplicate registration returns no handle and cannot overwrite or release the original.
- Repeated `release()` is harmless.
- A stale handle cannot release a later registration that reused the same instance id.
- Handles never appear in diagnostic snapshots.

## Controller lifecycle rules

1. On connect: resolve environment → register → retain handle + connected env.
2. On disconnect: release handle → clear handle → clear connected env → status `unregistered`.
3. Preserve stable instance identity and configured injection.
4. Connected-state `setEnvironment` throws `ConnectedInjectionError` (no silent rebind).
5. Repeated connect while already registered is a no-op for membership.
6. Repeated disconnect is harmless.
7. No automatic ambient teardown.

## Identity generation policy

1. Prefer `crypto.randomUUID()` when present.
2. Else use `crypto.getRandomValues()` with UUID v4 bit layout.
3. Never use `Math.random()` / timestamps as sole entropy.
4. Fail with `IdentityGenerationError` when no supported source exists.
5. Explicit `instance-id` / constructor ids are preserved.
6. Generated ids persist across disconnect/reconnect on the same host.
7. Identities are not authentication credentials.

## Acceptance test traceability

### Original LAB01-AT-01..13

| ID | Result | Primary coverage |
|---|---|---|
| AT-01 | PASS | unit resolver/root + e2e shared ambient |
| AT-02 | PASS | unit resolver + e2e |
| AT-03 | PASS | e2e bare A→B and B→A fresh documents |
| AT-04 | PASS | e2e header/footer branches |
| AT-05 | PASS | unit registry + e2e member count |
| AT-06 | PASS | unit + e2e duplicate reject |
| AT-07 | PASS | unit release + e2e remove |
| AT-08 | PASS | e2e reconnect without duplication |
| AT-09 | PASS | e2e move between branches |
| AT-10 | PASS | unit + e2e injection precedence |
| AT-11 | PASS | e2e no physical root WC |
| AT-12 | PASS | unit snapshot freeze |
| AT-13 | PASS | unit + e2e creator removal |

### Corrective LAB011-AT-01..22

| ID | Result | Notes |
|---|---|---|
| AT-01 | PASS | protocol unit + injection unit |
| AT-02 | PASS | protocol unit |
| AT-03 | PASS | protocol unit |
| AT-04 | PASS | resolver unit |
| AT-05 | PASS | resolver unit |
| AT-06 | PASS | registry unit |
| AT-07 | PASS | registry unit |
| AT-08 | PASS | registry unit |
| AT-09 | PASS | registry unit |
| AT-10 | PASS | controller unit + e2e |
| AT-11 | PASS | controller unit + e2e |
| AT-12 | PASS | e2e cold-start injection |
| AT-13 | PASS | e2e diagnostics bare page |
| AT-14 | PASS | controller unit repeated connect |
| AT-15 | PASS | controller unit repeated disconnect |
| AT-16 | PASS | e2e two fresh bare documents |
| AT-17 | PASS | identity unit (getRandomValues fallback) |
| AT-18 | PASS | identity unit (null/empty crypto) |
| AT-19 | PASS | Chromium on `http://192.168.0.208:18080`; `isSecureContext===false`; `randomUUID` unavailable; `getRandomValues` fallback exercised |
| AT-20 | PASS | controller unit connected injection reject |
| AT-21 | PASS | logical-root snapshot mutation unit |
| AT-22 | PASS | resolver inherited property unit |

## Verification results

Executed against a freshly built `dist/` served for Playwright (`reuseExistingServer: false`).

| Command | Result |
|---|---|
| `pnpm typecheck` | PASS |
| `pnpm test` | PASS — 6 files, 28 tests |
| `pnpm build` | PASS |
| `pnpm test:e2e` | **12 passed, 0 skipped** (with `PLAYWRIGHT_INSECURE_BASE_URL`) |

Browser context for default e2e: Chromium Desktop Chrome against `http://127.0.0.1:4173` (secure context).

### LAB011-AT-19 insecure HTTP verification

| Field | Value |
|---|---|
| Origin | `http://192.168.0.208:18080` |
| Bind | private IPv4 `192.168.0.208`, port `18080`, `dist/` only |
| `window.isSecureContext` | `false` |
| `crypto.randomUUID` | unavailable |
| `crypto.getRandomValues` | available |
| Identity source exercised | `getRandomValues` fallback |
| Result | **PASS** |

Temporary private-IP HTTP server terminated after verification.

## Known limitations

- Document symbol ambient discovery is not a security boundary.
- Exact protocol version only; no negotiation.
- No empty ambient teardown.
- F06 / capability endpoints remain deferred (LAB-03).
- Experimental success does not authorize production SNELDI integration.
- Re-running AT-19 requires a non-loopback private HTTP origin (`PLAYWRIGHT_INSECURE_BASE_URL`).

## Deferred architectural subjects

- F06 (LAB-03).
- Dynamic rebinding of injection while connected.
- Multi-bundle / multi-realm discovery agreements beyond `Symbol.for`.
- Production SNELDI integration.
- LAB-02.
