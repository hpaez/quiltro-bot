import type { Client } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildBattlefieldMessage,
  toButtonId,
} from '../../../../service/commands/shared/battlefield-message';
import { getApplicationEmoji } from '../../../../service/helper/application-emoji';
import { BattlefieldView } from '../../../../service/business-logic/types/battlefield.types';
import { Language, useLanguage } from '../../../support/i18n';

vi.mock('../../../../service/helper/application-emoji');

const client = { id: 'client' } as unknown as Client<true>;

const player = {
  game: 'Battlefield 1',
  gameCode: 'bf1',
  title: 'DerKows',
  color: 1,
  rank: 'Rango 94',
  rankIcon: 'https://rank.png',
  rankEmojiName: 'bf1_rank_94',
  stats: [],
  weapons: 'w',
  vehicles: 'v',
  classes: 'c',
};

/**
 * Reads the buttons of a reply.
 *
 * @param message - The reply.
 * @returns Id and disabled flag of each button.
 */
const buttons = (
  message: Awaited<ReturnType<typeof buildBattlefieldMessage>>,
) =>
  (
    message.components?.[0] as unknown as {
      toJSON: () => { components: { custom_id: string; disabled?: boolean }[] };
    }
  )
    .toJSON()
    .components.map(button => [button.custom_id, button.disabled]);

/**
 * Reads the description of the embed of a reply.
 *
 * @param message - The reply.
 * @returns The description.
 */
const description = (
  message: Awaited<ReturnType<typeof buildBattlefieldMessage>>,
): unknown =>
  (
    message.embeds?.[0] as unknown as { toJSON: () => { description?: string } }
  ).toJSON().description;

beforeEach(() => {
  vi.mocked(getApplicationEmoji).mockResolvedValue('<:bf1_rank_94:1>');
});

useLanguage(Language.SpanishLatam);

describe('toButtonId', () => {
  it('[SUCCESS] carries the view, game and name', () => {
    expect(toButtonId(BattlefieldView.Weapons, 'bf1', 'Der:Kows')).toBe(
      'battlefield:weapons:bf1:Der:Kows',
    );
  });
});

describe('buildBattlefieldMessage', () => {
  it('[ERROR] uses a medal when the rank emoji cannot be made', async () => {
    vi.mocked(getApplicationEmoji).mockRejectedValue(new Error('no'));

    const message = await buildBattlefieldMessage(
      client,
      player,
      BattlefieldView.Summary,
    );

    expect(description(message)).toBe('### 🎖️ Rango 94');
  });

  it('[ERROR] does not ask for an emoji when there is no rank icon', async () => {
    await buildBattlefieldMessage(
      client,
      { ...player, rankIcon: undefined, rankEmojiName: undefined },
      BattlefieldView.Summary,
    );

    expect(getApplicationEmoji).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shows the summary with the rank emoji and the buttons', async () => {
    const message = await buildBattlefieldMessage(
      client,
      player,
      BattlefieldView.Summary,
    );

    expect(getApplicationEmoji).toHaveBeenCalledWith({
      client,
      name: 'bf1_rank_94',
      imageUrl: 'https://rank.png',
      hosts: ['cdn.gametools.network', 'eaassets-a.akamaihd.net'],
    });
    expect(description(message)).toBe('### <:bf1_rank_94:1> Rango 94');
    expect(message).toMatchObject({ content: '', files: [], attachments: [] });
    expect(buttons(message)).toEqual([
      ['battlefield:summary:bf1:DerKows', true],
      ['battlefield:weapons:bf1:DerKows', false],
      ['battlefield:vehicles:bf1:DerKows', false],
      ['battlefield:classes:bf1:DerKows', false],
    ]);
  });

  it('[SUCCESS] shows a list without asking for the emoji', async () => {
    const message = await buildBattlefieldMessage(
      client,
      player,
      BattlefieldView.Vehicles,
    );

    expect(getApplicationEmoji).not.toHaveBeenCalled();
    expect(description(message)).toBe('### 🚜 Mejores vehículos\nv');
    expect(buttons(message)[2]).toEqual([
      'battlefield:vehicles:bf1:DerKows',
      true,
    ]);
  });
});
