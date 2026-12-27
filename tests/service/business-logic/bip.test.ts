import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getBipCard } from '../../../service/business-logic/bip';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import { getBipBalance } from '../../../service/integrations/bip';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/bip');

beforeEach(() => {
  vi.resetAllMocks();
});

useLanguage(Language.Spanish);

describe('getBipCard', () => {
  it.each([
    ['letters', 'abcdefgh'],
    ['too few digits', '1234567'],
    ['too many digits', '12345678901'],
  ])('[ERROR] asks for the card number when it has %s', async (_name, text) => {
    await expect(getBipCard(text)).rejects.toBeInstanceOf(UserError);
    expect(getBipBalance).not.toHaveBeenCalled();
  });

  it('[ERROR] says the card does not exist', async () => {
    vi.mocked(getBipBalance).mockResolvedValue({ valid: false });

    const error = getBipCard('12345678');

    await expect(error).rejects.toBeInstanceOf(NotFoundError);
    await expect(getBipCard('12345678')).rejects.toThrow('**12345678**.');
  });

  it('[ERROR] says why a card without balance cannot be shown', async () => {
    vi.mocked(getBipBalance).mockResolvedValue({
      status: 'Contrato Bloqueado',
      valid: false,
    });

    await expect(getBipCard('12345678')).rejects.toThrow(
      '(Contrato Bloqueado)',
    );
  });

  it('[ERROR] lets a failure of the portal go through', async () => {
    vi.mocked(getBipBalance).mockRejectedValue(new UpstreamError('caído'));

    await expect(getBipCard('12345678')).rejects.toThrow('caído');
  });

  it('[SUCCESS] shows the balance, its date and the state of the card', async () => {
    vi.mocked(getBipBalance).mockResolvedValue({
      number: '12345678',
      status: 'Contrato Activo',
      balance: 1360,
      date: '2026-11-12T21:40:00.000Z',
      valid: true,
    });

    expect(await getBipCard('1234 5678')).toEqual({
      title: '🚌 Tarjeta bip! 12345678',
      description: '### 💰 $1.360',
      fields: [
        {
          name: '📅 Saldo al',
          value: '<t:1794519600:f> (<t:1794519600:R>)',
          inline: true,
        },
        { name: '✅ Estado', value: 'Contrato Activo', inline: true },
      ],
      source:
        'Datos de bip!\nEl portal bip! no usa conexión cifrada: el número de la tarjeta viaja sin cifrar.',
    });
    expect(getBipBalance).toHaveBeenCalledWith('12345678');
  });

  it('[SUCCESS] warns about the state and goes without date when the portal has none', async () => {
    vi.mocked(getBipBalance).mockResolvedValue({ balance: 0, valid: false });

    const card = await getBipCard('12345678');

    expect(card.title).toBe('🚌 Tarjeta bip! 12345678');
    expect(card.fields).toEqual([
      { name: '📅 Saldo al', value: 'N/D', inline: true },
      { name: '⚠️ Estado', value: 'N/D', inline: true },
    ]);
  });
});
