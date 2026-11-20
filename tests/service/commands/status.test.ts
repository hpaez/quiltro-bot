import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Status from '../../../service/business-logic/status';
import {
  getServiceStatus,
  getStatusOverview,
} from '../../../service/business-logic/status';
import * as command from '../../../service/commands/status';
import {
  buildStatusEmbed,
  buildStatusOverviewEmbed,
  buildStatusRow,
} from '../../../service/commands/embeds/status';
import { ServiceHealth } from '../../../service/integrations/types/status.types';
import { fakeOptionsInteraction } from '../../support/discord';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/status', async importOriginal => ({
  ...(await importOriginal<typeof Status>()),
  getServiceStatus: vi.fn(),
  getStatusOverview: vi.fn(),
}));

const status = {
  title: 'GitHub',
  health: ServiceHealth.Degraded,
  label: 'Rendimiento degradado',
  details: ['• Actions lento'],
  pageUrl: 'https://www.githubstatus.com',
  source: 'Datos de githubstatus.com',
};

beforeEach(() => {
  vi.mocked(getServiceStatus).mockResolvedValue(status);
  vi.mocked(getStatusOverview).mockResolvedValue({
    health: ServiceHealth.Operational,
    lines: ['🟢 GitHub'],
  });
});

useLanguage(Language.SpanishLatam);

describe('/status command', () => {
  it('[ERROR] lets the error of the check go through', async () => {
    vi.mocked(getServiceStatus).mockRejectedValue(new Error('unknown service'));
    const { interaction } = fakeOptionsInteraction({ service: 'nope' });

    await expect(command.execute(interaction)).rejects.toThrow(
      'unknown service',
    );
  });

  it('[SUCCESS] offers the services as choices, none required', () => {
    const option = command.data.toJSON().options?.[0] as {
      required?: boolean;
      choices?: unknown[];
    };

    expect(option.required).toBeFalsy();
    expect(option.choices?.length).toBeGreaterThan(5);
  });

  it('[SUCCESS] lists every service when none is chosen', async () => {
    const { interaction, editReply } = fakeOptionsInteraction();

    await command.execute(interaction);

    expect(getStatusOverview).toHaveBeenCalled();
    expect(getServiceStatus).not.toHaveBeenCalled();
    expect(editReply.mock.calls[0]).toBeDefined();
  });

  it('[SUCCESS] shows the detail and a link to the page of the chosen service', async () => {
    const { interaction, editReply } = fakeOptionsInteraction({
      service: 'github',
    });

    await command.execute(interaction);

    expect(getServiceStatus).toHaveBeenCalledWith('github');
    const reply = (
      editReply.mock.calls as unknown as [
        { embeds: unknown[]; components: unknown[] },
      ][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
    expect(reply?.components).toHaveLength(1);
  });
});

describe('status embeds', () => {
  it.each([
    [ServiceHealth.Operational, 0x2ecc71],
    [ServiceHealth.Degraded, 0xf1c40f],
    [ServiceHealth.Outage, 0xe74c3c],
    [ServiceHealth.Maintenance, 0x3498db],
    [ServiceHealth.Unknown, 0x95a5a6],
  ])('[SUCCESS] colors the health %s', (health, color) => {
    expect(buildStatusEmbed({ ...status, health }).toJSON().color).toBe(color);
    expect(
      buildStatusOverviewEmbed({ health, lines: ['x'] }).toJSON().color,
    ).toBe(color);
  });

  it('[SUCCESS] shows the label and the details of a service', () => {
    const embed = buildStatusEmbed(status).toJSON();

    expect(embed.title).toBe('GitHub');
    expect(embed.description).toBe(
      '### Rendimiento degradado\n• Actions lento',
    );
    expect(embed.footer?.text).toBe('Datos de githubstatus.com');
  });

  it('[SUCCESS] lists the services in the overview and hints how to see one', () => {
    const embed = buildStatusOverviewEmbed({
      health: ServiceHealth.Operational,
      lines: ['🟢 A', '🔴 B'],
    }).toJSON();

    expect(embed.title).toBe('🛰️ Estado de los servicios');
    expect(embed.description).toBe('🟢 A\n🔴 B');
    expect(embed.footer?.text).toContain('/status service:');
  });

  it('[SUCCESS] makes a button to the status page', () => {
    expect(buildStatusRow(status).toJSON().components[0]).toMatchObject({
      label: 'Página de estado',
      url: 'https://www.githubstatus.com',
    });
  });
});
