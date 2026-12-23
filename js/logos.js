// Логотипи монет. Їх віддає OKX: там є і акції, і метали, а нові монети з’являються самі.
// Чого в OKX нема — у icons/coins (набір web3icons, MIT). Нема ніде — лишається літера.
import { info } from './data.js';
import { h } from './ui.js';

const OWN = new Set(`
ACX AIOZ AKT ALICE ALPACA APEX ARPA ATA ATM AUDIO AURORA AVA AXL BEL BETA BLZ BNX BOND BSW BTCST BTS C98 CAKE CGPT CHR COS COTI CTK CTSI DAI DATA DBR DEXE DF DREP DUSK
EDU EUL FDUSD FIDA FIO FIRO FIS FLUX FOR FUN GNO GNS GRAM GTC HARD HFT HIFI HIVE HOOK IDEX IRIS JASMY KAS KAVA KCS KMD KUB LEVER LINA LMWR LOKA LOOM LTO MAV MBL MBOX MC
MDX MFT MNT MPLX MX NEXO NKN OCEAN OGN OOKI ORN OSMO PEAQ PHB PIVX PLA PNT POLS POLYX POND POWR PRIME PROM PUNDIX PYR QKC QLC QNT QUICK RAD RARE REEF RLC ROSE RUNE SFP
STEEM STG STMX STPT STRAX SXP SYS TEL THE TKO TRIBE TROY TRU TVK TWT UFT UNFI USDE VET VGX VIDT VOXEL VTHO WAN WBETH WRX XDC XVG XVS ZIG`.trim().split(/\s+/));
const NOW = { ANT: 'ANTHROPIC', ANTB: 'ANTHROPIC' }; // тикер перейшов до іншого активу
// Біржі, де під цим тикером не те, що намальовано в OKX (там, наприклад, BB — BlackBerry, а тут BounceBit).
const OTHER = { MIRA: /./, BB: /^b/, QNT: /^b/, FUN: /^b/, GTC: /^b/, BEL: /^b/, ARTY: /^b/, ARTYB: /^b/, CAT: /^bf/, MDT: /^bf/ };
const okx = n => `https://static.okx.com/cdn/oksupport/asset/currency/icon/${encodeURIComponent(n.toLowerCase())}.png`;
const coin = base => NOW[base] ?? base.replace(/^(1000+|1M(?=[A-Z]{3}))/, '');

/** Адреси логотипа за чергою. */
export function logos(id) {
  const { base, ex } = info(id), b = coin(base), own = OWN.has(b) ? [`./icons/coins/${b}.svg`] : [];
  if (OTHER[base] ? OTHER[base].test(ex) : own.length) return own;
  return [okx(b), ...(ex === 'bn' && b.length > 2 && b.endsWith('B') ? [okx(b.slice(0, -1))] : [])]; // акції на споті Binance: NVDAB, MSTRB
}

const HUES = ['#f7931a', '#627eea', '#9945ff', '#089981', '#2962ff', '#e91e63', '#00897b', '#c2185b', '#5d4037', '#546e7a', '#7b1fa2', '#ef6c00'];
const known = new Map(); // що вже завантажилось (або точно відсутнє): перемальований рядок не блимає й не питає вдруге
// У пошуку логотип береться, лише коли рядок видно: список на 80 рядків перемальовується з кожною літерою.
const near = new IntersectionObserver(all => { for (const { target: el, isIntersecting } of all) if (isIntersecting) { near.unobserve(el); el.lastChild.src = el.dataset.src; } });

/** Кружечок монети: логотип, а коли його нема — літера. lazy — чекати, доки рядок з’явиться на екрані. */
export function badge(id, lazy = false) {
  const { base } = info(id), was = known.get(id), urls = was ?? logos(id);
  let n = 0, i = 0;
  for (const c of base) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const el = h('span.badge', { 'aria-hidden': 'true' }, h('i' + (urls.length ? '.late' : ''), { style: `background:${HUES[n % HUES.length]}` }, [...coin(base)][0]));
  if (!urls.length) return el;
  const img = h('img' + (was ? '.ok' : ''), { alt: '', decoding: was ? 'sync' : 'async', fetchpriority: 'low' });
  img.addEventListener('load', () => { known.set(id, [urls[i]]); img.className = 'ok'; });
  img.addEventListener('error', () => {
    if (++i < urls.length) { img.src = urls[i]; return; }
    if (navigator.onLine) known.set(id, []);
    img.remove();
  });
  el.append(img);
  if (lazy && !was) { el.dataset.src = urls[0]; near.observe(el); } else img.src = urls[0];
  return el;
}
