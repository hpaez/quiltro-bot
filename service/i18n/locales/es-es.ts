import type { PartialCatalog } from '../types/i18n.types';

export const esES: PartialCatalog = {
  common: {
    genericError:
      '💥 Vaya, algo se ha roto por mi lado. Ya está anotado, inténtalo de nuevo en un rato.',
    buttonError:
      '💥 Algo se ha roto con ese botón. Ya está anotado, inténtalo otra vez.',
    unknownCommand:
      '🤔 No conozco ese comando. Si me están actualizando, prueba otra vez en un minuto.',
  },
  config: {
    languageChanged:
      '{emoji} Hecho, a partir de ahora respondo en **{label}** en este servidor.',
  },
  ping: {
    replies: [
      {
        text: 'Pong! Aquí estoy, más puntual que el Cercanías.',
        gifTag: 'train late',
      },
      {
        text: 'Pong! Vivo y coleando, no como tu cuenta del banco a fin de mes.',
        gifTag: 'empty wallet moths',
      },
      {
        text: 'Pong! Respondo más rápido que tu cuñado opinando de fútbol.',
        gifTag: 'talking nonstop',
      },
      {
        text: 'Pong! Funciono mejor que tu propósito de ir al gimnasio en enero.',
        gifTag: 'gym fail',
      },
      {
        text: 'Pong! Más despierto que el vecino que taladra un domingo a las 9.',
        gifTag: 'drilling neighbor',
      },
      {
        text: 'Pong! Más rápido que tú desapareciendo cuando llega la cuenta.',
        gifTag: 'running away',
      },
      {
        text: 'Pong! Soy más fiable que tu ex, aunque eso tampoco es mucho, tío.',
        gifTag: 'toxic ex',
      },
      {
        text: 'Pong! Más apretado que el metro en hora punta.',
        gifTag: 'crowded subway',
      },
      {
        text: 'Pong! Ni Hacienda te persigue con tantas ganas como yo te respondo.',
        gifTag: 'taxes',
      },
      {
        text: 'Pong! Más muerto por dentro que un lunes a las 8, pero aquí sigo.',
        gifTag: 'zombie monday morning',
      },
    ],
  },
  fuel: {
    title: 'Gasolina más barata en {commune}',
    noPrices:
      '⛽ Ninguna gasolinera de **{commune}** informa precios en Bencina en Línea.',
    names: {
      gasoline93: '⛽ Gasolina 93',
      gasoline95: '⛽ Gasolina 95',
      gasoline97: '⛽ Gasolina 97',
      diesel: '🚛 Diésel',
      kerosene: '🔥 Queroseno',
    },
  },
  justWatch: {
    offers: {
      rent: '🎟️ Alquiler',
    },
  },
  music: {
    panel: {
      stuck: '⚠️ **{title}** se ha atascado. Paso a la siguiente.',
    },
  },
  wow: {
    armoryLocale: 'es-es',
  },
};
