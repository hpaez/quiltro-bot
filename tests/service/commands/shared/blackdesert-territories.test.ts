import { describe, expect, it } from 'vitest';
import {
  findTerritory,
  TERRITORIES,
} from '../../../../service/commands/shared/blackdesert-territories';

describe('findTerritory', () => {
  it.each(['Narnia', '', 'No Hay', 'Territorio desconocido'])(
    '[ERROR] knows nothing about "%s"',
    text => {
      expect(findTerritory(text)).toBeUndefined();
    },
  );

  it.each([
    ['Valencia', 'valencia'],
    ['  BALENOS  ', 'balenos'],
    ["O'dyllita", 'odyllita'],
    ['Odylita', 'odyllita'],
    ['Montaña del Invierno Sin Fin', 'eternal_winter'],
    ['Alba Radiante', 'morning_light'],
    ['Edania (exterior)', 'edania'],
    ['Kamasylvia', 'kamasylvia'],
  ])('[SUCCESS] finds "%s" as %s', (text, slug) => {
    expect(findTerritory(text)?.slug).toBe(slug);
  });

  it('[SUCCESS] gives every territory a unique name to build its emoji from', () => {
    const slugs = TERRITORIES.map(territory => territory.slug);

    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z_]+$/);
    }
  });

  it('[SUCCESS] knows where to download the emblems of the first seven', () => {
    expect(
      TERRITORIES.slice(0, 7).every(territory =>
        territory.emblemUrl?.startsWith('https://'),
      ),
    ).toBe(true);
  });
});
