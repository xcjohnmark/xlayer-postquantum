// Copies the chosen Phosphor icons and circle-flags into docs/brand/system/assets, and draws the spot illustrations.
// Run: node docs/brand/system/build/assets.mjs <phosphor package dir> <circle-flags package dir>
// The source folders are the unpacked npm tarballs (@phosphor-icons/core 2.1.1, circle-flags 2.8.3), both MIT.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const OUT = fileURLToPath(new URL('../assets/', import.meta.url));
const [PH, CF] = process.argv.slice(2);

// Each Pouch action maps to one Phosphor name. Regular for UI, Fill for the selected tab, Duotone for spots.
export const ICONS = {
  home: 'house', activity: 'clock-counter-clockwise', you: 'user-circle', pay: 'hand-coins', send: 'paper-plane-tilt',
  receive: 'arrow-down-left', request: 'receipt', scan: 'scan', qr: 'qr-code', shop: 'storefront', add: 'plus', buy: 'plus',
  sell: 'arrow-up-right', swap: 'arrows-left-right', wallet: 'wallet', warning: 'warning', success: 'check-circle', failed: 'x-circle',
  pending: 'clock', info: 'info', search: 'magnifying-glass', settings: 'gear-six', notifications: 'bell', lock: 'lock-simple',
  passkey: 'fingerprint', next: 'caret-right', back: 'caret-left', close: 'x', copy: 'copy', share: 'share-network',
  'market-closed': 'moon-stars', 'market-pre': 'sun-horizon', 'market-open': 'sun', 'market-after': 'cloud-moon', offline: 'wifi-slash',
  chart: 'chart-line-up', show: 'eye', delete: 'trash', coins: 'coins', savings: 'piggy-bank', safe: 'shield-check',
  backspace: 'backspace', check: 'check', person: 'user', empty: 'tray', help: 'question',
  expand: 'caret-down', link: 'link-simple', torch: 'flashlight', email: 'envelope-simple', globe: 'globe-simple', calendar: 'calendar-blank',
  external: 'arrow-square-out', more: 'dots-three', key: 'key', photo: 'image', paste: 'clipboard-text', refresh: 'arrow-clockwise',
  drag: 'dots-six-vertical', filter: 'funnel-simple', signout: 'sign-out', phone: 'device-mobile', laptop: 'laptop', language: 'translate', appearance: 'circle-half', bag: 'shopping-bag', arrow: 'arrow-right', gain: 'trend-up', loss: 'trend-down', currency: 'currency-circle-dollar', faceid: 'scan-smiley', receipt: 'receipt', connect: 'plugs-connected',
};
const FLAGS = ['ng', 'gh', 'ke', 'za', 'eg', 'ph', 'id', 'vn', 'in', 'pk', 'br', 'mx', 'ar', 'co', 'tr', 'ae', 'gb', 'eu'];

for (const w of ['regular', 'fill', 'duotone']) mkdirSync(OUT + 'icons/' + w, { recursive: true });
mkdirSync(OUT + 'flags', { recursive: true }); mkdirSync(OUT + 'spots', { recursive: true });
const read = (w, name) => readFileSync(`${PH}/assets/${w}/${name}${w === 'regular' ? '' : '-' + w}.svg`, 'utf8');
for (const [pouch, ph] of Object.entries(ICONS)) for (const w of ['regular', 'fill', 'duotone']) writeFileSync(`${OUT}icons/${w}/${pouch}.svg`, read(w, ph));
copyFileSync(`${PH}/LICENSE`, OUT + 'icons/LICENSE-phosphor.txt');
for (const f of FLAGS) copyFileSync(`${CF}/flags/${f}.svg`, `${OUT}flags/${f}.svg`);
copyFileSync(`${CF}/LICENSE.md`, OUT + 'flags/LICENSE-circle-flags.txt');
writeFileSync(OUT + 'icons/map.json', JSON.stringify(ICONS, null, 2));

// Spot illustrations: a sky disc with a duotone glyph and a soft horizon. No people, no stock art.
const SKY = {
  dawn: ['#1B1236', '#5A2C70', '#D9735A', '#F2C9A4'], day: ['#0D2747', '#2A66AE', '#5E9FDB', '#9CCAF0'],
  dusk: ['#110D24', '#46205A', '#BE456A', '#EFA27E'], night: ['#07081A', '#171A45', '#353C8C', '#7880CC'],
};
const glyph = name => read('duotone', ICONS[name]).replace(/^<svg[^>]*>/, '').replace('</svg>', '');
const spot = (id, sky, icon) => {
  const [a, b, c, d] = SKY[sky];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="${id}-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset=".8" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>
    <radialGradient id="${id}-g" cx=".5" cy=".95" r=".6"><stop offset="0" stop-color="${d}" stop-opacity=".55"/><stop offset="1" stop-color="${d}" stop-opacity="0"/></radialGradient>
    <filter id="${id}-n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <clipPath id="${id}-c"><circle cx="80" cy="80" r="64"/></clipPath>
  </defs>
  <circle cx="80" cy="80" r="64" fill="url(#${id}-s)"/>
  <g clip-path="url(#${id}-c)"><rect width="160" height="160" fill="url(#${id}-g)"/><rect width="160" height="160" filter="url(#${id}-n)"/></g>
  <circle cx="80" cy="80" r="63.5" fill="none" stroke="#fff" stroke-opacity=".14"/>
  <g transform="translate(52 50) scale(.21875)" fill="#EDF1F4">${glyph(icon)}</g>
</svg>`;
};
const SPOTS = { 'empty-activity': ['night', 'empty'], 'no-stocks': ['dawn', 'coins'], offline: ['night', 'offline'], paid: ['day', 'success'], 'market-closed': ['dusk', 'market-closed'], 'safe': ['day', 'safe'] };
for (const [k, [sky, icon]] of Object.entries(SPOTS)) writeFileSync(`${OUT}spots/${k}.svg`, spot(k, sky, icon));
console.log(`icons ${Object.keys(ICONS).length} x 3 weights, flags ${FLAGS.length}, spots ${Object.keys(SPOTS).length}`);
