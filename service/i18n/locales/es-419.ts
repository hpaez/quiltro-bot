import type { Catalog } from '../types/i18n.types';

export const es419: Catalog = {
  common: {
    previous: '◀ Anterior',
    next: 'Siguiente ▶',
    viewOn: 'Ver en {site}',
    yes: 'Sí',
    no: 'No',
    dataFrom: 'Datos de {source}',
    notAvailable: 'N/D',
    free: 'Gratis',
    discount: '({percent}% Off)',
    buttonError:
      '💥 Algo se rompió con ese botón. Ya quedó anotado, prueba otra vez.',
    genericError:
      '💥 Uy, algo se rompió por mi lado. Ya quedó anotado, intenta de nuevo en un ratito.',
    unknownCommand:
      '🤔 No conozco ese comando. Si me están actualizando, prueba otra vez en un minuto.',
    slowDown:
      '⏳ Vas muy rápido. Puedes usar `/{command}` de nuevo en {seconds} s.',
    tooManyCommands:
      '⏳ Estás usando muchos comandos seguidos. Espera {wait} y vuelve a intentarlo.',
    waitSeconds: '{seconds} s',
    waitMinutes: '{minutes} min',
    buttonsSlowDown:
      '⏳ Vas muy rápido con los botones. Prueba de nuevo en {seconds} s.',
    guildOnly: '🏠 Este comando solo funciona dentro de un servidor.',
    missingPermission:
      '🔒 Necesitas el permiso «{permission}» para hacer esto.',
    permissions: {
      manageGuild: 'Administrar servidor',
      manageRoles: 'Administrar roles',
      manageMessages: 'Administrar mensajes',
      kickMembers: 'Expulsar miembros',
      banMembers: 'Banear miembros',
      moderateMembers: 'Aislar temporalmente a miembros',
      manageChannels: 'Administrar canales',
      sendPolls: 'Enviar encuestas',
      unknown: 'necesario',
    },
  },
  config: {
    languageChanged:
      '{emoji} Listo, desde ahora respondo en **{label}** en este servidor.',
    languageCurrent: '{emoji} En este servidor respondo en **{label}**.',
  },
  ping: {
    latency: '{text} ({latency} ms)',
    fallback: { text: 'Pong!', gifTag: 'ping pong' },
    replies: [
      { text: 'Pong! chupenla hijos del pico mio', gifTag: 'middle finger' },
      {
        text: 'Pong! Aquí, vivo, a diferencia de tus ahorros en la AFP.',
        gifTag: 'empty wallet moths',
      },
      {
        text: 'Pong! Tengo más disponibilidad que tu papá, y eso que dijo que iba a comprar cigarros.',
        gifTag: 'waiting for dad',
      },
      {
        text: 'Pong! Más estable que Chile en un terremoto: todos corriendo y nadie sabe qué hacer.',
        gifTag: 'earthquake panic',
      },
      {
        text: 'Pong! Respondí antes de que se te acabara el sueldo mínimo. O sea, el día 3.',
        gifTag: 'broke no money',
      },
      {
        text: 'Pong! Más rápido que la urgencia de un hospital público: ahí te mueres esperando.',
        gifTag: 'skeleton waiting room',
      },
      {
        text: 'Pong! Funciono mejor que tu plan de ir al gimnasio en marzo.',
        gifTag: 'gym fail',
      },
      {
        text: 'Pong! Aquí estoy, como las deudas del CAE: siempre presente y nunca te sueltan.',
        gifTag: 'debt collector',
      },
      {
        text: 'Pong! Más apretado que el metro en hora punta: sin aire y con ganas de morir.',
        gifTag: 'crowded subway',
      },
      {
        text: 'Pong! Más rápido que tú arrancando del carrete cuando llega la cuenta.',
        gifTag: 'running away',
      },
      {
        text: 'Pong! Soy más confiable que tu ex, pero bajo eso es el mínimo, weón.',
        gifTag: 'toxic ex',
      },
      {
        text: 'Pong! Tu aguinaldo de Fiestas Patrias duró menos que mi ping.',
        gifTag: 'money gone',
      },
      {
        text: 'Pong! Ya po, qué querís ahora, si tu mamá me dijo que andabas ocupado.',
        gifTag: 'your mom',
      },
      {
        text: 'Pong! Más muerto por dentro que un lunes a las 8 de la mañana, pero igual respondo.',
        gifTag: 'zombie monday morning',
      },
      {
        text: 'Pong! Aquí sigo, como los hoyos de Santiago: nadie me arregla y todos me esquivan.',
        gifTag: 'pothole',
      },
      {
        text: 'Pong! Ni el SII te cobra con tanta ganas como yo te respondo.',
        gifTag: 'taxes',
      },
      {
        text: 'Pong! ¿Te sientes solo? Normal, ni tu familia te llama. Yo al menos te respondo.',
        gifTag: 'lonely',
      },
      {
        text: 'Pong! Más despierto que el vecino que a las 3 de la mañana decide taladrar.',
        gifTag: 'drilling neighbor',
      },
      {
        text: 'Pong! Más rápido que el pololo de tu polola saliendo por la ventana.',
        gifTag: 'jumping out window',
      },
      {
        text: 'Pong! Estoy vivo, tranquilo, no como el abuelo cuando le dijeron que no tenía pensión.',
        gifTag: 'grandpa dead',
      },
    ],
  },
  airQuality: {
    title: '🌬️ Calidad del aire · {place}',
    estimatedAt: '🕒 Estimación de {time}',
    summary: '{icon} Calidad del aire **{level}** (índice US AQI {index}).',
    noIndex: '{icon} El modelo no entrega un índice general para este lugar.',
    noData: '🌬️ Open-Meteo no tiene datos de calidad del aire para ese lugar.',
    source: 'Datos de Open-Meteo',
    levels: {
      good: 'Buena',
      moderate: 'Moderada',
      sensitive: 'Dañina para grupos sensibles',
      unhealthy: 'Dañina',
      veryUnhealthy: 'Muy dañina',
      unknown: 'Sin dato',
    },
    pollutants: {
      pm25: 'MP 2,5',
      pm10: 'MP 10',
      ozone: 'Ozono (O₃)',
      nitrogenDioxide: 'Dióxido de nitrógeno (NO₂)',
      sulphurDioxide: 'Dióxido de azufre (SO₂)',
      carbonMonoxide: 'Monóxido de carbono (CO)',
    },
  },
  battlefield: {
    missingSearch:
      '✍️ Escribe en `search` el nombre que quieres buscar (un jugador, un servidor o un pelotón).',
    footer: 'Datos de gametools.network',
    platoon: '🛡️ Pelotón: **{platoon}**',
    progressTitle: '📋 Progreso',
    views: {
      summary: '📊 Resumen',
      weapons: '🔫 Armas',
      vehicles: '🚜 Vehículos',
      classes: '🪖 Clases',
      topWeapons: '🔫 Mejores armas',
      topVehicles: '🚜 Mejores vehículos',
    },
    invalidName: '✍️ Escribe un nombre válido, tal como sale en el juego.',
    none: '_Sin datos todavía._',
    rank: 'Rango {rank}',
    kills: '{kills} kills',
    gearAccuracy: '{percent} precisión',
    destroyed: '{count} destruidos',
    serverQueue: ' (+{queue} en cola)',
    serversTitle: '🖥️ Servidores con la palabra «{name}»',
    noServers: '_No encontré servidores de PC con ese nombre._',
    totalPlayers: '👥 **{players}** jugadores',
    totalServers: '🖥️ **{servers}** servidores',
    totalQueue: '⏳ {queue} en cola',
    byRegion: '📍 Por región',
    regionLine: '{region}: {players} jugadores · {servers} servidores',
    topMaps: '🗺️ Mapas más jugados',
    statusTitle: '📡 Estado de {game}',
    overviewTitle: '📡 Jugadores online ahora',
    overviewLine: '**{game}** — {players} jugadores · {servers} servidores',
    overviewNoData: '**{game}** — _sin datos_',
    moreMembers: '_…y {count} más_',
    similarPlatoons: '🔎 Otros pelotones parecidos',
    members: '👥 **Miembros:** {count}',
    description: '📝 **Descripción:** {text}',
    platoonGame: 'Battlefield · Pelotón',
    banned: '🚫 **Tramposo confirmado en BFBan.**',
    notBanned: '✅ BFBan no lo tiene marcado como tramposo.',
    stats: {
      killDeath: '🎯 K/D',
      killsPerMinute: '⚡ Kills/min',
      scorePerMinute: '📈 Puntaje/min',
      damagePerMinute: '💥 Daño/min',
      killsDeaths: '💀 Kills / Muertes',
      wins: '🏆 Victorias',
      winsValue: '{percent} ({wins} V · {losses} D)',
      timePlayed: '⏱️ Tiempo jugado',
      accuracy: '🔫 Precisión',
      headshots: '🧠 Headshots',
      matches: '🎮 Partidas',
      bestClass: '🪖 Mejor clase',
      revives: '💉 Reanimaciones',
      longestHeadshot: '🔭 Headshot más largo',
      bestStreak: '🔥 Mejor racha',
    },
    classes: {
      assault: 'Asalto',
      medic: 'Médico',
      support: 'Apoyo',
      scout: 'Explorador',
      recon: 'Reconocimiento',
      engineer: 'Ingeniero',
      tanker: 'Tanquista',
      cavalry: 'Caballería',
      pilot: 'Piloto',
      elite: 'Élite',
      commander: 'Comandante',
      operator: 'Operador',
      mechanic: 'Mecánico',
      enforcer: 'Ejecutor',
      professional: 'Profesional',
      hacker: 'Hacker',
    },
    progress: {
      'weapons': 'Armas',
      'vehicles': 'Vehículos',
      'codex': 'Códice',
      'dog tags': 'Placas',
      'medals': 'Medallas',
      'ribbons': 'Cintas',
      'assignments': 'Misiones',
    },
    regions: {
      eu: '🇪🇺 Europa',
      asia: '🌏 Asia',
      nam: '🇺🇸 Norteamérica',
      sam: '🌎 Sudamérica',
      au: '🇦🇺 Australia',
      oc: '🌏 Oceanía',
      afr: '🌍 África',
      ac: '🧊 Antártica',
      europe: '🇪🇺 Europa',
      northamerica: '🇺🇸 Norteamérica',
      southamerica: '🌎 Sudamérica',
      australia: '🇦🇺 Australia',
      oceania: '🌏 Oceanía',
      africa: '🌍 África',
      antartica: '🧊 Antártica',
      middleeast: '🌍 Medio Oriente',
    },
    modes: {
      conquest: 'Conquista',
      conquestlarge: 'Conquista grande',
      conquestsmall: 'Conquista',
      conquestassault: 'Conquista de asalto',
      conquestassaultlarge: 'Conquista de asalto grande',
      conquestassaultsmall: 'Conquista de asalto',
      squadconquest: 'Conquista por escuadras',
      rush: 'Asalto',
      rushlarge: 'Asalto',
      squadrush: 'Asalto por escuadras',
      breakthrough: 'Avance',
      breakthroughlarge: 'Avance grande',
      frontlines: 'Líneas del frente',
      operations: 'Operaciones',
      shockoperations: 'Operaciones relámpago',
      grandoperations: 'Grandes operaciones',
      domination: 'Dominación',
      teamdeathmatch: 'Duelo por equipos',
      teamdeathmatchclosequarters: 'Duelo por equipos',
      squaddeathmatch: 'Duelo por escuadras',
      warpigeons: 'Palomas de guerra',
      supplydrop: 'Suministros aéreos',
      airassault: 'Asalto aéreo',
      airsuperiority: 'Superioridad aérea',
      tanksuperiority: 'Superioridad de tanques',
      obliteration: 'Aniquilación',
      defuse: 'Desactivación',
      capturetheflag: 'Capturar la bandera',
      gunmaster: 'Maestro de armas',
      kingofthehill: 'Rey de la colina',
      escalation: 'Escalada',
      outpost: 'Puesto de avanzada',
      custom: 'Personalizado',
    },
    platoonRoles: {
      general: 'General',
      colonel: 'Coronel',
      lieutenant: 'Teniente',
      private: 'Soldado',
    },
  },
  errors: {
    battlenet: {
      notConfigured: '⚙️ El comando de World of Warcraft no está configurado.',
      unavailable:
        '🛠️ La API de Blizzard no está respondiendo. Prueba de nuevo en unos minutos.',
    },
    bencinaEnLinea: {
      unavailable:
        '⛽ No pude traer los precios: Bencina en Línea (CNE) no responde. Prueba de nuevo en unos minutos.',
    },
    binlist: {
      limit:
        '⏳ Llegué al límite de consultas gratis de binlist.net. Prueba de nuevo en un rato.',
      unavailable:
        '🛠️ binlist.net no está respondiendo. Prueba de nuevo en unos minutos.',
    },
    bip: {
      unavailable:
        '🛠️ El portal bip! en línea no me respondió. Prueba de nuevo en unos minutos.',
    },
    blackDesert: {
      unavailable:
        '🛠️ Black Desert Online no me está respondiendo. Prueba de nuevo en unos minutos.',
      playerNotFound:
        '🔍 No encontré a **{name}** en Black Desert Online SA. Revisa el nombre y que el tipo de búsqueda (familia o personaje) sea el correcto.',
      guildNotFound:
        '🔍 No encontré el gremio **{name}** en Black Desert SA. Escribe el nombre **exacto**, con mayúsculas y símbolos tal como aparece en el juego.',
    },
    cheapShark: {
      unavailable:
        '🛠️ No pude consultar las ofertas de Steam. Prueba de nuevo en unos minutos.',
    },
    coinMarketCap: {
      unavailable:
        '🛠️ No pude consultar CoinMarketCap: no responde o está limitando el acceso sin clave. Prueba en un minuto, o usa `/stock` con el nombre de la moneda (por ejemplo `bitcoin`).',
      notFound:
        '🔍 No encontré ninguna criptomoneda llamada **{name}**. Prueba con el símbolo (`BTC`) o el nombre (`bitcoin`).',
    },
    csn: {
      unavailable:
        '🛠️ No pude traer los sismos del Centro Sismológico: su página no responde o cambió. Prueba con `source: USGS`.',
      reportUnavailable:
        '🛠️ No pude leer el informe del sismo en el Centro Sismológico.',
    },
    epicGames: {
      unavailable:
        '🛠️ Epic Games no me respondió. Prueba de nuevo en unos minutos.',
    },
    faceit: {
      notConfigured:
        '⚙️ La parte de FACEIT de `/cs2` no está configurada. Prueba con Premier.',
      unavailable:
        '🛠️ FACEIT no está respondiendo. Prueba de nuevo en unos minutos.',
    },
    freeBinChecker: {
      unavailable:
        '🛠️ No pude leer la lista de BINs (freebinchecker.com no responde o cambió). Prueba de nuevo más tarde.',
    },
    gametools: {
      unavailable:
        '🛠️ gametools.network no me está respondiendo. Prueba de nuevo en unos minutos.',
      playerNotFound:
        '🔍 No encontré a **{name}** en ese juego (PC). Revisa que sea el nombre de la cuenta EA, tal como sale en el juego.',
      noMatches:
        '🎮 **{name}** tiene ese juego, pero no registra partidas en PC.',
      platoonNotFound: '🔍 No encontré ningún pelotón que se llame **{name}**.',
    },
    giphy: {
      unavailable: '🛠️ Giphy no me respondió.',
    },
    helldivers: {
      unavailable:
        '🛠️ La guerra galáctica no responde: la API de la comunidad está caída. Prueba de nuevo en unos minutos.',
    },
    henrikDev: {
      unavailable:
        '🛠️ Valorant (HenrikDev) no me está respondiendo. Prueba de nuevo en unos minutos.',
      notConfigured: '⚙️ El comando de Valorant no está configurado.',
      noRecentMatches:
        '🕵️ La cuenta **{name}#{tag}** existe, pero HenrikDev no tiene partidas recientes suyas para sacar nivel y rank. Juega una partida (un deathmatch sirve) y prueba de nuevo en unos minutos.',
      notFound:
        '🔍 No encontré a **{name}#{tag}**. Revisa que el nombre y el tag estén exactos, tal como salen en el juego.',
    },
    justWatch: {
      unavailable:
        '🛠️ JustWatch no me está respondiendo. Prueba de nuevo en unos minutos.',
    },
    lavalink: {
      notConfigured: '🎵 La música no está configurada en este Quiltro.',
      unavailable:
        '🎵 El servidor de música no responde ahora mismo. Prueba de nuevo en un momento.',
    },
    leetify: {
      unavailable:
        '🛠️ Leetify no está respondiendo. Prueba de nuevo en unos minutos.',
    },
    lrclib: {
      unavailable: '🛠️ El servicio de letras no me respondió.',
    },
    mindicador: {
      unavailable:
        '🛠️ No pude traer los indicadores: mindicador.cl no responde. Prueba de nuevo en unos minutos.',
    },
    openMeteo: {
      unavailable:
        '🌦️ El servicio de clima (Open-Meteo) no me está respondiendo. Prueba de nuevo en unos minutos.',
      cityNotFound:
        '🔍 No encontré ninguna ciudad llamada **{name}**. Prueba sin tildes o agregando el país.',
      forecastUnavailable:
        '🌦️ Encontré tu ciudad, pero el pronóstico no me llegó. Prueba de nuevo en unos minutos.',
      noForecast:
        '🌦️ El servicio de clima respondió, pero sin pronóstico para esa ciudad. Prueba de nuevo en unos minutos.',
      airUnavailable:
        '🌬️ No pude consultar la calidad del aire: Open-Meteo no responde. Prueba de nuevo en unos minutos.',
    },
    raiderIo: {
      unavailable:
        '🛠️ Raider.IO no está respondiendo. Prueba de nuevo en unos minutos.',
    },
    soloTodo: {
      unavailable:
        '🛠️ No pude consultar SoloTodo. Prueba de nuevo en unos minutos.',
      storesUnavailable: '🛠️ No pude consultar las tiendas de SoloTodo.',
    },
    spotify: {
      unavailable:
        '🛠️ No pude leer esa lista de Spotify. Revisa que sea pública o prueba de nuevo en unos minutos.',
    },
    steam: {
      searchUnavailable:
        '🛠️ Steam no me respondió al buscar **{name}**. Prueba de nuevo en unos minutos.',
      notFound:
        '🔍 No encontré **{name}** en Steam. Prueba con el nombre completo del juego.',
      detailsUnavailable:
        '🛠️ Encontré el juego, pero Steam no me pasó sus detalles. Prueba de nuevo en unos minutos.',
      noDetails:
        '🔍 Steam no tiene detalles públicos de ese juego (puede estar oculto o no disponible en tu región).',
    },
    steamCommunity: {
      unavailable:
        '🛠️ Steam no me respondió al buscar el perfil. Prueba de nuevo en unos minutos.',
    },
    teleton: {
      unavailable:
        '🛠️ No pude consultar el cómputo de la Teletón. Prueba de nuevo en unos minutos.',
      goalUnavailable: '🛠️ No pude consultar la meta de la Teletón.',
    },
    blueExpress: {
      unavailable:
        '🛠️ No pude consultar Blue Express: su página de seguimiento no responde bien. Prueba de nuevo en unos minutos.',
      notFound:
        '📦 Blue Express no conoce el código **{code}**. Revisa que esté bien escrito (es el número de seguimiento, OS). Si es de otro courier, por ahora no lo puedo seguir.',
    },
    usgs: {
      unavailable:
        '🛠️ No pude traer los sismos: el USGS no responde. Prueba de nuevo en unos minutos.',
    },
    valorantApi: {
      unavailable:
        '🛠️ valorant-api.com no me está respondiendo. Prueba de nuevo en unos minutos.',
    },
    yahoo: {
      unavailable:
        '🛠️ No pude consultar Yahoo Finance. Prueba de nuevo en unos minutos.',
      notFound:
        '🔍 No encontré ninguna acción, fondo o índice llamado **{name}**. Prueba con el ticker (por ejemplo `COPEC`, `SQM-B` o `AAPL`).',
      quoteUnavailable:
        '🛠️ Encontré el instrumento, pero Yahoo Finance no me dio su precio. Prueba de nuevo en unos minutos.',
    },
    youtube: {
      playlistUnavailable:
        '🛠️ No pude leer esa playlist de YouTube. Revisa que no sea privada o prueba de nuevo en unos minutos.',
      videoUnavailable:
        '🛠️ No pude cargar ese video de YouTube. Revisa que sea público o prueba con su nombre.',
    },
  },
  bip: {
    invalidNumber:
      '🚌 Escribe el número de la tarjeta bip! (8 a 10 dígitos, está al reverso).',
    notFound:
      '🔍 No encontré la tarjeta bip! **{number}**{status}. Revisa el número que está al reverso.',
    balanceAt: '📅 Saldo al',
    statusValid: '✅ Estado',
    statusInvalid: '⚠️ Estado',
    title: '🚌 Tarjeta bip! {number}',
    source: 'Datos de bip!',
  },
  blackDesert: {
    private: '🔒 Privado',
    noData: 'Sin datos',
    gearScore: '{score} ({total} ATQ+DEF)',
    noGuild: 'Sin guild',
    noTerritory: 'Sin territorio',
    mainCharacter: 'Personaje principal',
    characterFound: 'Personaje encontrado',
    class: '⚔️ Clase',
    level: '📊 Nivel',
    guild: '🏰 Gremio',
    registeredSince: '📅 Registrada desde',
    family: '🏠 Familia',
    privatePlayer: '🔒 Este jugador mantiene parte de su perfil privada',
    viewProfile: 'Ver perfil',
    guildWithTerritory: 'Gremio con territorio',
    guildFound: 'Gremio encontrado',
    leader: '👑 Líder',
    members: '👥 Miembros',
    createdAt: '📅 Creado el',
    territory: '🏴 Territorio',
    privateGuild: '🔒 Este gremio mantiene parte de su información privada',
    viewGuild: 'Ver gremio',
  },
  card: {
    invalidBin:
      '💳 Escribe los primeros 6 a 8 dígitos de la tarjeta (el BIN), solo números.',
    binNotFound:
      '🔍 binlist.net no conoce el BIN **{bin}**. Prueba con 6 dígitos.',
    network: '💳 Red',
    type: '🏷️ Tipo',
    product: '✨ Producto',
    bank: '🏦 Banco',
    country: '🌎 País',
    prepaid: '💰 Prepago',
    fullNumberWarning:
      '⚠️ Solo usé los primeros 8 dígitos. Nunca pegues el número completo de una tarjeta en un chat.',
    bankNotFound: '🔍 No encontré BINs de **{bank}**.',
    moreBins: '…y {count} más en la página.',
    bankTitle: '🏦 BINs de {bank} ({count})',
    types: {
      credit: 'Crédito',
      debit: 'Débito',
      prepaid: 'Prepago',
    },
    test: {
      title: '🧪 Tarjetas de prueba · {provider} ({environment})',
      onlySandbox:
        'Solo funcionan en el {environment} de {provider}; en un pago real se rechazan.',
      expiry: '📅 Vencimiento: {expiry}',
      transbankEnvironment: 'ambiente de integración',
      stripeEnvironment: 'modo test',
      anyDate: 'Cualquier fecha',
      anyFutureDate: 'Cualquier fecha futura',
      transbankNotes:
        'Si aparece la autenticación del banco, usa el RUT **11.111.111-1** y la clave **123**.',
      approved: '✅ Aprobada',
      declined: '❌ Rechazada',
      prepaidVisa: 'Prepago VISA',
      visaDebit: 'Visa (débito)',
      anyDigits: '{count} dígitos cualquiera',
    },
  },
  crypto: {
    change24h: '{icon} {change} en 24 horas',
    updated: '🕒 Actualizado {time}',
    change1h: 'Cambio 1 h',
    change7d: 'Cambio 7 días',
    change30d: 'Cambio 30 días',
    marketCap: 'Capitalización',
    volume24h: 'Volumen 24 h',
    rank: 'Criptomoneda · puesto #{rank} por capitalización',
  },
  stock: {
    dayRange: 'Rango del día',
    weekRange52: 'Rango 52 semanas',
    previousClose: 'Cierre anterior',
    volume: 'Volumen',
    change: '{icon} {change} ({percent}) respecto al cierre anterior',
    lastPrice: '🕒 Último precio {time}',
    kinds: {
      EQUITY: 'Acción',
      ETF: 'ETF',
      INDEX: 'Índice',
      MUTUALFUND: 'Fondo mutuo',
      CRYPTOCURRENCY: 'Criptomoneda',
    },
  },
  cs2: {
    needSteamProfile:
      '🎮 Necesito un perfil de Steam: el link (`steamcommunity.com/id/...` o `/profiles/...`), tu nombre personalizado o tu SteamID64.',
    steamNotFound:
      '🔍 No encontré el perfil de Steam **{name}**. Revisa el link o el nombre personalizado.',
    matches: '🎮 Partidas',
    winRate: '🏆 Winrate',
    headAccuracy: '🎯 Precisión a la cabeza',
    leetifyRatings: '📊 Ratings de Leetify',
    leetifyRatingsValue:
      'Aim **{aim}** · Posicionamiento **{positioning}** · Utilidad **{utility}**',
    faceitLevel: 'FACEIT nivel **{level}**',
    wingmanRank: 'Wingman rango **{rank}**',
    otherRanks: '🏅 Otros rangos',
    recentMatches: '🕒 Últimas partidas',
    noLeetify:
      '🔍 **{name}** no tiene perfil en Leetify. Su API solo muestra a quienes entraron alguna vez a leetify.com con Steam; prueba con `source: FACEIT`.',
    bannedIn: '⚠️ Baneado en: {bans}',
    noPremierRating: 'Sin CS Rating de Premier esta temporada.',
    noFaceitForSteam:
      '🔍 **{name}** no tiene una cuenta de FACEIT con CS2 vinculada a ese Steam.',
    faceitNotFound:
      '🔍 No encontré a **{name}** en FACEIT. El nickname distingue mayúsculas; también puedes usar el link de Steam.',
    noFaceitMatches: 'No ha jugado CS2 en FACEIT.',
    eloMissing: 'Faltan {elo} Elo para el nivel {level}',
    level: 'Nivel {level}',
    bestStreak: '🔥 Mejor racha',
    recentResults: '🕒 Últimos resultados',
    topMaps: '🗺️ Mapas más jugados',
    mapLine: '**{map}**: {matches} partidas · {winRate} · K/D {kd}',
  },
  feeds: {
    tooMany:
      '📭 Este servidor ya sigue {max} cosas. Quita alguna antes de agregar otra.',
    alreadyFollowing: '📌 Este servidor ya sigue **{label}**.',
    epicLabel: 'Juegos gratis de Epic',
    notFollowing: '🔍 Este servidor no sigue nada con el número {id}.',
    notFollowingFreeGames: '🔍 Este servidor no sigue los juegos gratis.',
    channelNeedsSubscribe:
      '📢 El canal solo sirve para anunciar: elige esa opción en `action`.',
    freeGamesTitle: '🎁 Juegos gratis en Epic Games',
    noFreeGames: 'Ahora no hay juegos gratis.',
    gameLine: '• **{title}** — gratis hasta {until}',
    status: 'Estado',
    freeNowStatus: '🟢 **Gratis ahora**\nHasta {until}',
    comingSoonStatus: '🕒 **Próximamente**\nDesde {from}\nHasta {until}',
    developer: 'Desarrollador',
    publisher: 'Distribuidor',
    normalPrice: 'Precio normal',
    normalPriceLine: 'Precio normal: ~~{price}~~',
    gameFooter: 'Juego {position} de {total} · Datos de Epic Games',
    announceTitle: '🎁 Gratis en Epic: {title}',
    freeUntil: 'Gratis hasta {until}',
    reviewsShare: '{percent}% de {count} reseñas',
    dealsAuthor: 'Ofertas de Steam hasta {price}',
    dealsTitle: '🏷️ Ofertas de Steam',
    noDeals: 'No encontré ofertas con ese precio.',
    discount: 'Descuento',
    genres: 'Géneros',
    steamReviews: 'Reseñas de Steam',
    dealFooter: 'Oferta {position} de {total} · Datos de Steam y CheapShark',
    subscribedTitle: '🔔 Aviso activado',
    subscribedDescription:
      'Anunciaré en {channel} cada juego gratis nuevo de Epic.',
    feedFooter: 'Aviso #{id}',
    freeNow: 'Gratis ahora',
    unsubscribedTitle: '🔕 Aviso desactivado',
    unsubscribedDescription: 'Ya no anuncio los juegos gratis de Epic.',
    reviews: {
      overwhelminglyPositive: 'Extremadamente positivas',
      veryPositive: 'Muy positivas',
      positive: 'Positivas',
      mostlyPositive: 'Mayormente positivas',
      mixed: 'Variadas',
      mostlyNegative: 'Mayormente negativas',
      negative: 'Negativas',
      veryNegative: 'Muy negativas',
      overwhelminglyNegative: 'Extremadamente negativas',
    },
  },
  deals: {
    invalidPrice: '💲 Elige un precio máximo entre 1 y {max} dólares.',
  },
  steam: {
    noDescription: 'Sin descripción',
    price: 'Precio',
  },
  domain: {
    invalid:
      '🌐 Eso no parece un dominio. Escríbelo así: `ejemplo.com` (puedes pegar el link completo).',
    expiredAgo: {
      one: '{date} (venció hace {days} día)',
      other: '{date} (venció hace {days} días)',
    },
    expiresToday: '{date} (vence hoy)',
    expiresIn: {
      one: '{date} (en {days} día)',
      other: '{date} (en {days} días)',
    },
    moreRecords: '-# …y {count} {label} más',
    registration: '📋 Registro',
    registrationUnavailable:
      'No pude consultar el registro (algunas extensiones no tienen RDAP). Mira el botón para verlo en otra fuente.',
    notRegisteredSubdomain:
      'El registro no tiene este nombre. Si es un subdominio, prueba con el dominio principal (`ejemplo.com`).',
    notRegistered: 'El registro no tiene este nombre.',
    registrar: '**Registrador** {registrar}',
    created: '**Creado** {date}',
    expires: '**Vence** {date}',
    updated: '**Actualizado** {date}',
    noMoreRegistration: 'El registro no entrega más datos.',
    txtRecords: '**TXT** {count} registros',
    noRecords: 'Sin registros.',
    certificate: '🔒 Certificado TLS',
    certificateValid: '**Estado** ✅ Válido',
    certificateUntrusted: '**Estado** ❌ No es de confianza ({problem})',
    issuer: '**Emisor** {issuer}',
    notFound:
      '🔎 No encontré `{domain}`: puede no estar registrado o estar mal escrito.',
    certificateIssues: {
      noAddress: 'El dominio no apunta a ninguna IP, así que no hay sitio web.',
      privateAddress:
        'Apunta a una dirección privada o reservada: no me conecto a esas.',
      noAnswer: 'Nada respondió con un certificado en el puerto 443.',
    },
  },
  earthquake: {
    reference: '{distance} km al {direction} de {place}',
    openSea: 'Mar abierto (sin región cercana)',
    depth: '⬇️ Profundidad: {depth}',
    viewDetail: '[Ver detalle]({url})',
    none: '🌎 No hay sismos de magnitud {magnitude} o más en los datos recientes de {source}.',
    title: {
      one: 'Último sismo de M {magnitude} o más · {scope}',
      other: 'Últimos {count} sismos de M {magnitude} o más · {scope}',
    },
    sources: {
      usgs: 'Servicio Geológico de EE. UU.',
      csn: 'Centro Sismológico Nacional Chile',
    },
    scopes: {
      usgs: 'todo el mundo',
      csn: 'Chile y alrededores',
    },
    directions: {
      N: 'norte',
      NNE: 'nor-noreste',
      NE: 'noreste',
      ENE: 'este-noreste',
      E: 'este',
      ESE: 'este-sureste',
      SE: 'sureste',
      SSE: 'sur-sureste',
      S: 'sur',
      SSW: 'sur-suroeste',
      SSO: 'sur-suroeste',
      SW: 'suroeste',
      SO: 'suroeste',
      WSW: 'oeste-suroeste',
      OSO: 'oeste-suroeste',
      W: 'oeste',
      O: 'oeste',
      WNW: 'oeste-noroeste',
      ONO: 'oeste-noroeste',
      NW: 'noroeste',
      NO: 'noroeste',
      NNW: 'nor-noroeste',
      NNO: 'nor-noroeste',
    },
  },
  fuel: {
    communeNotFound:
      '🔍 No encontré ninguna comuna llamada **{name}**. Elige una de las que aparecen mientras escribes.',
    map: '[Mapa]({url})',
    noStations: 'Ninguna estación de la comuna lo informa.',
    noPrices:
      '⛽ Ninguna bencinera de **{commune}** informa precios en Bencina en Línea.',
    title: 'Bencina más barata en {commune}',
    description: {
      one: '📍 {region} · 1 estación informa precios',
      other: '📍 {region} · {count} estaciones informan precios',
    },
    source: 'Datos de la Comisión Nacional de Energía',
    names: {
      gasoline93: '⛽ Gasolina 93',
      gasoline95: '⛽ Gasolina 95',
      gasoline97: '⛽ Gasolina 97',
      diesel: '🚛 Diésel',
      kerosene: '🔥 Kerosene',
    },
  },
  helldivers: {
    enemies: 'enemigos',
    eradicate: 'Eliminar {goal} {faction}',
    liberated: '({percent}% liberado)',
    specialObjective: 'Objetivo especial ({progress})',
    medals: '{amount} medallas',
    specialReward: '{amount} (recompensa especial)',
    noObjectives: 'Sin objetivos',
    defense: '🛡️ Defensa · termina {time}',
    playersInCombat: '👥 {players} Helldivers en combate',
    ends: '⏳ Termina {time}',
    ordersTitle: 'Órdenes Mayores',
    noOrders: 'Super Tierra no ha emitido ninguna Orden Mayor por ahora.',
    frontsTitle: 'Frentes de la guerra',
    noFronts: 'No hay ningún frente activo por ahora.',
    stationTitle: 'Estación Espacial de la Democracia',
    noStation: 'La Estación Espacial no está disponible por ahora.',
    stationOver: '📍 Sobre **{planet}**',
    electionEnds: '🗳️ La votación termina {time}',
    majorOrder: 'Orden Mayor',
    tacticalAction: 'Acción táctica',
    actionStates: {
      active: '⏳ Termina',
      cooldown: '🔄 Disponible',
      preparing: '⏳ Listo',
    },
    verbs: {
      liberate: 'Liberar',
      defend: 'Defender',
      control: 'Controlar',
    },
    factions: {
      '1': 'humanos',
      '2': 'terminidos',
      '3': 'autómatas',
      '4': 'iluminados',
    },
    enemyLabels: {
      Terminids: '🐛 Terminidos',
      Automaton: '🤖 Autómatas',
      Illuminate: '👁️ Iluminados',
      Humans: '🌍 Super Tierra',
    },
  },
  justWatch: {
    noOffers: 'No está en ninguna plataforma de Chile por ahora.',
    whereToWatch: '📺 Dónde verla',
    seasons: { one: '{count} temporada', other: '{count} temporadas' },
    perEpisode: 'por episodio',
    notFound:
      '🍿 No encontré ninguna película o serie llamada **{name}**. Prueba con el título original o revisa cómo lo escribiste.',
    kinds: {
      movie: '🎬 Película',
      series: '📺 Serie',
    },
    offers: {
      subscription: '📺 Suscripción',
      free: '🆓 Gratis',
      rent: '🎟️ Arriendo',
      buy: '🛒 Compra',
      cinema: '🍿 En cines',
    },
    fields: {
      type: 'Tipo',
      runtime: 'Duración',
      rating: 'Clasificación',
      jwScore: 'Puntaje JustWatch',
      originalTitle: 'Título original',
      genres: 'Géneros',
      country: 'País',
      directors: 'Dirección',
      cast: 'Reparto',
    },
  },
  rates: {
    missingAmount:
      '💱 Para convertir necesito el monto: escríbelo en la opción `amount`.',
    author: 'Indicadores económicos de Chile',
    title: '🇨🇱 Indicadores de hoy',
    value: '**{value}**\nal {date}',
    converter: 'Conversor de monedas',
    valuesAt: 'valores al {date}',
    source: 'Datos de Banco Central de Chile y SII',
    labels: {
      uf: '📐 UF',
      dollar: '💵 Dólar observado',
      euro: '💶 Euro',
      utm: '🧾 UTM',
    },
  },
  soloTodo: {
    store: 'Tienda {id}',
    normalPrice: 'Precio normal {price}',
    notFound:
      '🔍 No encontré **{name}** disponible en las tiendas que sigue SoloTodo. Prueba con otras palabras (por ejemplo, el modelo).',
    description: {
      one: 'La oferta más barata de {total} encontradas (productos nuevos en stock, en pesos). El precio oferta es el del medio de pago más conveniente.',
      other:
        'Las {count} ofertas más baratas de {total} encontradas (productos nuevos en stock, en pesos). El precio oferta es el del medio de pago más conveniente.',
    },
  },
  status: {
    unknownNote:
      'No pude leer su página de estado. Eso no significa que esté caído: míralo directamente en el botón.',
    more: '• …y {count} más',
    responded: '-# Respondió en {ms} ms',
    unknownService: '🤷 No conozco ese servicio.',
    statuspageSource: 'Datos de la página de estado oficial del servicio.',
    probeSource:
      'Este servicio no tiene una API de estado: solo compruebo que su sitio responda, así que un fallo parcial puede no verse.',
    overviewTitle: '🛰️ Estado de los servicios',
    overviewFooter: 'Usa /status service:<servicio> para ver el detalle.',
    statusPage: 'Página de estado',
    health: {
      operational: '🟢 Operativo',
      degraded: '🟡 Con problemas',
      outage: '🔴 Caído',
      maintenance: '🔧 En mantenimiento',
      unknown: '⚪ Sin datos',
    },
  },
  teleton: {
    updated: '🕒 Cómputo al {time}',
    title: '❤️ Cómputo Teletón',
    goal: '🎯 Meta: superar',
    remaining: 'Falta',
    goalReached: '🎉 ¡Meta superada!',
  },
  tracking: {
    invalidCode:
      '📦 Ese código no parece de Blue Express (son de 8 a 10 dígitos). Por ahora solo puedo seguir envíos de Blue Express.',
    source:
      'Datos de la página de seguimiento de Blue Express. Los datos pueden cambiar.',
    stages: 'Etapas',
    promised: 'Entrega estimada',
    lastMovement: 'Último movimiento',
    service: 'Servicio',
    events: 'Movimientos',
  },
  valorant: {
    invalidRiotId:
      '✍️ Escribe el Riot ID completo, con su tag: **Nombre#TAG** (por ejemplo, Jett#LAS).',
    record: '{percent}% win rate ({wins} V · {losses} D)',
    season: 'Ep. {episode}, Acto {act}',
    unrankedMissing: {
      one: 'Sin rango (falta {count} partida)',
      other: 'Sin rango (faltan {count} partidas)',
    },
    unranked: 'Sin rango',
    peak: '⭐ Mejor rango',
    level: '🎖️ Nivel',
    region: '📍 Región',
    competitive: '📊 Partidas competitivas',
    leaderboard: '🏅 Ranking regional',
    shields: '🛡️ Escudos de rango',
    regions: {
      na: '🇺🇸 Norteamérica',
      latam: '🌎 Latinoamérica',
      br: '🇧🇷 Brasil',
      eu: '🇪🇺 Europa',
      ap: '🌏 Asia-Pacífico',
      kr: '🇰🇷 Corea',
    },
  },
  weather: {
    summary: '{emoji} El tiempo hoy en **{city}** está {phrase}',
    temperature: '🌡️ Temperatura (máx / mín)',
    wind: '🍃 Viento',
    gusts: '💨 Ráfagas',
    rainChance: '☔ Prob. de lluvia',
    thunderstorm: '⛈️ Tormenta eléctrica',
    uvIndex: '😎 Índice UV',
    uv: {
      low: 'Bajo',
      moderate: 'Moderado',
      high: 'Alto',
      veryHigh: 'Muy alto',
      extreme: 'Extremo',
      tip: '🧴 Usa protector solar',
    },
    conditions: {
      variable: 'con clima variable',
      code0: 'despejado',
      code1: 'mayormente despejado',
      code2: 'parcialmente nublado',
      code3: 'nublado',
      code45: 'con niebla',
      code48: 'con niebla helada',
      code51: 'con llovizna ligera',
      code53: 'con llovizna',
      code55: 'con llovizna intensa',
      code56: 'con llovizna helada',
      code57: 'con llovizna helada intensa',
      code61: 'con lluvia ligera',
      code63: 'con lluvia',
      code65: 'con lluvia intensa',
      code66: 'con lluvia helada',
      code67: 'con lluvia helada intensa',
      code71: 'con nevadas ligeras',
      code73: 'con nevadas',
      code75: 'con nevadas intensas',
      code77: 'con granizo fino',
      code80: 'con chubascos ligeros',
      code81: 'con chubascos',
      code82: 'con chubascos violentos',
      code85: 'con chubascos de nieve',
      code86: 'con chubascos de nieve intensos',
      code95: 'con tormenta eléctrica',
      code96: 'con tormenta y granizo',
      code99: 'con tormenta y granizo fuerte',
    },
  },
  wow: {
    foreverNeedsSurname:
      '🪪 En WoW Forever los personajes tienen nombre y apellido. Escríbelos los dos (por ejemplo, `Erlyn Farthing`).',
    retailNeedsRealm:
      '🗺️ Para un personaje de retail indica también el reino (opción `realm`).',
    level: 'Nivel {level}',
    mythicPlus: '🗝️ Míticas+ (temporada actual)',
    score: 'Puntaje **{score}**',
    itemLevel: '🛡️ Nivel de objeto',
    achievements: '🏆 Logros',
    lastLogin: '🕒 Última conexión',
    armory: 'Armería',
    armoryLocale: 'es-mx',
    foreverNotFound:
      '🔍 No encontré a **{name}** en WoW Forever. Blizzard solo muestra personajes desde nivel 10 y después de que se desconectan una vez.',
    retailNotFound:
      '🔍 No encontré a **{name}** en **{realm}**. Revisa el nombre y el reino; si no se ha conectado desde el último parche grande, Blizzard tampoco lo muestra.',
    blizzardAndRaiderIo: 'Blizzard y Raider.IO',
  },
  music: {
    guildOnly: '🎵 La música solo funciona dentro de un servidor.',
    unknownAction: '🤔 No conozco la acción «{action}» de /{command}.',
    panel: {
      theSong: 'la canción',
      couldNotPlay: '⚠️ No pude reproducir **{title}**. Paso a la siguiente.',
      stuck: '⚠️ Se trabó **{title}**. Paso a la siguiente.',
      leftAloneFrom:
        '👋 Me desconecté de {channel} porque no quedó nadie escuchando.',
      leftAlone:
        '👋 Me desconecté del canal de voz porque no quedó nadie escuchando.',
      leftQueueEmpty:
        '👋 Me desconecté porque se acabó la música de la cola. Usa `/music play` cuando quieras más.',
    },
    songs: { one: '{count} canción', other: '{count} canciones' },
    live: '🔴 En vivo',
    playlistAdded: '📚 Playlist agregada',
    playlistAddedDescription:
      '**{name}**\n{songs} · {duration}\n\nEmpieza con {first}',
    playlistTruncated:
      '✂️ La lista es larga: solo pude leer las primeras canciones.',
    playingNow: '🎶 Reproduciendo ahora',
    addedToQueue: '➕ Agregada a la cola',
    duration: '⏱️ Duración',
    position: '📍 Posición',
    pausedTitle: '⏸️ En pausa',
    nowPlayingTitle: '🎶 Sonando ahora',
    volumeField: '🔊 Volumen',
    repeatField: '🔁 Repetir',
    queuedField: '📚 En cola',
    requestedBy: '🙋 Pedida por',
    requestedByInline: 'pedida por {user}',
    queueNow: '**Ahora:** {track} · {author}',
    queueEmpty: '_No hay más canciones en la cola._',
    queueTitle: '📚 Cola de reproducción',
    queueFooter:
      'Página {page}/{pages} · {total} en cola · {duration} · Repetir: {loop}',
    instrumental: '🎻 Esta canción es instrumental: no tiene letra.',
    lyricsSource: 'Letras: LRCLIB',
    historyTitle: '🕘 Lo último que sonó',
    historyEmpty: '_Todavía no sonó nada aquí._',
    loopLabels: {
      off: 'Apagada',
      track: 'La canción',
      queue: 'Toda la cola',
    },
    buttons: {
      resume: 'Seguir',
      pause: 'Pausa',
      skip: 'Saltar',
      stop: 'Parar',
    },
    notSeekable: '⏩ A esta canción no se le puede cambiar la posición.',
    seekPastEnd:
      '⏩ Esa posición pasa del final de la canción (dura {duration}).',
    noPrevious: '⏮️ No hay ninguna canción anterior.',
    lyricsNothingPlaying:
      '📝 No hay nada sonando. Escribe el nombre de la canción para buscar su letra.',
    noVoicePermissions:
      '🚫 No tengo permisos para entrar y hablar en ese canal de voz.',
    paused: '⏸️ Música en pausa. Con `/music resume` seguimos.',
    resumed: '▶️ Seguimos con la música.',
    skipVote: '🗳️ Voto para saltar **{title}**: {votes}/{needed}.',
    skippedLast: '⏭️ Salté **{title}**. Era la última canción de la cola.',
    skipped: '⏭️ Salté **{title}**. Ahora suena **{next}**.',
    stopped: '⏹️ Paré la música y vacié la cola.',
    volume: '🔊 Volumen al **{level}%**.',
    shuffled: '🔀 Mezclé **{count}** canciones de la cola.',
    removed: '🗑️ Quité **{title}** de la cola.',
    left: '👋 Me salí del canal de voz.',
    invalidSeek:
      '⏩ No entendí ese momento. Prueba con `1:30`, `90` (segundos) o `1m30s`.',
    seeked: '⏩ Fui al minuto **{position}** de **{title}**.',
    wentBack: '⏮️ Volví a **{title}**.',
    filterRemoved: '🎚️ Quité el filtro.',
    filterOn: '🎚️ Filtro activado: **{filter}**.',
    loop: {
      off: '➡️ Sin repetición: cada canción suena una vez.',
      track: '🔂 Repito la canción que está sonando.',
      queue: '🔁 Repito toda la cola.',
    },
    filters: {
      'off': 'Sin filtro',
      'bassboost': 'Graves potenciados',
      'nightcore': 'Nightcore',
      'vaporwave': 'Vaporwave',
      '8d': 'Audio 8D',
      'karaoke': 'Karaoke',
    },
    settings: {
      title: '⚙️ **Ajustes de música**',
      djRole: '• Rol DJ: {role}',
      nobody: 'nadie (todos controlan)',
      voteSkip: '• Saltar con votos: {value}',
      sponsorBlock: '• SponsorBlock: {value}',
    },
    unsupportedLink:
      '🔗 Solo puedo reproducir links de YouTube, Spotify, SoundCloud o Bandcamp. Para otra cosa escribe el nombre de la canción.',
    nothingPlaying: '🔇 No estoy reproduciendo nada en este servidor.',
    notInMyChannel:
      '🎧 Tienes que estar en mi canal de voz para controlar la música.',
    noChannelAccess:
      '🔒 Estoy sonando en un canal de voz al que no tienes acceso.',
    youtubeBlocked:
      '🚧 YouTube me bloqueó esta vez. Prueba con otra canción o más tarde.',
    loadFailed:
      '⚠️ No pude cargar eso: la fuente respondió con un error. Prueba con otro enlace o búsqueda.',
    emptyList: '🔍 Esa lista no tiene canciones que pueda reproducir.',
    spotifyAlbum: 'Álbum de Spotify',
    spotifyPlaylist: 'Playlist de Spotify',
    youtubePlaylist: 'Playlist de YouTube',
    notFoundOnYoutube: '🔍 No encontré «{title}» en YouTube.',
    nothingFound: '🔍 No encontré nada para «{query}».',
    joinVoiceFirst: '🎧 Entra primero a un canal de voz y vuelve a probar.',
    busyElsewhere:
      '🎧 Ya estoy reproduciendo en otro canal de voz. Únete a ese canal o espera a que termine.',
    queueFull: '📚 La cola está llena ({max} canciones). Espera a que avance.',
    alreadyPaused: '⏸️ Ya está en pausa.',
    alreadyPlaying: '▶️ Ya está sonando.',
    shuffleNeedsTwo:
      '🔀 Necesito al menos dos canciones en la cola para mezclarla.',
    noSongAtPosition:
      '🔢 No hay ninguna canción en la posición {position}. Mira /music queue para ver los números.',
    djOnly:
      '🎚️ Solo quienes tienen el rol {role} pueden controlar la música. Tú puedes pedir canciones.',
    untitled: 'Sin título',
    unknownArtist: 'Desconocido',
    lyricsNotFound: '📝 No encontré la letra de esa canción.',
  },
  playlist: {
    listTitle: '💾 Tus playlists',
    none: '_No tienes playlists. Guarda la cola con `/playlist save`._',
    more: '… y {count} más',
    empty: '_Está vacía._',
    replaced: '💾 Reemplacé la playlist **{name}** con {songs}.',
    saved: '💾 Guardé la playlist **{name}** con {songs}.',
    invalidName:
      '🏷️ El nombre de la playlist debe tener entre 1 y {max} caracteres.',
    nothingToSave: '💾 No hay nada sonando que pueda guardar.',
    tooMany: '💾 Ya tienes {max} playlists. Borra alguna con /playlist delete.',
    notFound:
      '🔍 No tienes ninguna playlist llamada «{name}». Mira /playlist list.',
    deleted: '🗑️ Borré la playlist **{name}**.',
  },
  poll: {
    needsTwoAnswers:
      '📊 Una encuesta necesita al menos dos respuestas distintas.',
    created: '📊 Encuesta creada ⬇️',
  },
};
