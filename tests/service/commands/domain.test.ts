import { describe, expect, it, vi } from 'vitest';
import { getDomainInfo } from '../../../service/business-logic/domain';
import * as command from '../../../service/commands/domain';
import {
  buildDomainEmbed,
  buildDomainRow,
} from '../../../service/commands/embeds/domain';
import { fakeOptionsInteraction } from '../../support/discord';
import { DomainAlert } from '../../../service/business-logic/types/domain.types';

vi.mock('../../../service/business-logic/domain');

const info = {
  domain: 'example.com',
  alert: DomainAlert.Ok,
  sections: [
    { name: 'Registro', lines: ['Línea 1', 'Línea 2'] },
    { name: 'DNS', lines: ['A 1.2.3.4'] },
  ],
  links: [
    { label: 'RDAP', url: 'https://rdap.org/domain/example.com' },
    { label: 'DNS', url: 'https://dns.google/' },
  ],
};

describe('/domain command', () => {
  it('[ERROR] lets the error of the lookup go through', async () => {
    vi.mocked(getDomainInfo).mockRejectedValue(new Error('not a domain'));
    const { interaction, editReply } = fakeOptionsInteraction({ name: 'x' });

    await expect(command.execute(interaction)).rejects.toThrow('not a domain');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] asks for a required name of limited length', () => {
    const option = command.data.toJSON().options?.[0] as {
      required?: boolean;
      max_length?: number;
    };

    expect(option.required).toBe(true);
    expect(option.max_length).toBe(300);
  });

  it('[SUCCESS] looks the domain up and answers with the embed and the buttons', async () => {
    vi.mocked(getDomainInfo).mockResolvedValue(info);
    const { interaction, editReply } = fakeOptionsInteraction({
      name: 'example.com',
    });

    await command.execute(interaction);

    expect(getDomainInfo).toHaveBeenCalledWith('example.com');
    const reply = (
      editReply.mock.calls as unknown as [
        { embeds: unknown[]; components: unknown[] },
      ][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
    expect(reply?.components).toHaveLength(1);
  });
});

describe('buildDomainEmbed', () => {
  it.each([
    [DomainAlert.Ok, 0x2ecc71],
    [DomainAlert.Warning, 0xf1c40f],
    [DomainAlert.Critical, 0xe74c3c],
    [DomainAlert.Unknown, 0x95a5a6],
  ] as const)('[SUCCESS] colors the alert %s', (alert, color) => {
    expect(buildDomainEmbed({ ...info, alert }).toJSON().color).toBe(color);
  });

  it('[SUCCESS] shows the domain with one inline field per section', () => {
    const embed = buildDomainEmbed(info).toJSON();

    expect(embed.title).toBe('🌐 example.com');
    expect(embed.fields).toEqual([
      { name: 'Registro', value: 'Línea 1\nLínea 2', inline: true },
      { name: 'DNS', value: 'A 1.2.3.4', inline: true },
    ]);
    expect(embed.timestamp).toBeDefined();
  });
});

describe('buildDomainRow', () => {
  it('[SUCCESS] makes a button for each link', () => {
    expect(
      buildDomainRow(info)
        .toJSON()
        .components.map(button => (button as { label?: string }).label),
    ).toEqual(['RDAP', 'DNS']);
  });
});
