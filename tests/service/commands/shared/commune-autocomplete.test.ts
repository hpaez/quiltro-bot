import type { AutocompleteInteraction } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  communeChoices,
  respondWithCommunes,
} from '../../../../service/commands/shared/commune-autocomplete';

describe('communeChoices', () => {
  it('[ERROR] offers nothing when no commune matches', () => {
    expect(communeChoices('xyz')).toEqual([]);
  });

  it('[SUCCESS] shows the region and sends the official name', () => {
    expect(communeChoices('vallenar')).toEqual([
      { name: 'Vallenar · Atacama', value: 'Vallenar' },
    ]);
  });
});

describe('respondWithCommunes', () => {
  it('[SUCCESS] answers with the communes that match what the user types', async () => {
    const respond = vi.fn(() => Promise.resolve());
    const interaction = {
      options: { getFocused: vi.fn(() => 'puerto m') },
      respond,
    } as unknown as AutocompleteInteraction;

    await respondWithCommunes(interaction);

    expect(respond).toHaveBeenCalledWith([
      { name: 'Puerto Montt · Los Lagos', value: 'Puerto Montt' },
    ]);
  });
});
