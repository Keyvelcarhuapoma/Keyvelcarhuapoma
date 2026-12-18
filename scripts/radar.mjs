import { writeFileSync } from 'node:fs';

const url = 'https://github.com/users/Keyvelcarhuapoma/contributions';
const response = await fetch(url, {headers: {'Accept-Language':'en-US', 'User-Agent':'Keyvel-Portfolio'}});
if (!response.ok) throw new Error('GitHub calendar: ' + response.status);
const html = await response.text();
const attr = (tag, name) => tag.match(new RegExp('\\b' + name + '="([^"]+)"'))?.[1];
const counts = new Map();
for (const [, tag, value] of html.matchAll(/(<tool-tip\b[^>]*>)([^<]*)<\/tool-tip>/gs)) {
  const count = value.trim().match(/^(No|[\d,]+) contributions? on /i);
  if (count) counts.set(attr(tag,'for'), count[1] === 'No' ? 0 : Number(count[1].replaceAll(',','')));
}
const days = [];
for (const [tag] of html.matchAll(/<td\b[^>]+>/gs)) {
  const date = attr(tag,'data-date');
  if (!date) continue;
  const n = counts.get(attr(tag,'id'));
  if (!Number.isInteger(n)) throw new Error('Missing count for ' + date);
  days.push({date,n});
}
const recent = days.sort((a,b)=>a.date.localeCompare(b.date)).slice(-84);
if (recent.length !== 84 || Date.parse(recent.at(-1).date)-Date.parse(recent[0].date)!==83*86400000) throw new Error('Incomplete calendar');
const sum = arr => arr.reduce((s,d)=>s+d.n,0);
const weeks = Array.from({length:12},(_,i)=>sum(recent.slice(i*7,i*7+7)));
const max = Math.max(...weeks);
const format = date => new Intl.DateTimeFormat('es',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')).replace('.','');
const label = i => format(recent[i].date);
const cycle = 8;
const left = 32;
const right = 768;
const bars = weeks.map((count, index) => {
  const x = 38 + index * 63;
  const height = max ? Math.round(count / max * 76) : 0;
  const top = 209 - height;
  const peak = count > 0 && count === max;
  const delay = ((x + 20 - left) / (right - left)) * cycle;
  const color = count === 0 ? '#415368' : peak ? '#e8a851' : '#67c7bf';
  return `<g>
    <title>${label(index*7)} – ${label(index*7+6)} · ${count} contribuciones</title>
    <rect x="${x}" y="${top}" width="40" height="${Math.max(height,2)}" rx="3" fill="${color}"/>
    ${peak ? `<rect class="echo" style="animation-delay:${delay.toFixed(3)}s" x="${x-2}" y="${top-2}" width="44" height="${height+4}" rx="5" fill="#ffcc78" stroke="#ffebaf" stroke-width="2"/>` : ''}
    <text x="${x+20}" y="${top-8}" text-anchor="middle" class="count">${count}</text>
    <text x="${x+20}" y="231" text-anchor="middle" class="tick">${label(index*7)}</text>
  </g>`;
}).join('\n');
const total = sum(recent);
const active = recent.filter(d => d.n > 0).length;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 275" role="img" aria-labelledby="title desc">
<title id="title">Radar animado de contribuciones</title>
<desc id="desc">Últimas 12 semanas. ${total} contribuciones en ${active} días activos. Totales por semana: ${weeks.join(', ')}.</desc>
<defs>
  <linearGradient id="trail"><stop stop-color="#46e4ce" stop-opacity="0"/><stop offset="1" stop-color="#46e4ce" stop-opacity=".32"/></linearGradient>
  <clipPath id="plot"><rect x="${left}" y="115" width="${right-left}" height="98"/></clipPath>
</defs>
<style>
text{font-family:system-ui,sans-serif}.tick{font-size:12px;fill:#c3d0db}.count{font:bold 14px monospace;fill:#f5ebdb}
.beam,.echo{opacity:0}
@media (prefers-reduced-motion:no-preference){
  .beam{animation:sweep ${cycle}s linear infinite}
  .echo{animation:light ${cycle}s ease-out infinite}
}
@keyframes sweep{0%{transform:translateX(0);opacity:0}3%{opacity:1}97%{opacity:1}100%{transform:translateX(${right-left}px);opacity:0}}
@keyframes light{0%{opacity:0}2%{opacity:.95}11%,100%{opacity:0}}
</style>
<rect width="800" height="275" rx="16" fill="#111d2c"/>
<path d="M24 26h13l5-9 6 20 6-12h12" fill="none" stroke="#ffbd67" stroke-width="3"/>
<text x="78" y="32" font-size="16" letter-spacing="2" fill="#ffcf91">RADAR DE ACTIVIDAD</text>
<text x="34" y="80" fill="#fff1dd" font-size="30" font-weight="700">${total} contribuciones</text>
<text x="36" y="105" fill="#c3d0db" font-size="15">${active} días activos · 12 semanas hasta el ${label(83)} de ${recent.at(-1).date.slice(0,4)}</text>
<path d="M34 135H766 M34 172H766" stroke="#263447" stroke-dasharray="3 6"/>
<path d="M34 210H766" stroke="#45556b"/>
<g clip-path="url(#plot)"><g class="beam"><rect x="${left-47}" y="115" width="47" height="98" fill="url(#trail)"/><path d="M${left} 115v98" stroke="#89fff0" stroke-width="2"/></g></g>
${bars}
<circle cx="40" cy="255" r="5" fill="#ffbd67"/><text x="53" y="260" class="tick">Semana con más actividad</text>
</svg>`;
writeFileSync(process.argv[2],svg+'\n','utf8');
