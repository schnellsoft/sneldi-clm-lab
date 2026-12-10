import { expect, test } from '@playwright/test';

/**
 * LAB011-AT-19 requires a real insecure HTTP context (not localhost/loopback).
 * Enable with:
 *   PLAYWRIGHT_INSECURE_BASE_URL=http://<private-ipv4>:<port> pnpm test:e2e
 */

const insecureBase = process.env.PLAYWRIGHT_INSECURE_BASE_URL;

test.describe('LAB-01.1 insecure-context identity', () => {
  test('LAB011-AT-19: automatic identities work in a real insecure HTTP context', async ({
    browser,
  }) => {
    test.skip(
      !insecureBase || /localhost|127\.0\.0\.1|\[::1\]/.test(insecureBase),
      'Set PLAYWRIGHT_INSECURE_BASE_URL to a non-loopback HTTP origin to verify LAB011-AT-19',
    );

    const context = await browser.newContext({ baseURL: insecureBase });
    const page = await context.newPage();

    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    await page.goto('/?bare=1');

    const probe = await page.evaluate(() => ({
      isSecureContext: window.isSecureContext,
      hasRandomUUID: typeof crypto.randomUUID === 'function',
      hasGetRandomValues: typeof crypto.getRandomValues === 'function',
      origin: location.origin,
    }));

    expect(probe.origin).toBe(new URL(insecureBase!).origin);
    expect(probe.isSecureContext).toBe(false);
    expect(probe.hasRandomUUID).toBe(false);
    expect(probe.hasGetRandomValues).toBe(true);

    const cycle = await page.evaluate(async () => {
      const api = (
        window as unknown as {
          __clmLab: {
            createLabIdentity: (cryptoImpl?: Crypto | null) => {
              id: string;
              source: string;
            };
            inspectAmbient: () =>
              | { state: 'absent' }
              | {
                  state: 'compatible';
                  environment: {
                    id: string;
                    snapshot: () => {
                      environmentId: string;
                      members: Array<{ instanceId: string; tagName: string }>;
                    };
                  };
                };
          };
        }
      ).__clmLab;

      // Exercise the real browser crypto object (no stub) so the fallback path is used.
      const identityProbe = api.createLabIdentity(crypto);
      expectSource(identityProbe.source);

      const header = document.querySelector('#header-slot')!;
      const footer = document.querySelector('#footer-slot')!;

      const a = document.createElement('lab-component-a') as HTMLElement & {
        logicalInstanceId: string;
        logicalEnvironment?: { id: string };
        registrationStatus: string;
        hasActiveRegistration: boolean;
        updateComplete: Promise<boolean>;
      };
      const b = document.createElement('lab-component-b') as HTMLElement & {
        logicalInstanceId: string;
        logicalEnvironment?: { id: string };
        registrationStatus: string;
        hasActiveRegistration: boolean;
        updateComplete: Promise<boolean>;
      };

      header.append(a);
      footer.append(b);
      await a.updateComplete;
      await b.updateComplete;

      const ambient = api.inspectAmbient();
      if (ambient.state !== 'compatible') {
        throw new Error(`expected compatible ambient, got ${ambient.state}`);
      }

      const snapshot = ambient.environment.snapshot();
      const connected = {
        identitySource: identityProbe.source,
        envId: ambient.environment.id,
        snapshotEnvId: snapshot.environmentId,
        aId: a.logicalInstanceId,
        bId: b.logicalInstanceId,
        aEnv: a.logicalEnvironment?.id,
        bEnv: b.logicalEnvironment?.id,
        aStatus: a.registrationStatus,
        bStatus: b.registrationStatus,
        aActive: a.hasActiveRegistration,
        bActive: b.hasActiveRegistration,
        memberIds: snapshot.members.map((m) => m.instanceId).sort(),
      };

      a.remove();
      await a.updateComplete;
      const afterDisconnect = {
        aId: a.logicalInstanceId,
        aEnv: a.logicalEnvironment?.id,
        aStatus: a.registrationStatus,
        aActive: a.hasActiveRegistration,
      };

      header.append(a);
      await a.updateComplete;
      const afterReconnect = {
        aId: a.logicalInstanceId,
        aEnv: a.logicalEnvironment?.id,
        aStatus: a.registrationStatus,
        aActive: a.hasActiveRegistration,
      };

      return { connected, afterDisconnect, afterReconnect };

      function expectSource(source: string): void {
        if (source !== 'getRandomValues') {
          throw new Error(`expected getRandomValues fallback, got ${source}`);
        }
      }
    });

    expect(cycle.connected.identitySource).toBe('getRandomValues');
    expect(cycle.connected.envId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(cycle.connected.snapshotEnvId).toBe(cycle.connected.envId);
    expect(cycle.connected.aId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(cycle.connected.bId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(cycle.connected.aId).not.toBe(cycle.connected.bId);
    expect(cycle.connected.aEnv).toBe(cycle.connected.envId);
    expect(cycle.connected.bEnv).toBe(cycle.connected.envId);
    expect(cycle.connected.aStatus).toBe('registered');
    expect(cycle.connected.bStatus).toBe('registered');
    expect(cycle.connected.aActive).toBe(true);
    expect(cycle.connected.bActive).toBe(true);
    expect(cycle.connected.memberIds).toEqual(
      [cycle.connected.aId, cycle.connected.bId].sort(),
    );

    expect(cycle.afterDisconnect).toEqual({
      aId: cycle.connected.aId,
      aEnv: undefined,
      aStatus: 'unregistered',
      aActive: false,
    });
    expect(cycle.afterReconnect).toEqual({
      aId: cycle.connected.aId,
      aEnv: cycle.connected.envId,
      aStatus: 'registered',
      aActive: true,
    });

    expect(pageErrors).toEqual([]);

    await context.close();
  });
});
