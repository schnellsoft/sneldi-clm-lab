import { expect, test, type Page } from '@playwright/test';

interface SnapshotMember {
  instanceId: string;
  tagName: string;
}

interface Snapshot {
  environmentId: string;
  protocolId: string;
  protocolVersion: number;
  members: SnapshotMember[];
}

type AmbientState =
  | { state: 'absent' }
  | { state: 'compatible'; environment: { id: string; snapshot: () => Snapshot } }
  | { state: 'incompatible'; reason: string; present: true };

async function waitForAmbient(page: Page): Promise<Snapshot> {
  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const api = (
          window as unknown as {
            __clmLab?: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
          }
        ).__clmLab;
        return api?.peekEnvironment()?.snapshot() ?? null;
      });
    })
    .not.toBeNull();

  const snap = await page.evaluate(() => {
    return (
      window as unknown as {
        __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } };
      }
    ).__clmLab
      .peekEnvironment()
      .snapshot();
  });
  return snap;
}

async function readSnapshot(page: Page): Promise<Snapshot | null> {
  return page.evaluate(() => {
    const env = (
      window as unknown as {
        __clmLab: {
          peekEnvironment: () => { snapshot: () => Snapshot } | undefined;
        };
      }
    ).__clmLab.peekEnvironment();
    return env ? env.snapshot() : null;
  });
}

async function readAmbient(page: Page): Promise<AmbientState> {
  return page.evaluate(() => {
    return (
      window as unknown as {
        __clmLab: { inspectAmbient: () => AmbientState };
      }
    ).__clmLab.inspectAmbient();
  });
}

test.describe('LAB-01 browser acceptance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('lab-component-a');
    await page.waitForSelector('lab-component-b');
  });

  test('LAB01-AT-01/02/04/05/11: shared ambient env across DOM branches without physical root', async ({
    page,
  }) => {
    const snap = await waitForAmbient(page);

    expect(snap.environmentId).toBeTruthy();
    expect(snap.members).toHaveLength(2);
    expect(snap.members.map((m) => m.tagName).sort()).toEqual([
      'lab-component-a',
      'lab-component-b',
    ]);

    const ids = await page.evaluate(() => {
      const a = document.querySelector('lab-component-a') as HTMLElement & {
        logicalEnvironment?: { id: string };
      };
      const b = document.querySelector('lab-component-b') as HTMLElement & {
        logicalEnvironment?: { id: string };
      };
      return { a: a.logicalEnvironment?.id, b: b.logicalEnvironment?.id };
    });

    expect(ids.a).toBe(snap.environmentId);
    expect(ids.b).toBe(snap.environmentId);

    await expect(page.locator('lab-logical-root')).toHaveCount(0);
    await expect(page.locator('[data-physical-root]')).toHaveCount(0);

    const inBranches = await page.evaluate(() => {
      const header = document.querySelector('[data-testid="header-branch"]');
      const footer = document.querySelector('[data-testid="footer-branch"]');
      return {
        aInHeader: Boolean(header?.querySelector('lab-component-a')),
        bInFooter: Boolean(footer?.querySelector('lab-component-b')),
      };
    });
    expect(inBranches).toEqual({ aInHeader: true, bInFooter: true });
  });

  test('LAB01-AT-07/08: remove unregisters; reconnect restores without duplication', async ({
    page,
  }) => {
    await waitForAmbient(page);

    await page.click('#remove-a');
    await expect
      .poll(async () => (await readSnapshot(page))?.members.length ?? -1)
      .toBe(1);

    let snap = await readSnapshot(page);
    expect(snap?.members[0]?.tagName).toBe('lab-component-b');

    await page.evaluate(() => {
      const header = document.querySelector('#header-slot')!;
      const a = document.createElement('lab-component-a');
      a.setAttribute('instance-id', 'demo-a');
      header.append(a);
    });

    await expect
      .poll(async () => (await readSnapshot(page))?.members.length ?? -1)
      .toBe(2);

    snap = await readSnapshot(page);
    expect(snap?.members.filter((m) => m.instanceId === 'demo-a')).toHaveLength(1);

    await page.click('#reconnect-a');
    await expect
      .poll(async () => {
        const current = await readSnapshot(page);
        return {
          total: current?.members.length ?? -1,
          demoA:
            current?.members.filter((m) => m.instanceId === 'demo-a').length ?? -1,
        };
      })
      .toEqual({ total: 2, demoA: 1 });
  });

  test('LAB01-AT-09: moving between DOM branches preserves membership', async ({ page }) => {
    const before = await waitForAmbient(page);
    const envId = before.environmentId;

    await page.click('#move-a-to-footer');
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Boolean(
            document
              .querySelector('[data-testid="footer-branch"]')
              ?.querySelector('lab-component-a'),
          ),
        ),
      )
      .toBe(true);

    const afterMove = await readSnapshot(page);
    expect(afterMove?.environmentId).toBe(envId);
    expect(afterMove?.members.filter((m) => m.tagName === 'lab-component-a')).toHaveLength(
      1,
    );
    expect(afterMove?.members).toHaveLength(2);
  });

  test('LAB01-AT-10: explicit environment injection precedes discovery', async ({ page }) => {
    const ambientBefore = await waitForAmbient(page);

    const result = await page.evaluate(async () => {
      const api = (
        window as unknown as {
          __clmLab: {
            peekEnvironment: () => { id: string };
            createLogicalRoot: (id?: string) => unknown;
          };
        }
      ).__clmLab;
      const injected = api.createLogicalRoot('injected-e2e');
      const host = document.createElement('lab-component-a') as HTMLElement & {
        injectEnvironment: (env: unknown) => void;
        logicalEnvironment?: { id: string };
        registrationStatus: string;
        updateComplete: Promise<boolean>;
      };
      host.setAttribute('instance-id', 'injected-a');
      host.injectEnvironment(injected);
      document.querySelector('#staging-slot')!.append(host);
      await host.updateComplete;
      return {
        ambientId: api.peekEnvironment().id,
        hostEnvId: host.logicalEnvironment?.id,
        status: host.registrationStatus,
      };
    });

    expect(result.ambientId).toBe(ambientBefore.environmentId);
    expect(result.hostEnvId).toBe('injected-e2e');
    expect(result.hostEnvId).not.toBe(result.ambientId);
    expect(result.status).toBe('registered');

    const ambientMembers = await readSnapshot(page);
    expect(
      ambientMembers?.members.find((m) => m.instanceId === 'injected-a'),
    ).toBeUndefined();
  });

  test('LAB01-AT-13: removing creator does not invalidate remaining members', async ({
    page,
  }) => {
    const before = await waitForAmbient(page);

    await page.click('#remove-a');
    await expect
      .poll(async () => (await readSnapshot(page))?.members.length ?? -1)
      .toBe(1);

    const after = await readSnapshot(page);
    expect(after?.environmentId).toBe(before.environmentId);

    const bEnv = await page.evaluate(() => {
      const b = document.querySelector('lab-component-b') as HTMLElement & {
        logicalEnvironment?: { id: string };
      };
      return b.logicalEnvironment?.id;
    });
    expect(bEnv).toBe(before.environmentId);
  });

  test('LAB01-AT-06: duplicate instance identities are rejected without overwrite', async ({
    page,
  }) => {
    await waitForAmbient(page);

    const status = await page.evaluate(async () => {
      const first = document.querySelector('lab-component-a') as HTMLElement & {
        logicalInstanceId: string;
        registrationStatus: string;
      };
      const dup = document.createElement('lab-component-a') as HTMLElement & {
        registrationStatus: string;
        updateComplete: Promise<boolean>;
      };
      dup.setAttribute('instance-id', first.logicalInstanceId);
      document.querySelector('#staging-slot')!.append(dup);
      await dup.updateComplete;
      return {
        first: first.registrationStatus,
        dup: dup.registrationStatus,
        members: (
          window as unknown as {
            __clmLab: {
              peekEnvironment: () => {
                snapshot: () => Snapshot;
              };
            };
          }
        ).__clmLab
          .peekEnvironment()
          .snapshot()
          .members.filter((m) => m.instanceId === first.logicalInstanceId),
      };
    });

    expect(status.first).toBe('registered');
    expect(status.dup).toBe('duplicate-rejected');
    expect(status.members).toHaveLength(1);
  });
});

test.describe('LAB-01.1 corrective browser acceptance', () => {
  test('LAB01-AT-03 / LAB011-AT-16: A-then-B in a fresh bare document', async ({
    page,
  }) => {
    await page.goto('/?bare=1');
    await expect.poll(async () => (await readAmbient(page)).state).toBe('absent');

    await page.evaluate(() => {
      const a = document.createElement('lab-component-a');
      a.setAttribute('instance-id', 'order-a');
      document.querySelector('#header-slot')!.append(a);
    });

    await expect
      .poll(async () => (await readSnapshot(page))?.members.map((m) => m.instanceId) ?? [])
      .toEqual(['order-a']);

    await page.evaluate(() => {
      const b = document.createElement('lab-component-b');
      b.setAttribute('instance-id', 'order-b');
      document.querySelector('#footer-slot')!.append(b);
    });

    await expect
      .poll(async () => {
        const members = (await readSnapshot(page))?.members ?? [];
        return members.map((m) => m.instanceId).sort();
      })
      .toEqual(['order-a', 'order-b']);

    const snap = await readSnapshot(page);
    expect(snap?.members).toHaveLength(2);
  });

  test('LAB01-AT-03 / LAB011-AT-16: B-then-A in a separate fresh bare document', async ({
    page,
  }) => {
    await page.goto('/?bare=1');
    await expect.poll(async () => (await readAmbient(page)).state).toBe('absent');

    await page.evaluate(() => {
      const b = document.createElement('lab-component-b');
      b.setAttribute('instance-id', 'order-b');
      document.querySelector('#footer-slot')!.append(b);
    });

    await expect
      .poll(async () => (await readSnapshot(page))?.members.map((m) => m.instanceId) ?? [])
      .toEqual(['order-b']);

    await page.evaluate(() => {
      const a = document.createElement('lab-component-a');
      a.setAttribute('instance-id', 'order-a');
      document.querySelector('#header-slot')!.append(a);
    });

    await expect
      .poll(async () => {
        const members = (await readSnapshot(page))?.members ?? [];
        return members.map((m) => m.instanceId).sort();
      })
      .toEqual(['order-a', 'order-b']);

    const snap = await readSnapshot(page);
    expect(snap?.members).toHaveLength(2);
  });

  test('LAB011-AT-12: cold-start injection creates no ambient root', async ({ page }) => {
    await page.goto('/?bare=1');
    await expect.poll(async () => (await readAmbient(page)).state).toBe('absent');

    const result = await page.evaluate(async () => {
      const api = (
        window as unknown as {
          __clmLab: {
            createLogicalRoot: (id?: string) => unknown;
            inspectAmbient: () => AmbientState;
          };
        }
      ).__clmLab;
      const injected = api.createLogicalRoot('cold-inject');
      const host = document.createElement('lab-component-a') as HTMLElement & {
        injectEnvironment: (env: unknown) => void;
        logicalEnvironment?: { id: string };
        registrationStatus: string;
        updateComplete: Promise<boolean>;
      };
      host.setAttribute('instance-id', 'cold-a');
      host.injectEnvironment(injected);
      document.querySelector('#staging-slot')!.append(host);
      await host.updateComplete;
      return {
        status: host.registrationStatus,
        envId: host.logicalEnvironment?.id,
        ambient: api.inspectAmbient(),
      };
    });

    expect(result.status).toBe('registered');
    expect(result.envId).toBe('cold-inject');
    expect(result.ambient.state).toBe('absent');
  });

  test('LAB011-AT-13: diagnostics create no ambient root', async ({ page }) => {
    await page.goto('/?bare=1');
    await page.waitForSelector('lab-diagnostics');
    await expect
      .poll(async () =>
        page.locator('[data-testid="diagnostics"]').getAttribute('data-ambient-state'),
      )
      .toBe('absent');
    expect((await readAmbient(page)).state).toBe('absent');
  });

  test('LAB011-AT-10/11: disconnect clears connected refs; reconnect preserves injection', async ({
    page,
  }) => {
    await page.goto('/?bare=1');

    const cycle = await page.evaluate(async () => {
      const api = (
        window as unknown as {
          __clmLab: { createLogicalRoot: (id?: string) => unknown };
        }
      ).__clmLab;
      const injected = api.createLogicalRoot('reconnect-inject');
      const host = document.createElement('lab-component-a') as HTMLElement & {
        injectEnvironment: (env: unknown) => void;
        logicalEnvironment?: { id: string };
        logicalInstanceId: string;
        registrationStatus: string;
        hasActiveRegistration: boolean;
        updateComplete: Promise<boolean>;
      };
      host.setAttribute('instance-id', 're-a');
      host.injectEnvironment(injected);
      const slot = document.querySelector('#staging-slot')!;
      slot.append(host);
      await host.updateComplete;

      const connected = {
        env: host.logicalEnvironment?.id,
        status: host.registrationStatus,
        active: host.hasActiveRegistration,
        id: host.logicalInstanceId,
      };

      host.remove();
      await host.updateComplete;

      const afterDisconnect = {
        env: host.logicalEnvironment?.id,
        status: host.registrationStatus,
        active: host.hasActiveRegistration,
        id: host.logicalInstanceId,
      };

      slot.append(host);
      await host.updateComplete;

      const afterReconnect = {
        env: host.logicalEnvironment?.id,
        status: host.registrationStatus,
        active: host.hasActiveRegistration,
        id: host.logicalInstanceId,
        ambientMembers: (
          injected as { snapshot: () => { members: Array<{ instanceId: string }> } }
        ).snapshot().members.length,
      };

      return { connected, afterDisconnect, afterReconnect };
    });

    expect(cycle.connected).toEqual({
      env: 'reconnect-inject',
      status: 'registered',
      active: true,
      id: 're-a',
    });
    expect(cycle.afterDisconnect).toEqual({
      env: undefined,
      status: 'unregistered',
      active: false,
      id: 're-a',
    });
    expect(cycle.afterReconnect).toEqual({
      env: 'reconnect-inject',
      status: 'registered',
      active: true,
      id: 're-a',
      ambientMembers: 1,
    });
  });
});
