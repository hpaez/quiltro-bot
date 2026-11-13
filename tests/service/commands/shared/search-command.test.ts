import { describe, expect, it, vi } from 'vitest';
import { defineSearchCommand } from '../../../../service/commands/shared/search-command';
import { fakeCommandInteraction } from '../../../support/discord';

describe('defineSearchCommand', () => {
  const build = (reply = vi.fn(() => Promise.resolve({ content: 'hi' }))) => ({
    reply,
    command: defineSearchCommand({
      name: 'lookup',
      description: 'Looks something up',
      hint: 'Anything (e.g. copec)',
      reply,
    }),
  });

  it('[ERROR] lets the error of the lookup reach the dispatcher', async () => {
    const { command } = build(vi.fn(() => Promise.reject(new Error('down'))));
    const { interaction, editReply } = fakeCommandInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] describes the slash command with one required search option', () => {
    const json = build().command.data.toJSON();

    expect(json.name).toBe('lookup');
    expect(json.description).toBe('Looks something up');
    expect(json.options).toEqual([
      expect.objectContaining({
        name: 'search',
        description: 'Anything (e.g. copec)',
        required: true,
      }),
    ]);
  });

  it('[SUCCESS] has no suggestions unless the command gives them', () => {
    const { command } = build();

    expect(command.data.toJSON().options?.[0]).not.toMatchObject({
      autocomplete: true,
    });
    expect(command.autocomplete).toBeUndefined();
  });

  it('[SUCCESS] suggests values with the function the command gives', () => {
    const autocomplete = vi.fn(() => Promise.resolve());
    const command = defineSearchCommand({
      name: 'lookup',
      description: 'Looks something up',
      hint: 'Anything (e.g. copec)',
      reply: vi.fn(() => Promise.resolve({ content: 'hi' })),
      autocomplete,
    });

    expect(command.data.toJSON().options?.[0]).toMatchObject({
      autocomplete: true,
    });
    expect(command.autocomplete).toBe(autocomplete);
  });

  it('[SUCCESS] looks up what the user typed and edits the deferred reply with the answer', async () => {
    const { command, reply } = build();
    const { interaction, editReply } = fakeCommandInteraction({
      search: 'copec',
    });

    await command.execute(interaction);

    expect(reply).toHaveBeenCalledWith('copec');
    expect(editReply).toHaveBeenCalledWith({ content: 'hi' });
  });
});
