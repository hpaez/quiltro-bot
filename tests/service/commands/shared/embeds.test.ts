import { ButtonStyle } from 'discord.js';
import { describe, expect, it } from 'vitest';
import { buildLinkRow } from '../../../../service/commands/shared/link-row';
import { buildMarketEmbed } from '../../../../service/commands/shared/market-embed';
import { buildShoppingEmbed } from '../../../../service/commands/shared/shopping-embed';

describe('buildLinkRow', () => {
  it('[SUCCESS] makes a link button for each page', () => {
    const row = buildLinkRow(
      { label: 'IMDb', url: 'https://imdb.com', emoji: '⭐' },
      { label: 'Otro', url: 'https://example.com' },
    ).toJSON();

    expect(row.components).toHaveLength(2);
    expect(row.components[0]).toMatchObject({
      style: ButtonStyle.Link,
      label: 'IMDb',
      url: 'https://imdb.com',
      emoji: { name: '⭐' },
    });
    expect(row.components[1]).toMatchObject({
      label: 'Otro',
      url: 'https://example.com',
    });
    expect((row.components[1] as { emoji?: unknown }).emoji).toBeUndefined();
  });
});

describe('buildMarketEmbed', () => {
  it('[SUCCESS] shows the title, link, description, fields and source', () => {
    const embed = buildMarketEmbed({
      title: 'Copec',
      url: 'https://finance.yahoo.com/quote/COPEC.SN',
      description: 'Precio',
      color: 0x123456,
      fields: [{ name: 'Alto', value: '$1', inline: true }],
      source: 'Datos de Yahoo',
    }).toJSON();

    expect(embed).toMatchObject({
      title: 'Copec',
      url: 'https://finance.yahoo.com/quote/COPEC.SN',
      description: 'Precio',
      color: 0x123456,
      fields: [{ name: 'Alto', value: '$1', inline: true }],
      footer: { text: 'Datos de Yahoo' },
    });
  });
});

describe('buildShoppingEmbed', () => {
  const data = {
    title: 'SoloTodo',
    description: 'Ofertas',
    color: 0xabcdef,
    fields: [{ name: 'Tienda', value: 'Producto' }],
    source: 'Datos de SoloTodo',
  };

  it('[SUCCESS] shows the offers without a link when there is none', () => {
    const embed = buildShoppingEmbed(data).toJSON();

    expect(embed).toMatchObject({
      title: 'SoloTodo',
      description: 'Ofertas',
      footer: { text: 'Datos de SoloTodo' },
    });
    expect(embed.url).toBeUndefined();
  });

  it('[SUCCESS] links the title to the search when there is a link', () => {
    expect(
      buildShoppingEmbed({
        ...data,
        url: 'https://solotodo.cl/search?q=x',
      }).toJSON().url,
    ).toBe('https://solotodo.cl/search?q=x');
  });
});
