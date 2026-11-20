import { describe, expect, it, vi } from 'vitest';
import {
  getServiceStatus,
  getStatusOverview,
  STATUS_CHOICES,
} from '../../../service/business-logic/status';
import { NotFoundError } from '../../../service/helper/errors';
import type * as Status from '../../../service/integrations/status';
import {
  getStatusReport,
  STATUS_SERVICES,
} from '../../../service/integrations/status';
import type { StatusReport } from '../../../service/integrations/types/status.types';
import { ServiceHealth } from '../../../service/integrations/types/status.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/status', async importOriginal => ({
  ...(await importOriginal<typeof Status>()),
  getStatusReport: vi.fn(),
}));

const report = (overrides: Partial<StatusReport> = {}): StatusReport => ({
  health: ServiceHealth.Operational,
  components: [],
  incidents: [],
  ...overrides,
});

/** Answers every service with the same report, except the ones listed. */
const answerWith = (
  base: StatusReport,
  special: Record<string, StatusReport> = {},
): void => {
  vi.mocked(getStatusReport).mockImplementation(service =>
    Promise.resolve(special[service.id] ?? base),
  );
};

useLanguage(Language.SpanishLatam);

describe('STATUS_CHOICES', () => {
  it('[SUCCESS] offers every service once, within the limit Discord sets for choices', () => {
    expect(STATUS_CHOICES).toHaveLength(STATUS_SERVICES.length);
    expect(new Set(STATUS_CHOICES.map(choice => choice.value)).size).toBe(
      STATUS_SERVICES.length,
    );
    expect(STATUS_CHOICES.length).toBeLessThanOrEqual(25);
  });

  it('[SUCCESS] has names and values Discord accepts', () => {
    for (const { name, value } of STATUS_CHOICES) {
      expect(name.length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(100);
      expect(value.length).toBeLessThanOrEqual(100);
    }
  });
});

describe('getServiceStatus', () => {
  it('[ERROR] rejects a service that does not exist, without checking anything', async () => {
    await expect(getServiceStatus('nope')).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(getStatusReport).not.toHaveBeenCalled();
  });

  it('[ERROR] explains that an unreadable status page is not an outage', async () => {
    answerWith(report({ health: ServiceHealth.Unknown }));

    const { details, label } = await getServiceStatus('github');

    expect(label).toBe('⚪ Sin datos');
    expect(details[0]).toContain('No pude leer su página de estado');
    expect(details[0]).toContain('no significa que esté caído');
  });

  it('[SUCCESS] says a healthy service is operational', async () => {
    answerWith(report());

    const status = await getServiceStatus('github');

    expect(status.health).toBe(ServiceHealth.Operational);
    expect(status.label).toBe('🟢 Operativo');
    expect(status.title).toContain('GitHub');
    expect(status.details).toEqual([]);
    expect(status.pageUrl).toMatch(/^https:\/\//);
  });

  it('[SUCCESS] lists the failing parts and the open incidents', async () => {
    answerWith(
      report({
        health: ServiceHealth.Degraded,
        components: [{ name: 'API', health: ServiceHealth.Outage }],
        incidents: [{ name: 'Slow responses', latestUpdate: 'We are on it.' }],
      }),
    );

    const { details, label } = await getServiceStatus('github');

    expect(label).toBe('🟡 Con problemas');
    expect(details).toEqual([
      '• API: 🔴 Caído',
      '⚠️ Slow responses',
      '-# We are on it.',
    ]);
  });

  it('[SUCCESS] lists an incident without update on a single line', async () => {
    answerWith(
      report({
        health: ServiceHealth.Degraded,
        incidents: [{ name: 'Slow responses' }],
      }),
    );

    const { details } = await getServiceStatus('github');

    expect(details).toEqual(['⚠️ Slow responses']);
  });

  it('[SUCCESS] shortens an update that is too long', async () => {
    answerWith(
      report({
        health: ServiceHealth.Degraded,
        incidents: [{ name: 'Long', latestUpdate: 'x'.repeat(500) }],
      }),
    );

    const { details } = await getServiceStatus('github');

    expect(details[1]?.length).toBeLessThanOrEqual(205);
  });

  it('[SUCCESS] caps the list of parts and says how many are left out', async () => {
    answerWith(
      report({
        health: ServiceHealth.Degraded,
        components: Array.from({ length: 12 }, (_, index) => ({
          name: `Part ${index}`,
          health: ServiceHealth.Degraded,
        })),
      }),
    );

    const { details } = await getServiceStatus('github');

    expect(details).toHaveLength(9);
    expect(details.at(-1)).toBe('• …y 4 más');
  });

  it('[SUCCESS] shows the response time of the services that are only probed', async () => {
    const probed = STATUS_SERVICES.find(
      service => service.source.kind === 'probe',
    );
    if (!probed) {
      return;
    }
    answerWith(report({ responseMs: 123 }));

    const status = await getServiceStatus(probed.id);

    expect(status.details).toContain('-# Respondió en 123 ms');
    expect(status.source).toContain('solo compruebo que su sitio responda');
  });

  it('[SUCCESS] credits the status page for the services that publish one', async () => {
    const withPage = STATUS_SERVICES.find(
      service => service.source.kind === 'statuspage',
    );
    answerWith(report());

    const status = await getServiceStatus(withPage?.id ?? 'github');

    expect(status.source).toContain('página de estado oficial');
  });
});

describe('getStatusOverview', () => {
  const [first, second] = STATUS_SERVICES;

  it('[SUCCESS] checks every service and writes one line each', async () => {
    answerWith(report());

    const overview = await getStatusOverview();

    expect(getStatusReport).toHaveBeenCalledTimes(STATUS_SERVICES.length);
    expect(overview.lines).toHaveLength(STATUS_SERVICES.length);
    expect(overview.lines[0]).toContain(`**${first?.name}**`);
    expect(overview.lines[0]).toContain('🟢 Operativo');
    expect(overview.health).toBe(ServiceHealth.Operational);
  });

  it('[SUCCESS] is as bad as the worst service', async () => {
    answerWith(report(), {
      [first?.id ?? '']: report({ health: ServiceHealth.Degraded }),
      [second?.id ?? '']: report({ health: ServiceHealth.Outage }),
    });

    const overview = await getStatusOverview();

    expect(overview.health).toBe(ServiceHealth.Outage);
    expect(overview.lines[0]).toContain('🟡 Con problemas');
    expect(overview.lines[1]).toContain('🔴 Caído');
  });

  it.each([
    [ServiceHealth.Degraded, ServiceHealth.Maintenance],
    [ServiceHealth.Maintenance, ServiceHealth.Unknown],
    [ServiceHealth.Unknown, ServiceHealth.Operational],
  ])('[SUCCESS] puts %s before %s', async (worse, better) => {
    answerWith(report({ health: better }), {
      [first?.id ?? '']: report({ health: worse }),
    });

    expect((await getStatusOverview()).health).toBe(worse);
  });
});
