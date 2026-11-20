import type { CommandTexts } from '../types/i18n.types';

export const es419Commands: CommandTexts = {
  'airquality':
    'Muestra cómo está el aire en una ciudad, según el modelo de calidad del aire de Open-Meteo',
  'airquality.search': 'Ciudad o comuna (ej. Santiago)',

  'battlefield':
    'Stats de Battlefield, servidores, jugadores online, pelotones y BFBan (gametools.network)',
  'battlefield.search':
    'Nombre a buscar: jugador, servidor o pelotón (vacío para ver los jugadores online)',
  'battlefield.type': 'Qué mostrar (por defecto, las stats de un jugador)',
  'battlefield.type.choice.stats': 'Stats de un jugador',
  'battlefield.type.choice.servers': 'Servidores por nombre',
  'battlefield.type.choice.platoon': 'Pelotón y sus miembros',
  'battlefield.type.choice.ban': 'Revisar a un jugador en BFBan',
  'battlefield.type.choice.status': 'Jugadores online ahora',
  'battlefield.game':
    'Juego (por defecto Battlefield 1; todos para los jugadores online)',

  'bip': 'Muestra el saldo de una tarjeta bip! (solo tú ves la respuesta)',
  'bip.number': 'Número al reverso de la tarjeta',

  'blackdesert': 'Busca jugadores y gremios de Black Desert Online SA',
  'blackdesert.search':
    'Nombre a buscar (los gremios necesitan el nombre exacto)',
  'blackdesert.type': 'Qué es el nombre (por defecto, nombre de familia)',
  'blackdesert.type.choice.family': 'Nombre de familia (el de la cuenta)',
  'blackdesert.type.choice.character': 'Nombre de personaje',
  'blackdesert.type.choice.guild': 'Nombre de gremio',

  'card':
    'Herramientas de tarjetas: qué es un BIN, los BINs de un banco chileno y tarjetas de prueba',
  'card.bin': 'Red, tipo, banco y país de los primeros dígitos de una tarjeta',
  'card.bin.number': 'Los primeros 6 a 8 dígitos (nunca el número completo)',
  'card.bank': 'Los BINs de un banco chileno',
  'card.bank.bank': 'El banco',
  'card.test':
    'Tarjetas de prueba oficiales de un proveedor de pagos (solo sandbox)',
  'card.test.provider': 'El proveedor de pagos',

  'config': 'Ajustes de Quiltro en este servidor',
  'config.language':
    'Idioma en que Quiltro responde en este servidor (vacío para ver el actual)',
  'config.language.language': 'El nuevo idioma',

  'crypto': 'Precio y cambios de una criptomoneda, en dólares y pesos',
  'crypto.search': 'Símbolo o nombre (ej. BTC, ethereum)',

  'cs2':
    'Muestra el rating de Premier (Leetify) o el nivel y stats de FACEIT de un jugador de CS2',
  'cs2.source': 'De dónde leer al jugador',
  'cs2.player':
    'Link del perfil de Steam, nombre personalizado o SteamID64 (o nickname de FACEIT)',

  'deals': 'Los mejores descuentos de Steam ahora mismo',
  'deals.max-price':
    'Lo máximo que puede costar un juego, en dólares (15 por defecto)',

  'domain': 'Info de un dominio: registro, registros DNS y certificado TLS',
  'domain.name':
    'Dominio a consultar (ejemplo.com; también sirve el link completo)',

  'earthquake': 'Los 5 últimos sismos, del USGS o del CSN de Chile',
  'earthquake.source': 'De dónde leerlos (USGS por defecto)',
  'earthquake.source.choice.usgs': 'USGS (Servicio Geológico de EE. UU.)',
  'earthquake.min_magnitude':
    'Magnitud mínima a mostrar (por defecto 4,5 en USGS y 3 en CSN)',

  'freegames': 'Juegos que Epic Games regala',
  'freegames.action': 'Qué hacer (por defecto, ver qué está gratis)',
  'freegames.action.choice.now': 'Ver qué está gratis ahora',
  'freegames.action.choice.subscribe':
    'Anunciar los juegos gratis nuevos (requiere Administrar servidor)',
  'freegames.action.choice.unsubscribe':
    'Dejar de anunciarlos (requiere Administrar servidor)',
  'freegames.channel': 'Canal para los anuncios (este por defecto)',

  'fuel':
    'Las 3 bencineras más baratas de una comuna para 93, 95, 97, diésel y kerosene',
  'fuel.commune': 'Comuna de Chile (ej. Vallenar)',

  'helldivers': 'Sigue la guerra galáctica de Helldivers 2',
  'helldivers.actions': 'Qué mostrar (por defecto, las Órdenes Mayores)',
  'helldivers.actions.choice.orders': 'Órdenes Mayores',
  'helldivers.actions.choice.campaigns': 'Campañas (frentes más activos)',
  'helldivers.actions.choice.station': 'Estación Espacial de la Democracia',

  'justwatch':
    'Detalles de una película o serie y dónde verla en Chile (JustWatch)',
  'justwatch.search': 'Título de la película o serie (ej. Inception)',

  'music': 'Pon música en tu canal de voz',
  'music.play':
    'Reproduce una canción o playlist de YouTube, Spotify o SoundCloud, o búscala por nombre',
  'music.play.query': 'Nombre de la canción, o link a una canción o playlist',
  'music.pause': 'Pausa la música',
  'music.resume': 'Sigue con la música después de una pausa',
  'music.skip': 'Salta la canción que está sonando',
  'music.stop': 'Para la música y vacía la cola',
  'music.queue': 'Muestra las canciones que esperan en la cola',
  'music.queue.page': 'Página de la cola a mostrar (10 canciones cada una)',
  'music.nowplaying': 'Muestra la canción que está sonando',
  'music.volume': 'Cambia el volumen de la música',
  'music.volume.level': 'Volumen en porcentaje (1 a 100)',
  'music.loop': 'Repite la canción, toda la cola o nada',
  'music.loop.mode': 'Qué repetir',
  'music.loop.mode.choice.off': 'Nada',
  'music.loop.mode.choice.track': 'La canción',
  'music.loop.mode.choice.queue': 'La cola',
  'music.shuffle': 'Mezcla las canciones que esperan en la cola',
  'music.remove': 'Quita una canción de la cola',
  'music.remove.position': 'Número de la canción en /music queue',
  'music.seek': 'Salta a otro momento de la canción',
  'music.seek.time': 'Adónde ir: 1:30, 90 (segundos) o 1m30s',
  'music.previous': 'Vuelve a la canción que sonó antes',
  'music.history':
    'Muestra las canciones que sonaron hace poco en este servidor',
  'music.lyrics':
    'Muestra la letra de la canción que suena, o de una que nombres',
  'music.lyrics.song': 'Canción a buscar (por defecto, la que suena)',
  'music.filter': 'Cambia cómo suena la música',
  'music.filter.effect': 'El efecto',
  'music.filter.effect.choice.off': 'Sin filtro',
  'music.filter.effect.choice.bassboost': 'Graves potenciados',
  'music.filter.effect.choice.8d': 'Audio 8D',
  'music.setup':
    'Elige quién controla la música y cómo se saltan canciones (requiere Administrar servidor)',
  'music.setup.dj-role':
    'Solo este rol (y quienes administran) puede controlar la música',
  'music.setup.clear-dj': 'Quita el rol DJ: todos controlan la música',
  'music.setup.vote-skip':
    'Saltar necesita el voto de la mayoría de quienes escuchan',
  'music.setup.sponsorblock': 'Salta las partes de un video que no son música',
  'music.leave': 'Sale del canal de voz y olvida la cola',

  'ping':
    'Revisa que Quiltro esté vivo: responde con un chiste, la latencia y a veces un gif',

  'playlist': 'Guarda la cola como playlist y vuelve a ponerla después',
  'playlist.save': 'Guarda lo que suena y la cola como una playlist tuya',
  'playlist.save.name':
    'Nombre de la playlist (reemplaza a otra con el mismo nombre)',
  'playlist.load': 'Reproduce una de tus playlists guardadas',
  'playlist.load.name': 'Nombre de la playlist',
  'playlist.list': 'Lista tus playlists guardadas',
  'playlist.show': 'Muestra las canciones de una de tus playlists',
  'playlist.show.name': 'Nombre de la playlist',
  'playlist.delete': 'Borra una de tus playlists',
  'playlist.delete.name': 'Nombre de la playlist',

  'poll': 'Crea una encuesta que todos en el canal pueden votar',
  'poll.question': '¿Qué quieres preguntar?',
  'poll.option1': 'Respuesta número 1',
  'poll.option2': 'Respuesta número 2',
  'poll.option3': 'Respuesta número 3',
  'poll.option4': 'Respuesta número 4',
  'poll.option5': 'Respuesta número 5',
  'poll.option6': 'Respuesta número 6',
  'poll.option7': 'Respuesta número 7',
  'poll.option8': 'Respuesta número 8',
  'poll.option9': 'Respuesta número 9',
  'poll.option10': 'Respuesta número 10',
  'poll.hours': 'Cuánto tiempo queda abierta (24 horas por defecto)',
  'poll.hours.choice.1': '1 hora',
  'poll.hours.choice.4': '4 horas',
  'poll.hours.choice.8': '8 horas',
  'poll.hours.choice.24': '24 horas',
  'poll.hours.choice.72': '72 horas',
  'poll.hours.choice.168': '1 semana',
  'poll.multiple': 'Permite elegir más de una respuesta',

  'rates':
    'Indicadores de Chile (UF, dólar, euro, UTM) y un conversor de monedas',
  'rates.amount': 'Monto a convertir (vacío para ver los indicadores)',
  'rates.from': 'Moneda del monto (USD por defecto)',
  'rates.from.choice.CLP': 'Peso chileno (CLP)',
  'rates.from.choice.USD': 'Dólar estadounidense (USD)',
  'rates.to': 'Moneda a la que convertir (CLP por defecto)',
  'rates.to.choice.CLP': 'Peso chileno (CLP)',
  'rates.to.choice.USD': 'Dólar estadounidense (USD)',

  'solotodo': 'Busca el precio más barato de un producto en tiendas chilenas',
  'solotodo.search': 'Producto o modelo (ej. rtx 4060, ryzen 5 5600)',

  'status': 'Revisa si un servicio está arriba (Claude, GitHub, Steam, AWS...)',
  'status.service': 'Servicio a revisar (vacío para verlos todos)',

  'steam':
    'Busca un juego o software en Steam: precio, géneros, desarrollador y distribuidor',
  'steam.search': 'Nombre del juego o software (ej. Hades)',

  'stock': 'Precio de una acción, fondo o índice (chileno o internacional)',
  'stock.search': 'Nombre o ticker (ej. copec, SQM-B, AAPL)',

  'teleton':
    'Muestra cuánto dinero lleva la Teletón y qué tan cerca está de la meta',

  'tracking': 'Sigue un envío (por ahora Blue Express)',
  'tracking.code': 'Código de seguimiento del envío (8 a 10 dígitos)',

  'valorant':
    'Muestra el rango, mejor rango, nivel, winrate y región de un jugador de Valorant',
  'valorant.search': 'Riot ID del jugador, con el formato Nombre#TAG',

  'weather':
    'El tiempo de hoy en una ciudad: temperatura, viento, probabilidad de lluvia e índice UV',
  'weather.search': 'Ciudad o comuna (ej. Santiago)',

  'wow':
    'Muestra un personaje de World of Warcraft (retail o Forever): nivel, equipo, Míticas+ y raids',
  'wow.version': 'Versión del juego',
  'wow.character': 'Nombre del personaje (en Forever, nombre y apellido)',
  'wow.realm': 'Reino del personaje (solo retail)',
  'wow.region': 'Región (US por defecto)',
  'wow.region.choice.us': 'US (Américas)',
  'wow.region.choice.eu': 'EU (Europa)',
};
