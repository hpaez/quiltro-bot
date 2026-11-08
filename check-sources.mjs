// Temporary diagnostic (not part of the bot): calls each external source the way Jarvis
// does (Node fetch, same User-Agent) and shows the status, so a 403 can be traced.
// Run it where the bot runs:  node check-sources.mjs
const BOT_UA = 'jarvis-discord-bot';
const SINCA = 'https://sinca.mma.gob.cl/index.php/json/listadomapa2k19/';

const sources = [
  ['SINCA (bot headers)', SINCA, {}],
  ['SINCA (accept: application/json)', SINCA, { accept: 'application/json' }],
  ['SINCA (accept-encoding: identity)', SINCA, { 'accept-encoding': 'identity' }],
  ['CSN home', 'https://www.sismologia.cl/', {}],
  ['Yahoo chart (SQM-B.SN)', 'https://query1.finance.yahoo.com/v8/finance/chart/SQM-B.SN?interval=1d&range=5d', {}],
  ['Yahoo search (copec)', 'https://query1.finance.yahoo.com/v1/finance/search?q=copec&quotesCount=5&newsCount=0', {}],
  ['CoinMarketCap keyless (BTC)', 'https://pro-api.coinmarketcap.com/public-api/v3/cryptocurrency/quotes/latest?symbol=BTC&convert=CLP', {}],
  ['CoinGecko (bitcoin)', 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=clp', {}],
  ['SoloTodo', 'https://publicapi.solotodo.com/products/?search=rtx%204060&page_size=1', {}],
  ['Teleton', 'https://computo-cdn.teleton.cl/computo.json', {}],
  ['USGS', 'https://earthquake.usgs.gov/fdsnws/event/1/count?format=geojson&starttime=2026-11-06', {}],
];

for (const [name, url, extra] of sources) {
  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': BOT_UA, ...extra },
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    const label = response.ok ? 'OK  ' : 'FAIL';
    console.log(`${label} ${response.status} ${name} (${text.length} bytes, ${Date.now() - startedAt} ms)`);
    if (!response.ok) console.log('      ' + text.replace(/\s+/g, ' ').slice(0, 250));
  } catch (error) {
    console.log(`ERR  ${name}: ${error.message} ${error.cause?.code ?? ''}`);
  }
}
