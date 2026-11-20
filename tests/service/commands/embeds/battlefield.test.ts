import { describe, expect, it } from 'vitest';
import {
  buildBanEmbed,
  buildPlatoonEmbed,
  buildPlayerEmbed,
  buildServersEmbed,
  buildStatusEmbed,
} from '../../../../service/commands/embeds/battlefield';
import { BattlefieldView } from '../../../../service/business-logic/types/battlefield.types';
import { Language, useLanguage } from '../../../support/i18n';

const base = { game: 'Battlefield 1', title: 'DerKows', color: 0xc8a24a };

const player = {
  ...base,
  gameCode: 'bf1',
  gameIcon: 'https://icon.jpg',
  website: 'https://gametools.network/x',
  thumbnail: 'https://avatar.png',
  banner: 'https://banner.jpg',
  rank: 'Rango 94',
  platoon: '[SG] Suicide Guys',
  stats: [{ name: '🎯 K/D', value: '1,31' }],
  progress: 'Armas: 1/2 (50%)',
  weapons: 'w',
  weaponImage: 'https://weapon.png',
  vehicles: 'v',
  classes: 'c',
  classImage: 'https://class.png',
};

useLanguage(Language.SpanishLatam);

describe('buildPlayerEmbed', () => {
  it('[ERROR] goes without banner, progress and platoon when there are none', () => {
    const embed = buildPlayerEmbed(
      {
        ...player,
        banner: undefined,
        progress: undefined,
        platoon: undefined,
        rank: undefined,
      },
      BattlefieldView.Summary,
    ).toJSON();

    expect(embed.image).toBeUndefined();
    expect(embed.fields).toHaveLength(1);
    expect(embed.description).toBe('### 🎖️ Battlefield 1');
  });

  it('[ERROR] keeps the avatar when the list has no picture', () => {
    const embed = buildPlayerEmbed(player, BattlefieldView.Vehicles).toJSON();

    expect(embed.thumbnail).toEqual({ url: 'https://avatar.png' });
  });

  it('[SUCCESS] shows the summary with the rank emoji, the banner and inline stats', () => {
    const embed = buildPlayerEmbed(
      player,
      BattlefieldView.Summary,
      '<:bf1_rank_94:1>',
    ).toJSON();

    expect(embed).toMatchObject({
      title: 'DerKows',
      url: 'https://gametools.network/x',
      author: { name: 'Battlefield 1', icon_url: 'https://icon.jpg' },
      thumbnail: { url: 'https://avatar.png' },
      image: { url: 'https://banner.jpg' },
      description:
        '### <:bf1_rank_94:1> Rango 94\n🛡️ Pelotón: **[SG] Suicide Guys**',
      footer: { text: 'Datos de gametools.network' },
      fields: [
        { name: '🎯 K/D', value: '1,31', inline: true },
        { name: '📋 Progreso', value: 'Armas: 1/2 (50%)' },
      ],
    });
  });

  it.each([
    [BattlefieldView.Weapons, '### 🔫 Mejores armas\nw', 'https://weapon.png'],
    [
      BattlefieldView.Vehicles,
      '### 🚜 Mejores vehículos\nv',
      'https://avatar.png',
    ],
    [BattlefieldView.Classes, '### 🪖 Clases\nc', 'https://class.png'],
  ] as const)(
    '[SUCCESS] shows the %s list with its picture',
    (view, description, thumbnail) => {
      const embed = buildPlayerEmbed(player, view).toJSON();

      expect(embed.description).toBe(description);
      expect(embed.thumbnail).toEqual({ url: thumbnail });
      expect(embed.image).toEqual({ url: 'https://banner.jpg' });
    },
  );
});

describe('buildServersEmbed', () => {
  it('[ERROR] has no image when no server matched', () => {
    const embed = buildServersEmbed({ ...base, description: 'none' }).toJSON();

    expect(embed.image).toBeUndefined();
    expect(embed.url).toBeUndefined();
    expect(embed.thumbnail).toBeUndefined();
  });

  it('[SUCCESS] shows the map of the busiest server', () => {
    const embed = buildServersEmbed({
      ...base,
      description: 'list',
      image: 'https://map.jpg',
    }).toJSON();

    expect(embed).toMatchObject({
      description: 'list',
      image: { url: 'https://map.jpg' },
    });
  });
});

describe('buildStatusEmbed', () => {
  it('[SUCCESS] shows the banner of the game', () => {
    const embed = buildStatusEmbed({
      ...base,
      description: 'totals',
      fields: [],
      banner: 'https://banner.jpg',
    }).toJSON();

    expect(embed.image).toEqual({ url: 'https://banner.jpg' });
  });

  it('[SUCCESS] shows the totals and inline fields', () => {
    const embed = buildStatusEmbed({
      ...base,
      description: 'totals',
      fields: [{ name: 'a', value: 'b' }],
    }).toJSON();

    expect(embed).toMatchObject({
      description: 'totals',
      fields: [{ name: 'a', value: 'b', inline: true }],
    });
  });
});

describe('buildPlatoonEmbed', () => {
  it('[SUCCESS] shows the platoon with its fields', () => {
    const embed = buildPlatoonEmbed({
      ...base,
      thumbnail: 'https://emblem.png',
      description: 'desc',
      fields: [{ name: 'm', value: 'x' }],
    }).toJSON();

    expect(embed).toMatchObject({
      description: 'desc',
      thumbnail: { url: 'https://emblem.png' },
      fields: [{ name: 'm', value: 'x' }],
    });
  });
});

describe('buildBanEmbed', () => {
  it('[SUCCESS] shows the verdict', () => {
    expect(
      buildBanEmbed({ ...base, description: 'ok' }).toJSON().description,
    ).toBe('ok');
  });
});
