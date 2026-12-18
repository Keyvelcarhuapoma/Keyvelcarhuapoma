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
const bars = weeks.map((n,i)=>{
 const x=38+i*63;
 const h=max?Math.round(n/max*76):0;
 const color=max && n===max?'#ffbd67':'#67d9cb';
 return '<g><title>'+label(i*7)+' – '+label(i*7+6)+' · '+n+' contribuciones</title><rect x="'+x+'" y="'+(209-h)+'" width="40" height="'+Math.max(h,2)+'" rx="3" fill="'+(n?color:'#415368')+'"/><text x="'+(x+20)+'" y="'+(201-h)+'" text-anchor="middle" class="count">'+n+'</text><text x="'+(x+20)+'" y="231" text-anchor="middle" class="tick">'+label(i*7)+'</text></g>';
}).join('');
const total=sum(recent);
const active=recent.filter(d=>d.n>0).length;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 275" role="img" aria-labelledby="title desc"><title id="title">Radar de contribuciones</title><desc id="desc">Últimas 12 semanas. ${total} contribuciones en ${active} días activos. Totales por semana: ${weeks.join(', ')}.</desc><style>text{font-family:system-ui,sans-serif}.tick{font-size:12px;fill:#c3d0db}.count{font:bold 14px monospace;fill:#f5ebdb}</style><rect width="800" height="275" rx="16" fill="#111d2c"/><path d="M24 26h13l5-9 6 20 6-12h12" fill="none" stroke="#ffbd67" stroke-width="3"/><text x="78" y="32" font-size="16" letter-spacing="2" fill="#ffcf91">RADAR DE ACTIVIDAD</text><text x="34" y="80" fill="#fff1dd" font-size="30" font-weight="700">${total} contribuciones</text><text x="36" y="105" fill="#c3d0db" font-size="15">${active} días activos · 12 semanas hasta el ${label(83)} de ${recent.at(-1).date.slice(0,4)}</text><path d="M34 210H766" stroke="#45556b"/>${bars}<circle cx="40" cy="255" r="5" fill="#ffbd67"/><text x="53" y="260" class="tick">Semana con más actividad</text></svg>`;
writeFileSync(process.argv[2],svg+'\n','utf8');