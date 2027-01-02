export const en = {
  common: {
    previous: '◀ Previous',
    next: 'Next ▶',
    viewOn: 'View on {site}',
    yes: 'Yes',
    no: 'No',
    dataFrom: 'Data from {source}',
    notAvailable: 'N/A',
    free: 'Free',
    discount: '({percent}% Off)',
    buttonError:
      '💥 Something broke with that button. It has been logged, try again.',
    genericError:
      '💥 Oops, something broke on my side. It has been logged, try again in a little while.',
    unknownCommand:
      "🤔 I don't know that command. If I'm being updated, try again in a minute.",
    slowDown: '⏳ Slow down. You can use `/{command}` again in {seconds} s.',
    tooManyCommands:
      "⏳ You're using too many commands in a row. Wait {wait} and try again.",
    waitSeconds: '{seconds} s',
    waitMinutes: '{minutes} min',
    buttonsSlowDown:
      "⏳ You're going too fast with the buttons. Try again in {seconds} s.",
    guildOnly: '🏠 This command only works inside a server.',
    missingPermission: '🔒 You need the «{permission}» permission to do this.',
    permissions: {
      manageGuild: 'Manage Server',
      manageRoles: 'Manage Roles',
      manageMessages: 'Manage Messages',
      kickMembers: 'Kick Members',
      banMembers: 'Ban Members',
      moderateMembers: 'Timeout Members',
      manageChannels: 'Manage Channels',
      sendPolls: 'Send Polls',
      unknown: 'required',
    },
  },
  config: {
    languageChanged:
      '{emoji} Done, from now on I will answer in **{label}** in this server.',
    languageCurrent: '{emoji} I answer in **{label}** in this server.',
  },
  ping: {
    latency: '{text} ({latency} ms)',
    fallback: { text: 'Pong!', gifTag: 'ping pong' },
    replies: [
      { text: 'Pong! Suck it, you beautiful nerds.', gifTag: 'middle finger' },
      {
        text: 'Pong! Alive and kicking, unlike your savings account.',
        gifTag: 'empty wallet moths',
      },
      {
        text: 'Pong! I show up more often than your dad, and he only went out for cigarettes.',
        gifTag: 'waiting for dad',
      },
      {
        text: 'Pong! More stable than a group chat when someone says "we need to talk".',
        gifTag: 'panic',
      },
      {
        text: 'Pong! I answered faster than your paycheck disappears. So, by the 3rd.',
        gifTag: 'broke no money',
      },
      {
        text: 'Pong! Faster than an ER waiting room. Low bar, I know.',
        gifTag: 'skeleton waiting room',
      },
      {
        text: 'Pong! I work better than your New Year gym plan.',
        gifTag: 'gym fail',
      },
      {
        text: 'Pong! Always here, like your student loans: present and never letting go.',
        gifTag: 'debt collector',
      },
      {
        text: 'Pong! More packed than the subway at rush hour: no air and no will to live.',
        gifTag: 'crowded subway',
      },
      {
        text: 'Pong! Faster than you leaving the party when the bill arrives.',
        gifTag: 'running away',
      },
      {
        text: "Pong! I'm more reliable than your ex, but that's a very low bar.",
        gifTag: 'toxic ex',
      },
      {
        text: 'Pong! Your holiday bonus lasted less than my ping.',
        gifTag: 'money gone',
      },
      {
        text: 'Pong! What now? Your mom told me you were busy.',
        gifTag: 'your mom',
      },
      {
        text: 'Pong! Deader inside than a Monday at 8 a.m., but I still answer.',
        gifTag: 'zombie monday morning',
      },
      {
        text: 'Pong! Still here, like the potholes in your street: nobody fixes me and everybody dodges me.',
        gifTag: 'pothole',
      },
      {
        text: 'Pong! Not even the taxman chases you as eagerly as I answer you.',
        gifTag: 'taxes',
      },
      {
        text: 'Pong! Feeling lonely? Normal, not even your family calls. At least I answer.',
        gifTag: 'lonely',
      },
      {
        text: 'Pong! More awake than the neighbor who decides to drill at 3 a.m.',
        gifTag: 'drilling neighbor',
      },
      {
        text: "Pong! Faster than your girlfriend's other boyfriend jumping out the window.",
        gifTag: 'jumping out window',
      },
      {
        text: "Pong! I'm alive, relax, unlike grandpa when they told him there was no pension.",
        gifTag: 'grandpa dead',
      },
    ],
  },
  airQuality: {
    title: '🌬️ Air quality · {place}',
    estimatedAt: '🕒 Estimate from {time}',
    summary: '{icon} Air quality **{level}** (US AQI index {index}).',
    noIndex: '{icon} The model gives no overall index for this place.',
    noData: '🌬️ Open-Meteo has no air quality data for that place.',
    source: 'Data from Open-Meteo',
    levels: {
      good: 'Good',
      moderate: 'Moderate',
      sensitive: 'Unhealthy for sensitive groups',
      unhealthy: 'Unhealthy',
      veryUnhealthy: 'Very unhealthy',
      unknown: 'No data',
    },
    pollutants: {
      pm25: 'PM 2.5',
      pm10: 'PM 10',
      ozone: 'Ozone (O₃)',
      nitrogenDioxide: 'Nitrogen dioxide (NO₂)',
      sulphurDioxide: 'Sulphur dioxide (SO₂)',
      carbonMonoxide: 'Carbon monoxide (CO)',
    },
  },
  battlefield: {
    missingSearch:
      '✍️ Type in `search` the name you want to look up (a player, a server or a platoon).',
    footer: 'Data from gametools.network',
    platoon: '🛡️ Platoon: **{platoon}**',
    progressTitle: '📋 Progress',
    views: {
      summary: '📊 Summary',
      weapons: '🔫 Weapons',
      vehicles: '🚜 Vehicles',
      classes: '🪖 Classes',
      topWeapons: '🔫 Top weapons',
      topVehicles: '🚜 Top vehicles',
    },
    invalidName: '✍️ Type a valid name, exactly as it shows in the game.',
    none: '_No data yet._',
    rank: 'Rank {rank}',
    kills: '{kills} kills',
    gearAccuracy: '{percent} accuracy',
    destroyed: '{count} destroyed',
    serverQueue: ' (+{queue} in queue)',
    serversTitle: '🖥️ Servers with the word «{name}»',
    noServers: "_I didn't find PC servers with that name._",
    totalPlayers: '👥 **{players}** players',
    totalServers: '🖥️ **{servers}** servers',
    totalQueue: '⏳ {queue} in queue',
    byRegion: '📍 By region',
    regionLine: '{region}: {players} players · {servers} servers',
    topMaps: '🗺️ Most played maps',
    statusTitle: '📡 Status of {game}',
    overviewTitle: '📡 Players online now',
    overviewLine: '**{game}** — {players} players · {servers} servers',
    overviewNoData: '**{game}** — _no data_',
    moreMembers: '_…and {count} more_',
    similarPlatoons: '🔎 Other similar platoons',
    members: '👥 **Members:** {count}',
    description: '📝 **Description:** {text}',
    platoonGame: 'Battlefield · Platoon',
    banned: '🚫 **Confirmed cheater on BFBan.**',
    notBanned: "✅ BFBan doesn't have them flagged as a cheater.",
    stats: {
      killDeath: '🎯 K/D',
      killsPerMinute: '⚡ Kills/min',
      scorePerMinute: '📈 Score/min',
      damagePerMinute: '💥 Damage/min',
      killsDeaths: '💀 Kills / Deaths',
      wins: '🏆 Wins',
      winsValue: '{percent} ({wins} W · {losses} L)',
      timePlayed: '⏱️ Time played',
      accuracy: '🔫 Accuracy',
      headshots: '🧠 Headshots',
      matches: '🎮 Matches',
      bestClass: '🪖 Best class',
      revives: '💉 Revives',
      longestHeadshot: '🔭 Longest headshot',
      bestStreak: '🔥 Best streak',
    },
    classes: {
      assault: 'Assault',
      medic: 'Medic',
      support: 'Support',
      scout: 'Scout',
      recon: 'Recon',
      engineer: 'Engineer',
      tanker: 'Tanker',
      cavalry: 'Cavalry',
      pilot: 'Pilot',
      elite: 'Elite',
      commander: 'Commander',
      operator: 'Operator',
      mechanic: 'Mechanic',
      enforcer: 'Enforcer',
      professional: 'Professional',
      hacker: 'Hacker',
    },
    progress: {
      'weapons': 'Weapons',
      'vehicles': 'Vehicles',
      'codex': 'Codex',
      'dog tags': 'Dog tags',
      'medals': 'Medals',
      'ribbons': 'Ribbons',
      'assignments': 'Assignments',
    },
    regions: {
      eu: '🇪🇺 Europe',
      asia: '🌏 Asia',
      nam: '🇺🇸 North America',
      sam: '🌎 South America',
      au: '🇦🇺 Australia',
      oc: '🌏 Oceania',
      afr: '🌍 Africa',
      ac: '🧊 Antarctica',
      europe: '🇪🇺 Europe',
      northamerica: '🇺🇸 North America',
      southamerica: '🌎 South America',
      australia: '🇦🇺 Australia',
      oceania: '🌏 Oceania',
      africa: '🌍 Africa',
      antartica: '🧊 Antarctica',
      middleeast: '🌍 Middle East',
    },
    modes: {
      conquest: 'Conquest',
      conquestlarge: 'Conquest Large',
      conquestsmall: 'Conquest',
      conquestassault: 'Conquest Assault',
      conquestassaultlarge: 'Conquest Assault Large',
      conquestassaultsmall: 'Conquest Assault',
      squadconquest: 'Squad Conquest',
      rush: 'Rush',
      rushlarge: 'Rush',
      squadrush: 'Squad Rush',
      breakthrough: 'Breakthrough',
      breakthroughlarge: 'Breakthrough Large',
      frontlines: 'Frontlines',
      operations: 'Operations',
      shockoperations: 'Shock Operations',
      grandoperations: 'Grand Operations',
      domination: 'Domination',
      teamdeathmatch: 'Team Deathmatch',
      teamdeathmatchclosequarters: 'Team Deathmatch',
      squaddeathmatch: 'Squad Deathmatch',
      warpigeons: 'War Pigeons',
      supplydrop: 'Supply Drop',
      airassault: 'Air Assault',
      airsuperiority: 'Air Superiority',
      tanksuperiority: 'Tank Superiority',
      obliteration: 'Obliteration',
      defuse: 'Defuse',
      capturetheflag: 'Capture the Flag',
      gunmaster: 'Gun Master',
      kingofthehill: 'King of the Hill',
      escalation: 'Escalation',
      outpost: 'Outpost',
      custom: 'Custom',
    },
    platoonRoles: {
      general: 'General',
      colonel: 'Colonel',
      lieutenant: 'Lieutenant',
      private: 'Private',
    },
  },
  errors: {
    battlenet: {
      notConfigured: '⚙️ The World of Warcraft command is not configured.',
      unavailable:
        "🛠️ The Blizzard API isn't answering. Try again in a few minutes.",
    },
    bencinaEnLinea: {
      unavailable:
        "⛽ I couldn't get the prices: Bencina en Línea (CNE) isn't answering. Try again in a few minutes.",
    },
    binlist: {
      limit:
        '⏳ I hit the free query limit of binlist.net. Try again in a while.',
      unavailable:
        "🛠️ binlist.net isn't answering. Try again in a few minutes.",
    },
    bip: {
      unavailable:
        "🛠️ The bip! online portal didn't answer. Try again in a few minutes.",
    },
    blackDesert: {
      unavailable:
        "🛠️ Black Desert Online isn't answering me. Try again in a few minutes.",
      playerNotFound:
        "🔍 I didn't find **{name}** in Black Desert Online SA. Check the name and that the search type (family or character) is the right one.",
      guildNotFound:
        "🔍 I didn't find the guild **{name}** in Black Desert SA. Type the **exact** name, with capitals and symbols just as it shows in the game.",
    },
    cheapShark: {
      unavailable:
        "🛠️ I couldn't check the Steam deals. Try again in a few minutes.",
    },
    coinMarketCap: {
      unavailable:
        "🛠️ I couldn't check CoinMarketCap: it isn't answering or it is limiting access without a key. Try in a minute, or use `/stock` with the name of the coin (for example `bitcoin`).",
      notFound:
        "🔍 I didn't find any cryptocurrency called **{name}**. Try the symbol (`BTC`) or the name (`bitcoin`).",
    },
    csn: {
      unavailable:
        "🛠️ I couldn't get the earthquakes from the Centro Sismológico: its page isn't answering or changed. Try `source: USGS`.",
      reportUnavailable:
        "🛠️ I couldn't read the earthquake report from the Centro Sismológico.",
    },
    epicGames: {
      unavailable: "🛠️ Epic Games didn't answer. Try again in a few minutes.",
    },
    faceit: {
      notConfigured:
        '⚙️ The FACEIT part of `/cs2` is not configured. Try Premier.',
      unavailable: "🛠️ FACEIT isn't answering. Try again in a few minutes.",
    },
    freeBinChecker: {
      unavailable:
        "🛠️ I couldn't read the list of BINs (freebinchecker.com isn't answering or changed). Try again later.",
    },
    gametools: {
      unavailable:
        "🛠️ gametools.network isn't answering me. Try again in a few minutes.",
      playerNotFound:
        "🔍 I didn't find **{name}** in that game (PC). Check that it is the name of the EA account, just as it shows in the game.",
      noMatches: '🎮 **{name}** has that game, but has no matches on PC.',
      platoonNotFound: "🔍 I didn't find any platoon called **{name}**.",
    },
    giphy: {
      unavailable: "🛠️ Giphy didn't answer.",
    },
    helldivers: {
      unavailable:
        "🛠️ The galactic war isn't answering: the community API is down. Try again in a few minutes.",
    },
    henrikDev: {
      unavailable:
        "🛠️ Valorant (HenrikDev) isn't answering me. Try again in a few minutes.",
      notConfigured: '⚙️ The Valorant command is not configured.',
      noRecentMatches:
        '🕵️ The account **{name}#{tag}** exists, but HenrikDev has no recent matches of it to get its level and rank. Play a match (a deathmatch works) and try again in a few minutes.',
      notFound:
        "🔍 I didn't find **{name}#{tag}**. Check that the name and the tag are exact, just as they show in the game.",
    },
    justWatch: {
      unavailable:
        "🛠️ JustWatch isn't answering me. Try again in a few minutes.",
    },
    lavalink: {
      notConfigured: '🎵 Music is not configured in this Quiltro.',
      unavailable:
        "🎵 The music server isn't answering right now. Try again in a moment.",
    },
    leetify: {
      unavailable: "🛠️ Leetify isn't answering. Try again in a few minutes.",
    },
    lrclib: {
      unavailable: "🛠️ The lyrics service didn't answer.",
    },
    mindicador: {
      unavailable:
        "🛠️ I couldn't get the indicators: mindicador.cl isn't answering. Try again in a few minutes.",
    },
    openMeteo: {
      unavailable:
        "🌦️ The weather service (Open-Meteo) isn't answering me. Try again in a few minutes.",
      cityNotFound:
        "🔍 I didn't find any city called **{name}**. Try without accents or adding the country.",
      forecastUnavailable:
        "🌦️ I found your city, but the forecast didn't arrive. Try again in a few minutes.",
      noForecast:
        '🌦️ The weather service answered, but without a forecast for that city. Try again in a few minutes.',
      airUnavailable:
        "🌬️ I couldn't check the air quality: Open-Meteo isn't answering. Try again in a few minutes.",
    },
    raiderIo: {
      unavailable: "🛠️ Raider.IO isn't answering. Try again in a few minutes.",
    },
    soloTodo: {
      unavailable: "🛠️ I couldn't check SoloTodo. Try again in a few minutes.",
      storesUnavailable: "🛠️ I couldn't check the SoloTodo stores.",
    },
    spotify: {
      unavailable:
        "🛠️ I couldn't read that Spotify list. Check that it is public or try again in a few minutes.",
    },
    steam: {
      searchUnavailable:
        "🛠️ Steam didn't answer when I searched **{name}**. Try again in a few minutes.",
      notFound:
        "🔍 I didn't find **{name}** on Steam. Try the full name of the game.",
      detailsUnavailable:
        "🛠️ I found the game, but Steam didn't give me its details. Try again in a few minutes.",
      noDetails:
        '🔍 Steam has no public details of that game (it may be hidden or not available in your region).',
    },
    steamCommunity: {
      unavailable:
        "🛠️ Steam didn't answer when I searched the profile. Try again in a few minutes.",
    },
    teleton: {
      unavailable:
        "🛠️ I couldn't check the Teletón count. Try again in a few minutes.",
      goalUnavailable: "🛠️ I couldn't check the Teletón goal.",
    },
    blueExpress: {
      unavailable:
        "🛠️ I couldn't check Blue Express: its tracking page isn't answering well. Try again in a few minutes.",
      notFound:
        "📦 Blue Express doesn't know the code **{code}**. Check that it is well written (it is the tracking number, OS). If it is from another courier, I can't track it for now.",
    },
    usgs: {
      unavailable:
        "🛠️ I couldn't get the earthquakes: the USGS isn't answering. Try again in a few minutes.",
    },
    valorantApi: {
      unavailable:
        "🛠️ valorant-api.com isn't answering me. Try again in a few minutes.",
    },
    yahoo: {
      unavailable:
        "🛠️ I couldn't check Yahoo Finance. Try again in a few minutes.",
      notFound:
        "🔍 I didn't find any stock, fund or index called **{name}**. Try the ticker (for example `COPEC`, `SQM-B` or `AAPL`).",
      quoteUnavailable:
        "🛠️ I found the instrument, but Yahoo Finance didn't give me its price. Try again in a few minutes.",
    },
    youtube: {
      playlistUnavailable:
        "🛠️ I couldn't read that YouTube playlist. Check that it isn't private or try again in a few minutes.",
      videoUnavailable:
        "🛠️ I couldn't load that YouTube video. Check that it is public or try its name.",
    },
  },
  bip: {
    invalidNumber:
      '🚌 Type the number of the bip! card (8 to 10 digits, it is on the back).',
    notFound:
      "🔍 I didn't find the bip! card **{number}**{status}. Check the number on the back.",
    balanceAt: '📅 Balance as of',
    statusValid: '✅ Status',
    statusInvalid: '⚠️ Status',
    title: '🚌 bip! card {number}',
    source: 'Data from bip!',
  },
  blackDesert: {
    private: '🔒 Private',
    noData: 'No data',
    gearScore: '{score} ({total} AP+DP)',
    noGuild: 'No guild',
    noTerritory: 'No territory',
    mainCharacter: 'Main character',
    characterFound: 'Character found',
    class: '⚔️ Class',
    level: '📊 Level',
    guild: '🏰 Guild',
    registeredSince: '📅 Registered since',
    family: '🏠 Family',
    privatePlayer: '🔒 This player keeps part of their profile private',
    viewProfile: 'View profile',
    guildWithTerritory: 'Guild with territory',
    guildFound: 'Guild found',
    leader: '👑 Leader',
    members: '👥 Members',
    createdAt: '📅 Created on',
    territory: '🏴 Territory',
    privateGuild: '🔒 This guild keeps part of its information private',
    viewGuild: 'View guild',
  },
  card: {
    invalidBin:
      '💳 Type the first 6 to 8 digits of the card (the BIN), numbers only.',
    binNotFound:
      "🔍 binlist.net doesn't know the BIN **{bin}**. Try with 6 digits.",
    network: '💳 Network',
    type: '🏷️ Type',
    product: '✨ Product',
    bank: '🏦 Bank',
    country: '🌎 Country',
    prepaid: '💰 Prepaid',
    fullNumberWarning:
      '⚠️ I only used the first 8 digits. Never paste the whole number of a card in a chat.',
    bankNotFound: "🔍 I didn't find BINs of **{bank}**.",
    moreBins: '…and {count} more on the page.',
    bankTitle: '🏦 BINs of {bank} ({count})',
    types: {
      credit: 'Credit',
      debit: 'Debit',
      prepaid: 'Prepaid',
    },
    test: {
      title: '🧪 Test cards · {provider} ({environment})',
      onlySandbox:
        'They only work in the {environment} of {provider}; a real payment declines them.',
      expiry: '📅 Expiry: {expiry}',
      transbankEnvironment: 'integration environment',
      stripeEnvironment: 'test mode',
      anyDate: 'Any date',
      anyFutureDate: 'Any future date',
      transbankNotes:
        'If the bank authentication shows up, use the RUT **11.111.111-1** and the password **123**.',
      approved: '✅ Approved',
      declined: '❌ Declined',
      prepaidVisa: 'Prepaid VISA',
      visaDebit: 'Visa (debit)',
      anyDigits: 'Any {count} digits',
    },
  },
  crypto: {
    change24h: '{icon} {change} in 24 hours',
    updated: '🕒 Updated {time}',
    change1h: '1 h change',
    change7d: '7 day change',
    change30d: '30 day change',
    marketCap: 'Market cap',
    volume24h: '24 h volume',
    rank: 'Cryptocurrency · rank #{rank} by market cap',
  },
  stock: {
    dayRange: "Day's range",
    weekRange52: '52 week range',
    previousClose: 'Previous close',
    volume: 'Volume',
    change: '{icon} {change} ({percent}) from the previous close',
    lastPrice: '🕒 Last price {time}',
    kinds: {
      EQUITY: 'Stock',
      ETF: 'ETF',
      INDEX: 'Index',
      MUTUALFUND: 'Mutual fund',
      CRYPTOCURRENCY: 'Cryptocurrency',
    },
  },
  cs2: {
    needSteamProfile:
      '🎮 I need a Steam profile: the link (`steamcommunity.com/id/...` or `/profiles/...`), your custom name or your SteamID64.',
    steamNotFound:
      "🔍 I didn't find the Steam profile **{name}**. Check the link or the custom name.",
    matches: '🎮 Matches',
    winRate: '🏆 Win rate',
    headAccuracy: '🎯 Head accuracy',
    leetifyRatings: '📊 Leetify ratings',
    leetifyRatingsValue:
      'Aim **{aim}** · Positioning **{positioning}** · Utility **{utility}**',
    faceitLevel: 'FACEIT level **{level}**',
    wingmanRank: 'Wingman rank **{rank}**',
    otherRanks: '🏅 Other ranks',
    recentMatches: '🕒 Latest matches',
    noLeetify:
      '🔍 **{name}** has no Leetify profile. Its API only shows people who once signed in to leetify.com with Steam; try `source: FACEIT`.',
    bannedIn: '⚠️ Banned in: {bans}',
    noPremierRating: 'No Premier CS Rating this season.',
    noFaceitForSteam:
      '🔍 **{name}** has no FACEIT account with CS2 linked to that Steam.',
    faceitNotFound:
      "🔍 I didn't find **{name}** on FACEIT. The nickname is case sensitive; you can also use the Steam link.",
    noFaceitMatches: "Hasn't played CS2 on FACEIT.",
    eloMissing: '{elo} Elo missing for level {level}',
    level: 'Level {level}',
    bestStreak: '🔥 Best streak',
    recentResults: '🕒 Latest results',
    topMaps: '🗺️ Most played maps',
    mapLine: '**{map}**: {matches} matches · {winRate} · K/D {kd}',
  },
  feeds: {
    tooMany:
      '📭 This server already follows {max} things. Remove one before adding another.',
    alreadyFollowing: '📌 This server already follows **{label}**.',
    epicLabel: 'Epic free games',
    notFollowing:
      "🔍 This server doesn't follow anything with the number {id}.",
    notFollowingFreeGames: "🔍 This server doesn't follow the free games.",
    channelNeedsSubscribe:
      '📢 The channel is only for announcing: pick that option in `action`.',
    freeGamesTitle: '🎁 Free games on Epic Games',
    noFreeGames: 'There are no free games right now.',
    gameLine: '• **{title}** — free until {until}',
    status: 'Status',
    freeNowStatus: '🟢 **Free now**\nUntil {until}',
    comingSoonStatus: '🕒 **Coming soon**\nFrom {from}\nUntil {until}',
    developer: 'Developer',
    publisher: 'Publisher',
    normalPrice: 'Normal price',
    normalPriceLine: 'Normal price: ~~{price}~~',
    gameFooter: 'Game {position} of {total} · Data from Epic Games',
    announceTitle: '🎁 Free on Epic: {title}',
    freeUntil: 'Free until {until}',
    reviewsShare: '{percent}% of {count} reviews',
    dealsAuthor: 'Steam deals up to {price}',
    dealsTitle: '🏷️ Steam deals',
    noDeals: "I didn't find deals at that price.",
    discount: 'Discount',
    genres: 'Genres',
    steamReviews: 'Steam reviews',
    dealFooter: 'Deal {position} of {total} · Data from Steam and CheapShark',
    subscribedTitle: '🔔 Announcements on',
    subscribedDescription:
      'I will announce every new free Epic game in {channel}.',
    feedFooter: 'Announcement #{id}',
    freeNow: 'Free now',
    unsubscribedTitle: '🔕 Announcements off',
    unsubscribedDescription: "I no longer announce Epic's free games.",
    reviews: {
      overwhelminglyPositive: 'Overwhelmingly positive',
      veryPositive: 'Very positive',
      positive: 'Positive',
      mostlyPositive: 'Mostly positive',
      mixed: 'Mixed',
      mostlyNegative: 'Mostly negative',
      negative: 'Negative',
      veryNegative: 'Very negative',
      overwhelminglyNegative: 'Overwhelmingly negative',
    },
  },
  deals: {
    invalidPrice: '💲 Pick a max price between 1 and {max} dollars.',
  },
  steam: {
    noDescription: 'No description',
    price: 'Price',
  },
  domain: {
    invalid:
      "🌐 That doesn't look like a domain. Write it like this: `example.com` (you can paste the whole link).",
    expiredAgo: {
      one: '{date} (expired {days} day ago)',
      other: '{date} (expired {days} days ago)',
    },
    expiresToday: '{date} (expires today)',
    expiresIn: {
      one: '{date} (in {days} day)',
      other: '{date} (in {days} days)',
    },
    moreRecords: '-# …and {count} more {label}',
    registration: '📋 Registration',
    registrationUnavailable:
      "I couldn't check the registry (some extensions have no RDAP). Use the button to see it in another source.",
    notRegisteredSubdomain:
      "The registry doesn't have this name. If it is a subdomain, try the main domain (`example.com`).",
    notRegistered: "The registry doesn't have this name.",
    registrar: '**Registrar** {registrar}',
    created: '**Created** {date}',
    expires: '**Expires** {date}',
    updated: '**Updated** {date}',
    noMoreRegistration: 'The registry gives no more data.',
    txtRecords: '**TXT** {count} records',
    noRecords: 'No records.',
    certificate: '🔒 TLS certificate',
    certificateValid: '**Status** ✅ Valid',
    certificateUntrusted: '**Status** ❌ Not trusted ({problem})',
    issuer: '**Issuer** {issuer}',
    notFound:
      "🔎 I didn't find `{domain}`: it may not be registered or may be misspelled.",
    certificateIssues: {
      noAddress: "The domain doesn't point to any IP, so there is no website.",
      privateAddress:
        "It points to a private or reserved address: I don't connect to those.",
      noAnswer: 'Nothing answered with a certificate on port 443.',
    },
  },
  earthquake: {
    reference: '{distance} km {direction} of {place}',
    openSea: 'Open sea (no nearby region)',
    depth: '⬇️ Depth: {depth}',
    viewDetail: '[View details]({url})',
    none: '🌎 There are no earthquakes of magnitude {magnitude} or more in the recent data of {source}.',
    title: {
      one: 'Latest earthquake of M {magnitude} or more · {scope}',
      other: 'Latest {count} earthquakes of M {magnitude} or more · {scope}',
    },
    sources: {
      usgs: 'U.S. Geological Survey',
      csn: 'Centro Sismológico Nacional Chile',
    },
    scopes: {
      usgs: 'worldwide',
      csn: 'Chile and surroundings',
    },
    directions: {
      N: 'north',
      NNE: 'north-northeast',
      NE: 'northeast',
      ENE: 'east-northeast',
      E: 'east',
      ESE: 'east-southeast',
      SE: 'southeast',
      SSE: 'south-southeast',
      S: 'south',
      SSW: 'south-southwest',
      SSO: 'south-southwest',
      SW: 'southwest',
      SO: 'southwest',
      WSW: 'west-southwest',
      OSO: 'west-southwest',
      W: 'west',
      O: 'west',
      WNW: 'west-northwest',
      ONO: 'west-northwest',
      NW: 'northwest',
      NO: 'northwest',
      NNW: 'north-northwest',
      NNO: 'north-northwest',
    },
  },
  fuel: {
    communeNotFound:
      "🔍 I didn't find any commune called **{name}**. Pick one of those that show up while you type.",
    map: '[Map]({url})',
    noStations: 'No station of the commune reports it.',
    noPrices:
      '⛽ No gas station of **{commune}** reports prices on Bencina en Línea.',
    title: 'Cheapest fuel in {commune}',
    description: {
      one: '📍 {region} · 1 station reports prices',
      other: '📍 {region} · {count} stations report prices',
    },
    source: 'Data from the Comisión Nacional de Energía',
    names: {
      gasoline93: '⛽ Gasoline 93',
      gasoline95: '⛽ Gasoline 95',
      gasoline97: '⛽ Gasoline 97',
      diesel: '🚛 Diesel',
      kerosene: '🔥 Kerosene',
    },
  },
  helldivers: {
    enemies: 'enemies',
    eradicate: 'Kill {goal} {faction}',
    liberated: '({percent}% liberated)',
    specialObjective: 'Special objective ({progress})',
    medals: '{amount} medals',
    specialReward: '{amount} (special reward)',
    noObjectives: 'No objectives',
    defense: '🛡️ Defense · ends {time}',
    playersInCombat: '👥 {players} Helldivers in combat',
    ends: '⏳ Ends {time}',
    ordersTitle: 'Major Orders',
    noOrders: 'Super Earth has not issued any Major Order for now.',
    frontsTitle: 'Fronts of the war',
    noFronts: 'There is no active front for now.',
    stationTitle: 'Democracy Space Station',
    noStation: 'The Space Station is not available for now.',
    stationOver: '📍 Over **{planet}**',
    electionEnds: '🗳️ The vote ends {time}',
    majorOrder: 'Major Order',
    tacticalAction: 'Tactical action',
    actionStates: {
      active: '⏳ Ends',
      cooldown: '🔄 Available',
      preparing: '⏳ Ready',
    },
    verbs: {
      liberate: 'Liberate',
      defend: 'Defend',
      control: 'Control',
    },
    factions: {
      '1': 'humans',
      '2': 'terminids',
      '3': 'automatons',
      '4': 'illuminate',
    },
    enemyLabels: {
      Terminids: '🐛 Terminids',
      Automaton: '🤖 Automatons',
      Illuminate: '👁️ Illuminate',
      Humans: '🌍 Super Earth',
    },
  },
  justWatch: {
    noOffers: 'It is not on any platform in Chile for now.',
    whereToWatch: '📺 Where to watch it',
    seasons: { one: '{count} season', other: '{count} seasons' },
    perEpisode: 'per episode',
    notFound:
      "🍿 I didn't find any movie or series called **{name}**. Try the original title or check how you wrote it.",
    kinds: {
      movie: '🎬 Movie',
      series: '📺 Series',
    },
    offers: {
      subscription: '📺 Subscription',
      free: '🆓 Free',
      rent: '🎟️ Rent',
      buy: '🛒 Buy',
      cinema: '🍿 In cinemas',
    },
    fields: {
      type: 'Type',
      runtime: 'Runtime',
      rating: 'Rating',
      jwScore: 'JustWatch score',
      originalTitle: 'Original title',
      genres: 'Genres',
      country: 'Country',
      directors: 'Directed by',
      cast: 'Cast',
    },
  },
  rates: {
    missingAmount:
      '💱 To convert I need the amount: write it in the `amount` option.',
    author: 'Economic indicators of Chile',
    title: "🇨🇱 Today's indicators",
    value: '**{value}**\nas of {date}',
    converter: 'Currency converter',
    valuesAt: 'values as of {date}',
    source: 'Data from the Central Bank of Chile and SII',
    labels: {
      uf: '📐 UF',
      dollar: '💵 Observed dollar',
      euro: '💶 Euro',
      utm: '🧾 UTM',
    },
  },
  soloTodo: {
    store: 'Store {id}',
    normalPrice: 'Normal price {price}',
    notFound:
      "🔍 I didn't find **{name}** available in the stores SoloTodo follows. Try other words (for example, the model).",
    description: {
      one: 'The cheapest offer of {total} found (new products in stock, in pesos). The offer price is the one of the most convenient payment method.',
      other:
        'The {count} cheapest offers of {total} found (new products in stock, in pesos). The offer price is the one of the most convenient payment method.',
    },
  },
  status: {
    unknownNote:
      "I couldn't read its status page. That doesn't mean it is down: check it directly with the button.",
    more: '• …and {count} more',
    responded: '-# Answered in {ms} ms',
    unknownService: "🤷 I don't know that service.",
    statuspageSource: "Data from the service's official status page.",
    probeSource:
      'This service has no status API: I only check that its site answers, so a partial failure may not show.',
    overviewTitle: '🛰️ Status of the services',
    overviewFooter: 'Use /status service:<service> to see the details.',
    statusPage: 'Status page',
    health: {
      operational: '🟢 Operational',
      degraded: '🟡 Having problems',
      outage: '🔴 Down',
      maintenance: '🔧 Under maintenance',
      unknown: '⚪ No data',
    },
  },
  teleton: {
    updated: '🕒 Count as of {time}',
    title: '❤️ Teletón count',
    goal: '🎯 Goal: beat',
    remaining: 'Remaining',
    goalReached: '🎉 Goal reached!',
  },
  tracking: {
    invalidCode:
      "📦 That code doesn't look like a Blue Express one (they have 8 to 10 digits). For now I can only track Blue Express shipments.",
    source: 'Data from the Blue Express tracking page. The data may change.',
    stages: 'Stages',
    promised: 'Estimated delivery',
    lastMovement: 'Last movement',
    service: 'Service',
    events: 'Movements',
  },
  valorant: {
    invalidRiotId:
      '✍️ Type the whole Riot ID, with its tag: **Name#TAG** (for example, Jett#LAS).',
    record: '{percent}% win rate ({wins} W · {losses} L)',
    season: 'Ep. {episode}, Act {act}',
    unrankedMissing: {
      one: 'Unranked ({count} match missing)',
      other: 'Unranked ({count} matches missing)',
    },
    unranked: 'Unranked',
    peak: '⭐ Peak rank',
    level: '🎖️ Level',
    region: '📍 Region',
    competitive: '📊 Competitive matches',
    leaderboard: '🏅 Regional leaderboard',
    shields: '🛡️ Rank shields',
    regions: {
      na: '🇺🇸 North America',
      latam: '🌎 Latin America',
      br: '🇧🇷 Brazil',
      eu: '🇪🇺 Europe',
      ap: '🌏 Asia-Pacific',
      kr: '🇰🇷 Korea',
    },
  },
  weather: {
    summary: "{emoji} Today's weather in **{city}**: {phrase}",
    temperature: '🌡️ Temperature (max / min)',
    wind: '🍃 Wind',
    gusts: '💨 Gusts',
    rainChance: '☔ Chance of rain',
    thunderstorm: '⛈️ Thunderstorm',
    uvIndex: '😎 UV index',
    uv: {
      low: 'Low',
      moderate: 'Moderate',
      high: 'High',
      veryHigh: 'Very high',
      extreme: 'Extreme',
      tip: '🧴 Use sunscreen',
    },
    conditions: {
      variable: 'variable weather',
      code0: 'clear sky',
      code1: 'mostly clear',
      code2: 'partly cloudy',
      code3: 'cloudy',
      code45: 'fog',
      code48: 'freezing fog',
      code51: 'light drizzle',
      code53: 'drizzle',
      code55: 'heavy drizzle',
      code56: 'freezing drizzle',
      code57: 'heavy freezing drizzle',
      code61: 'light rain',
      code63: 'rain',
      code65: 'heavy rain',
      code66: 'freezing rain',
      code67: 'heavy freezing rain',
      code71: 'light snow',
      code73: 'snow',
      code75: 'heavy snow',
      code77: 'snow grains',
      code80: 'light showers',
      code81: 'showers',
      code82: 'violent showers',
      code85: 'snow showers',
      code86: 'heavy snow showers',
      code95: 'thunderstorm',
      code96: 'thunderstorm with hail',
      code99: 'thunderstorm with heavy hail',
    },
  },
  wow: {
    foreverNeedsSurname:
      '🪪 In WoW Forever characters have a name and a surname. Write both (for example, `Erlyn Farthing`).',
    retailNeedsRealm:
      '🗺️ For a retail character also give the realm (option `realm`).',
    level: 'Level {level}',
    mythicPlus: '🗝️ Mythic+ (current season)',
    score: 'Score **{score}**',
    itemLevel: '🛡️ Item level',
    achievements: '🏆 Achievements',
    lastLogin: '🕒 Last login',
    armory: 'Armory',
    armoryLocale: 'en-us',
    foreverNotFound:
      "🔍 I didn't find **{name}** in WoW Forever. Blizzard only shows characters from level 10 and after they log out once.",
    retailNotFound:
      "🔍 I didn't find **{name}** in **{realm}**. Check the name and the realm; if they haven't logged in since the last big patch, Blizzard doesn't show them either.",
    blizzardAndRaiderIo: 'Blizzard and Raider.IO',
  },
  music: {
    guildOnly: '🎵 Music only works inside a server.',
    unknownAction: "🤔 I don't know the action «{action}» of /{command}.",
    panel: {
      theSong: 'the song',
      couldNotPlay: "⚠️ I couldn't play **{title}**. Moving to the next one.",
      stuck: '⚠️ **{title}** got stuck. Moving to the next one.',
      leftAloneFrom:
        '👋 I disconnected from {channel} because nobody was left listening.',
      leftAlone:
        '👋 I disconnected from the voice channel because nobody was left listening.',
      leftQueueEmpty:
        '👋 I disconnected because the music in the queue ran out. Use `/music play` whenever you want more.',
    },
    songs: { one: '{count} song', other: '{count} songs' },
    live: '🔴 Live',
    playlistAdded: '📚 Playlist added',
    playlistAddedDescription:
      '**{name}**\n{songs} · {duration}\n\nStarts with {first}',
    playlistTruncated:
      '✂️ The list is long: I could only read the first songs.',
    playingNow: '🎶 Playing now',
    addedToQueue: '➕ Added to the queue',
    duration: '⏱️ Duration',
    position: '📍 Position',
    pausedTitle: '⏸️ Paused',
    nowPlayingTitle: '🎶 Now playing',
    volumeField: '🔊 Volume',
    repeatField: '🔁 Repeat',
    queuedField: '📚 Queued',
    requestedBy: '🙋 Requested by',
    requestedByInline: 'requested by {user}',
    queueNow: '**Now:** {track} · {author}',
    queueEmpty: '_No more songs in the queue._',
    queueTitle: '📚 Play queue',
    queueFooter:
      'Page {page}/{pages} · {total} queued · {duration} · Repeat: {loop}',
    instrumental: '🎻 This song is instrumental: it has no lyrics.',
    lyricsSource: 'Lyrics: LRCLIB',
    historyTitle: '🕘 What played lately',
    historyEmpty: '_Nothing has played here yet._',
    loopLabels: {
      off: 'Off',
      track: 'The song',
      queue: 'The whole queue',
    },
    buttons: {
      resume: 'Resume',
      pause: 'Pause',
      skip: 'Skip',
      stop: 'Stop',
    },
    notSeekable: "⏩ This song's position can't be changed.",
    seekPastEnd:
      '⏩ That position is past the end of the song (it lasts {duration}).',
    noPrevious: '⏮️ There is no previous song.',
    lyricsNothingPlaying:
      '📝 Nothing is playing. Type the name of the song to look up its lyrics.',
    noVoicePermissions:
      "🚫 I don't have permission to join and speak in that voice channel.",
    paused: '⏸️ Music paused. `/music resume` brings it back.',
    resumed: '▶️ Back to the music.',
    skipVote: '🗳️ Vote to skip **{title}**: {votes}/{needed}.',
    skippedLast: '⏭️ Skipped **{title}**. It was the last song of the queue.',
    skipped: '⏭️ Skipped **{title}**. Now playing **{next}**.',
    stopped: '⏹️ Stopped the music and cleared the queue.',
    volume: '🔊 Volume at **{level}%**.',
    shuffled: '🔀 Shuffled **{count}** songs of the queue.',
    removed: '🗑️ Removed **{title}** from the queue.',
    left: '👋 I left the voice channel.',
    invalidSeek:
      "⏩ I didn't understand that moment. Try `1:30`, `90` (seconds) or `1m30s`.",
    seeked: '⏩ Jumped to **{position}** of **{title}**.',
    wentBack: '⏮️ Back to **{title}**.',
    filterRemoved: '🎚️ Removed the effect.',
    filterOn: '🎚️ Effect on: **{filter}**.',
    loop: {
      off: '➡️ No repeat: each song plays once.',
      track: "🔂 Repeating the song that's playing.",
      queue: '🔁 Repeating the whole queue.',
    },
    filters: {
      'off': 'No effect',
      'bassboost': 'Bass boost',
      'nightcore': 'Nightcore',
      'vaporwave': 'Vaporwave',
      '8d': '8D audio',
      'karaoke': 'Karaoke',
    },
    settings: {
      title: '⚙️ **Music settings**',
      djRole: '• DJ role: {role}',
      nobody: 'nobody (everyone controls)',
      voteSkip: '• Vote to skip: {value}',
      sponsorBlock: '• SponsorBlock: {value}',
    },
    unsupportedLink:
      '🔗 I can only play links from YouTube, Spotify, SoundCloud or Bandcamp. For anything else type the name of the song.',
    nothingPlaying: "🔇 I'm not playing anything in this server.",
    notInMyChannel:
      '🎧 You have to be in my voice channel to control the music.',
    noChannelAccess:
      '🔒 I am playing in a voice channel you do not have access to.',
    youtubeBlocked:
      '🚧 YouTube blocked me this time. Try another song or later.',
    loadFailed:
      "⚠️ I couldn't load that: the source answered with an error. Try another link or search.",
    emptyList: '🔍 That list has no songs I can play.',
    spotifyAlbum: 'Spotify album',
    spotifyPlaylist: 'Spotify playlist',
    youtubePlaylist: 'YouTube playlist',
    notFoundOnYoutube: "🔍 I didn't find «{title}» on YouTube.",
    nothingFound: "🔍 I didn't find anything for «{query}».",
    joinVoiceFirst: '🎧 Join a voice channel first and try again.',
    busyElsewhere:
      "🎧 I'm already playing in another voice channel. Join that channel or wait until it ends.",
    queueFull: '📚 The queue is full ({max} songs). Wait until it moves on.',
    alreadyPaused: '⏸️ It is already paused.',
    alreadyPlaying: '▶️ It is already playing.',
    shuffleNeedsTwo: '🔀 I need at least two songs in the queue to shuffle it.',
    noSongAtPosition:
      '🔢 There is no song at position {position}. Check /music queue to see the numbers.',
    djOnly:
      '🎚️ Only people with the {role} role can control the music. You can request songs.',
    untitled: 'Untitled',
    unknownArtist: 'Unknown',
    lyricsNotFound: "📝 I didn't find the lyrics of that song.",
  },
  playlist: {
    listTitle: '💾 Your playlists',
    none: '_You have no playlists. Save the queue with `/playlist save`._',
    more: '… and {count} more',
    empty: '_It is empty._',
    replaced: '💾 Replaced the playlist **{name}** with {songs}.',
    saved: '💾 Saved the playlist **{name}** with {songs}.',
    invalidName:
      '🏷️ The playlist name must have between 1 and {max} characters.',
    nothingToSave: '💾 Nothing is playing that I can save.',
    tooMany:
      '💾 You already have {max} playlists. Delete one with /playlist delete.',
    notFound: '🔍 You have no playlist called «{name}». Check /playlist list.',
    deleted: '🗑️ Deleted the playlist **{name}**.',
  },
  poll: {
    needsTwoAnswers: '📊 A poll needs at least two different answers.',
    created: '📊 Poll created ⬇️',
  },
};
