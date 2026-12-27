import { describe, expect, it } from 'vitest';
import { PermissionFlagsBits } from 'discord.js';
import * as poll from '../../../service/commands/poll';
import { fakeSlash } from '../../support/discord';
import { Language, useLanguage } from '../../support/i18n';

useLanguage(Language.Spanish);

describe('/poll', () => {
  it('[ERROR] refuses a member without the Send Polls permission', async () => {
    const { interaction, followUp } = fakeSlash({
      strings: { question: '¿Pizza?', option1: 'Sí', option2: 'No' },
    });

    await expect(poll.execute(interaction)).rejects.toThrow(/Enviar encuestas/);
    expect(followUp).not.toHaveBeenCalled();
  });

  it.each([
    ['only one answer', { option1: 'Sí' }],
    ['the same answer twice', { option1: 'Sí', option2: ' sí ' }],
    ['blank answers', { option1: 'Sí', option2: '   ' }],
  ])('[ERROR] refuses %s', async (_, answers) => {
    const { interaction, followUp } = fakeSlash({
      strings: { question: '¿Pizza?', ...answers },
      permissions: [PermissionFlagsBits.SendPolls],
    });

    await expect(poll.execute(interaction)).rejects.toThrow(
      /dos respuestas distintas/,
    );
    expect(followUp).not.toHaveBeenCalled();
  });

  it('[SUCCESS] asks for the question and two answers, and allows up to ten', () => {
    const options = poll.data.toJSON().options ?? [];
    const json = poll.data.toJSON();

    expect(options.filter(option => option.required).map(o => o.name)).toEqual([
      'question',
      'option1',
      'option2',
    ]);
    expect(
      options.filter(option => option.name.startsWith('option')),
    ).toHaveLength(10);
    expect(json.default_member_permissions).toBe(
      PermissionFlagsBits.SendPolls.toString(),
    );
  });

  it('[SUCCESS] creates a native poll that lasts a day by default', async () => {
    const { interaction, editReply, followUp } = fakeSlash({
      strings: {
        question: '¿Pizza?',
        option1: 'Sí',
        option2: 'No',
        option3: ' Tal vez ',
      },
      permissions: [PermissionFlagsBits.SendPolls],
    });

    await poll.execute(interaction);

    expect(editReply).toHaveBeenCalledWith(expect.stringContaining('Encuesta'));
    expect(followUp).toHaveBeenCalledWith({
      poll: {
        question: { text: '¿Pizza?' },
        answers: [{ text: 'Sí' }, { text: 'No' }, { text: 'Tal vez' }],
        duration: 24,
        allowMultiselect: false,
      },
    });
  });

  it('[SUCCESS] works in a private chat, which has no permissions', async () => {
    const { interaction, followUp } = fakeSlash({
      strings: { question: '¿Pizza?', option1: 'Sí', option2: 'No' },
      guildId: null,
    });

    await poll.execute(interaction);

    expect(followUp).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] uses the duration and the multiple choice that the user asked for', async () => {
    const { interaction, followUp } = fakeSlash({
      strings: { question: '¿Qué jugamos?', option1: 'A', option2: 'B' },
      integers: { hours: 168 },
      booleans: { multiple: true },
      permissions: [PermissionFlagsBits.SendPolls],
    });

    await poll.execute(interaction);

    const expected: unknown = expect.objectContaining({
      duration: 168,
      allowMultiselect: true,
    });
    expect(followUp).toHaveBeenCalledWith({ poll: expected });
  });
});
