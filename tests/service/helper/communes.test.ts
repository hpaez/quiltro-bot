import { describe, expect, it } from 'vitest';
import {
  communeKey,
  COMMUNES,
  findCommune,
  suggestCommunes,
} from '../../../service/helper/communes';
import { Region } from '../../../service/helper/types/communes.types';

describe('COMMUNES', () => {
  it('[ERROR] has no two communes with the same name', () => {
    const keys = COMMUNES.map(commune => communeKey(commune.name));

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('[SUCCESS] lists the 346 communes of Chile', () => {
    expect(COMMUNES).toHaveLength(346);
  });
});

describe('communeKey', () => {
  it('[SUCCESS] ignores case, accents, apostrophes and repeated spaces', () => {
    expect(communeKey('  Viña   del MAR ')).toBe('vina del mar');
    expect(communeKey('O’Higgins')).toBe(communeKey("O'Higgins"));
    expect(communeKey("O'Higgins")).toBe('ohiggins');
  });
});

describe('findCommune', () => {
  it.each([
    ['a place that is not a commune', 'Narnia'],
    ['only part of a name', 'Valle'],
    ['an empty text', ''],
  ])('[ERROR] finds nothing for %s', (_name, text) => {
    expect(findCommune(text)).toBeUndefined();
  });

  it('[SUCCESS] finds the commune however it is written', () => {
    expect(findCommune('vina del mar')).toEqual({
      name: 'Viña del Mar',
      region: Region.Valparaiso,
    });
    expect(findCommune('OHIGGINS')).toEqual({
      name: "O'Higgins",
      region: Region.Aysen,
    });
  });
});

describe('suggestCommunes', () => {
  it('[ERROR] suggests nothing when no commune contains the text', () => {
    expect(suggestCommunes('xyz')).toEqual([]);
  });

  it('[SUCCESS] puts the names that start with the text first, then the words, then the rest', () => {
    const names = suggestCommunes('andes').map(commune => commune.name);

    expect(names).toEqual(['Los Andes', 'Rinconada de Los Andes']);
    expect(suggestCommunes('vall').map(commune => commune.name)).toEqual([
      'Vallenar',
      'Ovalle',
    ]);
    expect(suggestCommunes('lagos').map(commune => commune.name)).toEqual([
      'General Lagos',
      'Los Lagos',
    ]);
  });

  it('[SUCCESS] sorts the communes of the same kind of match alphabetically', () => {
    const names = suggestCommunes('puerto').map(commune => commune.name);

    expect(names).toEqual(['Puerto Montt', 'Puerto Octay', 'Puerto Varas']);
  });

  it('[SUCCESS] gives at most 25 communes, or the limit asked for', () => {
    expect(suggestCommunes('')).toHaveLength(25);
    expect(suggestCommunes('san', 3)).toHaveLength(3);
  });
});
