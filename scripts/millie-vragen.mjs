// Maakt spellen/wie-wil-een-millie/vragen.js uit een tekstbestand: node scripts/millie-vragen.mjs vragen.txt
// Een regel per vraag: Vraag?|Goed|Fout|Fout|Fout. Elk niveau begint met een regel "# 1" tot en met "# 11".
// De vragen staan verhaspeld in de site, zodat je ze niet per ongeluk leest. Wie echt wil, kan ze vinden: gebruik hier dus nooit de vragen van de stream.
import fs from 'fs';
const L = []; for (const r of fs.readFileSync(process.argv[2], 'utf8').split('\n')) { const t = r.trim(); if (!t) continue; if (t[0] === '#') { L.push([]); continue; } const p = t.split('|').map(x => x.trim()); if (p.length !== 5 || new Set(p.slice(1).map(x => x.toLowerCase())).size !== 4) throw Error('Klopt niet: ' + t); L.at(-1).push(p); }
if (L.length !== 11 || L.some(l => l.length < 2)) throw Error('Er moeten 11 niveaus zijn met elk minstens 2 vragen');
const b = Buffer.from(JSON.stringify(L)).map((x, i) => x ^ (i * 7 + 91 & 255));
fs.writeFileSync(new URL('../spellen/wie-wil-een-millie/vragen.js', import.meta.url), `// Gemaakt met scripts/millie-vragen.mjs. ${L.flat().length} vragen.\nconst D = '${Buffer.from(b).toString('base64')}';\nexport const vragen = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D), c => c.charCodeAt(0)).map((x, i) => x ^ (i * 7 + 91 & 255))));\n`);
console.log(L.map(l => l.length).join(' '), '=', L.flat().length);
