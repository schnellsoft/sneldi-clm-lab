import { expect, test, type Page } from '@playwright/test';

interface SnapshotMember {
  instanceId: string;
  tagName: string;
}

interface Snapshot {
  environmentId: string;
  members: SnapshotMember[];
}

async function waitForAmbient(page: Page): Promise<Snapshot> {
  await page.waitForFunction(() => {
    const api = (
      window as unknown as {
        __clmLab?: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
      }
    ).__clmLab;
    return Boolean(api?.peekEnvironment());
  });

  return page.evaluate(() => {
    const env = (
      window as unknown as {
        __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } };
      }
    ).__clmLab.peekEnvironment();
    return env.snapshot();
  });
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

  test('LAB01-AT-03: reversed initialization order yields equivalent shared membership', async ({
    page,
  }) => {
    await page.evaluate(() => {
      document.querySelector('#header-slot')?.replaceChildren();
      document.querySelector('#footer-slot')?.replaceChildren();
    });

    await page.waitForFunction(() => {
      const env = (
        window as unknown as {
          __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
        }
      ).__clmLab.peekEnvironment();
      return !env || env.snapshot().members.length === 0;
    });

    await page.evaluate(() => {
      const footer = document.querySelector('#footer-slot')!;
      const b = document.createElement('lab-component-b');
      b.setAttribute('instance-id', 'order-b');
      footer.append(b);
    });

    await page.waitForFunction(() => {
      const env = (
        window as unknown as {
          __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
        }
      ).__clmLab.peekEnvironment();
      return env?.snapshot().members.some((m) => m.instanceId === 'order-b');
    });

    const afterB = await readSnapshot(page);

    await page.evaluate(() => {
      const header = document.querySelector('#header-slot')!;
      const a = document.createElement('lab-component-a');
      a.setAttribute('instance-id', 'order-a');
      header.append(a);
    });

    await page.waitForFunction(() => {
      const env = (
        window as unknown as {
          __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
        }
      ).__clmLab.peekEnvironment();
      return env?.snapshot().members.length === 2;
    });

    const afterBoth = await readSnapshot(page);
    expect(afterBoth?.environmentId).toBe(afterB?.environmentId);
    expect(afterBoth?.members.map((m) => m.instanceId).sort()).toEqual([
      'order-a',
      'order-b',
    ]);
  });

  test('LAB01-AT-07/08: remove unregisters; reconnect restores without duplication', async ({
    page,
  }) => {
    await waitForAmbient(page);

    await page.click('#remove-a');
    await page.waitForFunction(() => {
      const env = (
        window as unknown as {
          __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
        }
      ).__clmLab.peekEnvironment();
      return env?.snapshot().members.length === 1;
    });

    let snap = await readSnapshot(page);
    expect(snap?.members).toHaveLength(1);
    expect(snap?.members[0]?.tagName).toBe('lab-component-b');

    await page.evaluate(() => {
      const header = document.querySelector('#header-slot')!;
      const a = document.createElement('lab-component-a');
      a.setAttribute('instance-id', 'demo-a');
      header.append(a);
    });

    await page.waitForFunction(() => {
      const env = (
        window as unknown as {
          __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
        }
      ).__clmLab.peekEnvironment();
      return env?.snapshot().members.length === 2;
    });

    snap = await readSnapshot(page);
    expect(snap?.members).toHaveLength(2);
    expect(snap?.members.filter((m) => m.instanceId === 'demo-a')).toHaveLength(1);

    await page.click('#reconnect-a');
    await page.waitForTimeout(100);
    snap = await readSnapshot(page);
    expect(snap?.members.filter((m) => m.instanceId === 'demo-a')).toHaveLength(1);
    expect(snap?.members).toHaveLength(2);
  });

  test('LAB01-AT-09: moving between DOM branches preserves membership', async ({ page }) => {
    const before = await waitForAmbient(page);
    const envId = before.environmentId;

    await page.click('#move-a-to-footer');
    await page.waitForFunction(() => {
      const footer = document.querySelector('[data-testid="footer-branch"]');
      return Boolean(footer?.querySelector('lab-component-a'));
    });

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
    await page.waitForFunction(() => {
      const env = (
        window as unknown as {
          __clmLab: { peekEnvironment: () => { snapshot: () => Snapshot } | undefined };
        }
      ).__clmLab.peekEnvironment();
      return env?.snapshot().members.length === 1;
    });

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
