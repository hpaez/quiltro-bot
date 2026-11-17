import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import {
  getStatusReport,
  parseStatuspage,
} from '../../../service/integrations/status';
import type { StatusService } from '../../../service/integrations/types/status.types';
import { ServiceHealth } from '../../../service/integrations/types/status.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const summary = (overrides: Record<string, unknown> = {}) => ({
  status: { indicator: 'none' },
  components: [],
  incidents: [],
  scheduled_maintenances: [],
  ...overrides,
});

describe('parseStatuspage', () => {
  it.each([
    ['null', null],
    ['text', 'down'],
    ['an object without status', {}],
    ['an indicator that is not text', { status: { indicator: 3 } }],
    ['an unknown indicator', { status: { indicator: 'weird' } }],
  ])('[ERROR] rejects %s', (_, raw) => {
    expect(() => parseStatuspage(raw)).toThrow();
  });

  it.each([
    ['none', ServiceHealth.Operational],
    ['minor', ServiceHealth.Degraded],
    ['major', ServiceHealth.Outage],
    ['critical', ServiceHealth.Outage],
  ])('[SUCCESS] maps the indicator %s to %s', (indicator, health) => {
    expect(parseStatuspage(summary({ status: { indicator } })).health).toBe(
      health,
    );
  });

  it('[SUCCESS] lists only the components that are not operational, skipping groups', () => {
    const report = parseStatuspage(
      summary({
        status: { indicator: 'minor' },
        components: [
          { name: 'API', status: 'operational' },
          { name: 'Login', status: 'partial_outage' },
          { name: 'Billing', status: 'major_outage' },
          { name: 'Docs', status: 'under_maintenance' },
          { name: 'Odd', status: 'something_new' },
          { name: 'NoStatus' },
          { name: 'Group', status: 'major_outage', group: true },
          { status: 'major_outage' },
          'junk',
        ],
      }),
    );

    expect(report.components).toEqual([
      { name: 'Login', health: ServiceHealth.Degraded },
      { name: 'Billing', health: ServiceHealth.Outage },
      { name: 'Docs', health: ServiceHealth.Maintenance },
      { name: 'Odd', health: ServiceHealth.Unknown },
      { name: 'NoStatus', health: ServiceHealth.Unknown },
    ]);
  });

  it('[SUCCESS] reads no components, incidents or maintenances when they are not lists', () => {
    expect(
      parseStatuspage(
        summary({
          components: 'nope',
          incidents: null,
          scheduled_maintenances: {},
        }),
      ),
    ).toMatchObject({ components: [], incidents: [] });
  });

  it('[SUCCESS] reads the incidents with their newest update', () => {
    const report = parseStatuspage(
      summary({
        incidents: [
          {
            name: 'Slow',
            incident_updates: [{ body: '  Fixing  ' }, { body: 'old' }],
          },
          { name: 'Quiet', incident_updates: [{ body: '   ' }] },
          { name: 'Bare' },
          { name: 'Odd', incident_updates: ['x', { body: 'second' }] },
          { other: true },
        ],
      }),
    );

    expect(report.incidents).toEqual([
      { name: 'Slow', latestUpdate: 'Fixing' },
      { name: 'Quiet', latestUpdate: undefined },
      { name: 'Bare', latestUpdate: undefined },
      { name: 'Odd', latestUpdate: 'second' },
    ]);
  });

  it('[SUCCESS] shows maintenance only when nothing worse is happening', () => {
    const maintenance = [{ name: 'DB', status: 'in_progress' }];

    expect(
      parseStatuspage(summary({ scheduled_maintenances: maintenance })).health,
    ).toBe(ServiceHealth.Maintenance);
    expect(
      parseStatuspage(
        summary({
          status: { indicator: 'major' },
          scheduled_maintenances: maintenance,
        }),
      ).health,
    ).toBe(ServiceHealth.Outage);
    expect(
      parseStatuspage(
        summary({
          scheduled_maintenances: [{ name: 'DB', status: 'scheduled' }],
        }),
      ).health,
    ).toBe(ServiceHealth.Operational);
  });
});

describe('getStatusReport', () => {
  const page: StatusService = {
    id: 'test-page',
    name: 'Test',
    emoji: '🧪',
    pageUrl: 'https://status.test',
    source: { kind: 'statuspage', apiUrl: 'https://status.test/api/v2' },
  };
  const probe: StatusService = {
    id: 'test-probe',
    name: 'Probe',
    emoji: '🧪',
    pageUrl: 'https://probe.test',
    source: { kind: 'probe', url: 'https://probe.test' },
  };

  beforeEach(() => {
    clearCache();
  });

  it('[ERROR] reports unknown, never throwing, when the status page fails', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(getStatusReport(page)).resolves.toEqual({
      health: ServiceHealth.Unknown,
      components: [],
      incidents: [],
    });
  });

  it('[ERROR] reports unknown when the answer is not a status page', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: '<html>',
      status: 200,
      headers: new Headers(),
    });

    expect((await getStatusReport(page)).health).toBe(ServiceHealth.Unknown);
  });

  it('[ERROR] reports an outage when a probed site answers with a server error', async () => {
    vi.spyOn(http, 'probe').mockResolvedValue({ status: 503, elapsedMs: 40 });

    await expect(getStatusReport(probe)).resolves.toMatchObject({
      health: ServiceHealth.Outage,
      responseMs: undefined,
    });
  });

  it('[ERROR] reports an outage when a probed site does not answer at all', async () => {
    vi.spyOn(http, 'probe').mockResolvedValue({
      status: undefined,
      elapsedMs: 5000,
    });

    expect((await getStatusReport(probe)).health).toBe(ServiceHealth.Outage);
  });

  it('[SUCCESS] reads the summary of a service that has a status page', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: summary({ status: { indicator: 'minor' } }),
      status: 200,
      headers: new Headers(),
    });

    const report = await getStatusReport(page);

    expect(report.health).toBe(ServiceHealth.Degraded);
    expect(http.get).toHaveBeenCalledWith(
      'https://status.test/api/v2/summary.json',
    );
  });

  it('[SUCCESS] counts any answer below 500 as up, with the response time', async () => {
    vi.spyOn(http, 'probe').mockResolvedValue({ status: 403, elapsedMs: 120 });

    await expect(getStatusReport(probe)).resolves.toMatchObject({
      health: ServiceHealth.Operational,
      responseMs: 120,
    });
  });

  it('[SUCCESS] shares one request between people asking at the same time', async () => {
    vi.spyOn(http, 'probe').mockResolvedValue({ status: 200, elapsedMs: 10 });

    await Promise.all([getStatusReport(probe), getStatusReport(probe)]);

    expect(http.probe).toHaveBeenCalledTimes(1);
  });
});
