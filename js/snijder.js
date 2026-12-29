/* Je profielfoto rond bijsnijden.
   Slepen verplaatst de foto. Zoomen kan met de schuif, met twee vingers of met het muiswiel.
   snijFoto(bestand) geeft de bijgesneden foto terug (JPEG als data-adres), of null als je annuleert. */

const $ = id => document.getElementById(id);
const UIT = 320;          // de foto die we bewaren is 320 × 320 pixels
const MAX_BRON = 1600;    // grote foto's eerst verkleinen, dan sleept het soepel
const MAX_ZOOM = 4;

const paneel = $('snijder'), vlak = $('sn-vlak'), foto = $('sn-foto'), schuif = $('sn-zoom');
let zoom = 1, ox = 0, oy = 0;   // zoom, en hoe ver het midden van de foto uit het midden van het rondje ligt
let D = 0;                      // doorsnee van het rondje op het scherm
let klaar = null;               // maakt de belofte van snijFoto af
let vorigeFocus = null;
const vingers = new Map();
let vorigeAfstand = 0;

const fout = tekst => Object.assign(new Error(tekst), { nl: true });
const open = () => !paneel.hidden;
const basis = () => D / Math.min(foto.width, foto.height);     // bij zoom 1 vult de foto het rondje precies

function teken() {
  zoom = Math.max(1, Math.min(MAX_ZOOM, zoom));
  const s = basis() * zoom;
  const mx = Math.max(0, (foto.width * s - D) / 2), my = Math.max(0, (foto.height * s - D) / 2);
  ox = Math.max(-mx, Math.min(mx, ox));         // het rondje blijft altijd helemaal gevuld
  oy = Math.max(-my, Math.min(my, oy));
  foto.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) scale(${s})`;
  schuif.value = zoom;
  schuif.style.setProperty('--deel', (zoom - 1) / (MAX_ZOOM - 1) * 100 + '%');
}
/* Zoomt zo dat het punt (px, py), gerekend vanaf het midden, op zijn plek blijft. */
function zoomNaar(nieuw, px = 0, py = 0) {
  nieuw = Math.max(1, Math.min(MAX_ZOOM, nieuw));
  const f = nieuw / zoom;
  ox = px - (px - ox) * f;
  oy = py - (py - oy) * f;
  zoom = nieuw;
  teken();
}
function meet() {
  D = paneel.querySelector('.sn-rond').getBoundingClientRect().width;
  teken();
}
function midden() {
  const r = vlak.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
function afstand() {
  if (vingers.size < 2) return 0;
  const [a, b] = [...vingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/* ---------- slepen en knijpen ---------- */
vlak.addEventListener('pointerdown', e => {
  vlak.setPointerCapture(e.pointerId);
  vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  vorigeAfstand = afstand();
  vlak.classList.add('sleept');
});
vlak.addEventListener('pointermove', e => {
  const v = vingers.get(e.pointerId);
  if (!v) return;
  const dx = e.clientX - v.x, dy = e.clientY - v.y;
  v.x = e.clientX; v.y = e.clientY;
  if (vingers.size === 1) { ox += dx; oy += dy; teken(); return; }
  ox += dx / 2; oy += dy / 2;                   // het punt tussen je vingers schuift mee
  const a = afstand();
  if (vorigeAfstand > 0 && a > 0) {
    const m = midden(), [p, q] = [...vingers.values()];
    zoomNaar(zoom * a / vorigeAfstand, (p.x + q.x) / 2 - m.x, (p.y + q.y) / 2 - m.y);
  } else teken();
  vorigeAfstand = a;
});
function los(e) {
  vingers.delete(e.pointerId);
  vorigeAfstand = afstand();
  if (!vingers.size) vlak.classList.remove('sleept');
}
vlak.addEventListener('pointerup', los);
vlak.addEventListener('pointercancel', los);
vlak.addEventListener('wheel', e => {
  e.preventDefault();
  const m = midden();
  zoomNaar(zoom * Math.exp(-e.deltaY * 0.0016), e.clientX - m.x, e.clientY - m.y);
}, { passive: false });
schuif.addEventListener('input', () => zoomNaar(+schuif.value));
vlak.addEventListener('keydown', e => {
  const stap = 16;
  if (e.key === 'ArrowLeft') ox -= stap; else if (e.key === 'ArrowRight') ox += stap;
  else if (e.key === 'ArrowUp') oy -= stap; else if (e.key === 'ArrowDown') oy += stap;
  else if (e.key === '+' || e.key === '=') { zoomNaar(zoom * 1.12); e.preventDefault(); return; }
  else if (e.key === '-') { zoomNaar(zoom / 1.12); e.preventDefault(); return; }
  else return;
  e.preventDefault();
  teken();
});

/* ---------- openen en sluiten ---------- */
function uitsnede() {
  const s = basis() * zoom, zijde = D / s;
  const c = document.createElement('canvas');
  c.width = c.height = UIT;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#121214';                      // achter een doorzichtige foto
  x.fillRect(0, 0, UIT, UIT);
  x.drawImage(foto, foto.width / 2 - ox / s - zijde / 2, foto.height / 2 - oy / s - zijde / 2, zijde, zijde, 0, 0, UIT, UIT);
  return c.toDataURL('image/jpeg', 0.85);
}
function sluit(resultaat) {
  if (!klaar) return;
  const af = klaar;
  klaar = null;
  vingers.clear();
  vlak.classList.remove('sleept');
  paneel.classList.remove('open');
  $('inlogpagina').inert = false;
  setTimeout(() => { paneel.hidden = true; foto.width = foto.height = 0; }, 300);
  vorigeFocus?.focus?.();
  af(resultaat);
}
$('sn-klaar').addEventListener('click', () => sluit(uitsnede()));
$('sn-annuleer').addEventListener('click', () => sluit(null));
paneel.addEventListener('pointerdown', e => { if (e.target === paneel) sluit(null); });   // naast het venster klikken
addEventListener('keydown', e => {
  if (!open() || e.key !== 'Escape') return;
  e.stopPropagation();                          // anders sluit de hele accountpagina
  sluit(null);
}, true);
addEventListener('resize', () => { if (open()) meet(); });

export async function snijFoto(bestand) {
  if (!bestand.type.startsWith('image/')) throw fout('Kies een foto.');
  const adres = URL.createObjectURL(bestand);
  try {
    const img = new Image();
    img.src = adres;
    await img.decode();
    const f = Math.min(1, MAX_BRON / Math.max(img.naturalWidth, img.naturalHeight));
    foto.width = Math.max(1, Math.round(img.naturalWidth * f));
    foto.height = Math.max(1, Math.round(img.naturalHeight * f));
    const x = foto.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, foto.width, foto.height);
  } catch (err) {
    throw fout('Deze foto kunnen we niet openen. Kies een andere.');
  } finally { URL.revokeObjectURL(adres); }

  zoom = 1; ox = 0; oy = 0;
  vorigeFocus = document.activeElement;
  $('inlogpagina').inert = true;
  paneel.hidden = false;
  meet();
  paneel.getBoundingClientRect();               // eerst laten tekenen, dan pas de overgang
  paneel.classList.add('open');
  $('sn-klaar').focus({ preventScroll: true });
  return new Promise(af => { klaar = af; });
}
