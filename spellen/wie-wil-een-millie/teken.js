// Tekent het spel aan de hand van S (het beeld uit spel.js): de vraag, de ladder, de 3D-studio, de titels en het geluid.
import { MILLIE as M } from './config.js?v=1';
export const $ = id => document.getElementById(id);
export const nl = n => Number(n).toLocaleString('nl-NL');
export const LET = ['A', 'B', 'C', 'D'], N = M.ladder.length;
export const maak = (soort, klas = '', tekst) => { const e = document.createElement(soort); if (klas) e.className = klas; if (tekst != null) e.textContent = tekst; return e; };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const SNOR = '<svg class="snor" viewBox="-100 -34 200 64" aria-hidden="true"><use href="#stache"/></svg>';
const ICO = {
  ff: '<svg viewBox="0 0 64 44" aria-hidden="true"><text x="32" y="32" text-anchor="middle" font-family="Grand,Arial" font-weight="900" font-size="24" letter-spacing="-1">50:50</text></svg>',
  publiek: '<svg viewBox="0 0 64 48" aria-hidden="true"><circle cx="13" cy="15" r="7"/><circle cx="51" cy="15" r="7"/><path d="M2 43V34a11 11 0 0 1 18-8.4A17 17 0 0 0 15 37v6ZM62 43V34a11 11 0 0 0-18-8.4A17 17 0 0 1 49 37v6Z"/><circle cx="32" cy="13" r="9.5"/><path d="M18 46v-8a14 14 0 0 1 28 0v8Z"/></svg>',
  dubbel: '<svg viewBox="0 0 64 48" aria-hidden="true"><text x="32" y="35" text-anchor="middle" font-family="Grand,Arial" font-weight="900" font-size="33" letter-spacing="-1">2x</text></svg>',
  pas: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M10 22C12 11 21 5 32 5c8 0 14 3 18 8l6-5v18H38l6-6c-3-4-7-6-12-6-7 0-12 3-14 8Z"/><path d="M54 26C52 37 43 43 32 43c-8 0-14-3-18-8l-6 5V22h18l-6 6c3 4 7 6 12 6 7 0 12-3 14-8Z"/></svg>',
  stop: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M36 3h22v42H36v-6h16V9H36Z"/><path d="M24 11v9h20v8H24v9L6 24Z"/></svg>'
};
export const LIFES = [['ff', '50-50', '50-50'], ['publiek', 'Vraag het publiek', 'Publiek'], ['dubbel', 'Dubbele kans', 'Dubbele kans'], ['pas', 'Pas!', 'Pas']];

// Wat je houdt als je fout zit, en als je stopt.
export const vast = right => { let v = 0; for (const s of M.safe) if (right >= s) v = M.ladder[s - 1]; return v; };
export const verdiend = right => right ? M.ladder[right - 1] : 0;

/* een rond fotootje, of de eerste letter van de naam */
export function gezicht(p, klas = '') { const e = maak('span', 'gez ' + klas); if (p?.foto && /^data:image\/(jpeg|png|webp);base64,/.test(p.foto)) { const i = maak('img'); i.src = p.foto; i.alt = ''; e.append(i); } else { e.textContent = [...(p?.naam || '?').trim()][0]?.toUpperCase() || '?'; let h = 0; for (const c of p?.naam || '') h = (h * 31 + c.codePointAt(0)) >>> 0; e.style.setProperty('--k', ['#ff7d1a', '#2f8fff', '#ff5fa2', '#12b3a8', '#8a4bf0'][h % 5]); } return e; }

/* rol: 'speler', 'host' of 'kijk'. metHost: er is een host die het antwoord laat zien */
let tikT, koppenNu = ''; const zin = t => { const z = maak('span', 'zin'); z.append(maak('b', '', t)); return z; };
export function teken(S, rol, extra = {}) {
  const q = S.q, speler = rol === 'speler', mijn = speler && S.phase === 'q' && !S.busy;
  $('ladder').innerHTML = M.ladder.map((p, i) => `<li class="${i < S.right ? 'ok' : ''}${i === S.level && S.naam && S.phase !== 'end' ? S.phase === 'reveal' ? ' net' : ' now' : ''}${M.safe.includes(i + 1) ? ' safe' : ''}"><b>${nl(p)}</b></li>`).join('');
  $('ladder').setAttribute('aria-label', S.phase === 'end' ? 'Afgelopen' : `Vraag ${S.level + 1} van ${N}, voor ${nl(M.ladder[S.level])} snorren`);
  koppen(S, extra);

  // Vraagbalk: de vraag, of de uitslag aan het eind
  if (S.phase === 'end') {
    const t = { win: 'MILLIE! Jij bent een echte leeuw!', stop: 'Slim gestopt!', tijd: 'De tijd is om!', fout: 'Helaas, dat is fout!' }[S.how];
    $('vraag').innerHTML = `<span></span><br><strong>${nl(S.score)} snorren ${SNOR}</strong>`; $('vraag').firstChild.textContent = t;
  } else $('vraag').textContent = q ? q.text : 'Ben je er klaar voor?';
  $('vraag').parentNode.classList.toggle('lang', S.phase !== 'end' && !!q && q.text.length > 66);
  $('stage').classList.toggle('vraagt', !!q && S.phase !== 'end'); $('kansen').hidden = !(S.dubbel && S.phase === 'q'); $('kansen').textContent = S.tweede ? 'Nog 1 kans' : '2 kansen';

  const klaar = S.vote && !S.vote.open, sleutel = JSON.stringify([q, S.sel, S.phase, S.good, mijn, S.riser, klaar && S.vote.n]);
  if ($('opts').dataset.k !== sleutel) {
    $('opts').dataset.k = sleutel;
    $('opts').innerHTML = q ? q.opts.map((o, i) => {
      let c = o === null ? 'weg' : ''; if (S.sel === i) c += S.riser ? ' sel spannend' : ' sel';
      if (S.phase === 'reveal' || S.phase === 'end') { if (i === S.good) c += ' ok'; else if (S.sel === i) c += ' no'; }
      return `<div class="lijn"><button type="button" class="opt ${c}${o?.length > (klaar ? 14 : 19) ? ' lang' : ''}" data-i="${i}" ${mijn && o !== null ? '' : 'disabled'}><i>${LET[i]}</i><span>${o === null ? '' : esc(o)}</span>${o !== null && klaar ? `<em class="pct">${S.vote.n[i]}%</em>` : ''}</button></div>`;
    }).join('') : '';
  }
  $('opts').hidden = !q;

  // Onderin: hulplijnen, of de knoppen die nu nodig zijn
  $('lifes').innerHTML = LIFES.map(([k, , t]) => { const op = !S.lives[k], mag = mijn && !op && S.sel == null && !(k === 'dubbel' && S.q?.opts.includes(null)) && !(k === 'ff' && S.dubbel); return `<button type="button" class="life ${op ? 'op' : mijn && !mag && S.sel == null ? 'uit' : ''}" data-k="${k}" ${mag ? '' : 'disabled'}><i>${ICO[k]}</i><span>${t}</span></button>`; }).join('') +
    `<button type="button" class="life${speler && !S.right ? ' uit' : ''}" data-k="stop" ${mijn && S.right && S.sel == null ? '' : 'disabled'}><i>${ICO.stop}</i><span>Stoppen</span></button>`;
  const k = extra.knoppen?.(S) || {}, h = JSON.stringify([k.tekst, k.lijst?.map(x => [x[0], x[2]])]); if ($('keuze').dataset.k !== h) { $('keuze').dataset.k = h; $('keuze').replaceChildren(...(k.tekst ? [zin(k.tekst)] : []), ...(k.lijst || []).map(([t, doe, klas = '']) => { const b = maak('button', 'knop ' + klas); b.type = 'button'; const [een, twee] = t.split('|'); b.append(maak('span', '', een)); if (twee) b.append(maak('small', '', twee)); b.onclick = () => { b.blur(); doe(); }; return b; })); }
  else $('keuze').querySelectorAll('.knop').forEach((b, i) => { b.onclick = () => { b.blur(); k.lijst[i][1](); }; });
  $('keuze').hidden = !k.tekst && !k.lijst?.length; $('lifes').hidden = !$('keuze').hidden || S.phase === 'end';

  // Het publiek stemt: vier balken die groeien
  const v = S.vote, stemt = !!v?.open && S.phase === 'q'; $('hulp').hidden = !stemt;
  if (stemt && $('hulp').dataset.k !== S.nr + '') { $('hulp').dataset.k = S.nr + ''; $('hulp').innerHTML = `<div class="box"><h2>Het publiek stemt</h2><div class="bars">${LET.map((l, i) => q.opts[i] === null ? '' : `<div data-i="${i}"><u>0%</u><span><i></i></span><b>${l}</b></div>`).join('')}</div></div>`; } if (!stemt) $('hulp').dataset.k = '';

  // Klok
  const kl = !!S.timer && S.phase === 'q'; $('tijd').hidden = !kl; $('vraagL').classList.toggle('klok', kl);
  clearInterval(tikT); const t0 = Date.now(), f = () => {
    const d = Date.now() - t0;
    if (stemt) { const p = Math.min(1, 1 - (v.left - d) / (M.publiekSeconds * 1000)), g = 1 - (1 - Math.min(1, p * 1.12)) ** 3; for (const e of $('hulp').querySelectorAll('.bars>div')) { const i = +e.dataset.i, x = Math.max(0, Math.min(100, v.n[i] * g + (p < .85 ? 9 * Math.sin(p * 21 + i * 2.1) * (1 - p) : 0))); e.querySelector('i').style.height = x + '%'; e.querySelector('u').textContent = Math.round(p > .92 ? v.n[i] : x) + '%'; } }
    if (S.timer) { const l = Math.max(0, S.timer.left - (S.timer.run ? d : 0)); $('tijd').textContent = Math.ceil(l / 1000); $('vraagL').style.setProperty('--t', 1 - Math.min(1, l / M.seconds / 1000)); const bijna = kl && S.timer.run && l < 10000; $('vraagL').classList.toggle('bijna', bijna); if (W3 && bijna !== W3.stand.bijna) W3.zet({ ...W3.stand, bijna }); }
  };
  studio(S); toonShow(S); f(); if (stemt || S.timer?.run) tikT = setInterval(f, 80);
}
/* bovenin: wie speelt, wie de host is en wie er meekijken. Altijd met hun gebruikersnaam */
function koppen(S, x) {
  const k = JSON.stringify([S.naam, x.speler?.foto?.length, x.host?.naam, x.kijkers?.map(p => p.naam)]); if (k === koppenNu) return; koppenNu = k;
  const kop = (p, klas, rol) => { const e = maak('div', 'kop ' + klas), t = maak('div', 'wie'); t.append(maak('small', '', rol), maak('b', '', p.naam)); e.append(gezicht(p), t); return e; }, L = [];
  if (S.naam) L.push(kop(x.speler || { naam: S.naam }, 'sp', 'Speler')); if (x.host) L.push(kop(x.host, 'ho', 'Host'));
  if (x.kijkers?.length) { const e = maak('div', 'kijk'); e.append(...x.kijkers.slice(0, 3).map(p => gezicht(p)), maak('b', '', x.kijkers.length > 3 ? '+' + (x.kijkers.length - 3) : '')); e.setAttribute('aria-label', x.kijkers.map(p => p.naam).join(', ') + ' kijken mee'); L.push(e); }
  $('koppen').replaceChildren(...L);
}

/* ---------- de 3D-studio (map drie). Zonder 3D-kaart blijft de foto van de studio staan ---------- */
let W3 = null, w3Oud = null, w3Wacht = null, w3Film = 0;
const wStand = S => ({ fase: S.phase, naam: S.naam || '', right: S.phase === 'end' && (S.how === 'fout' || S.how === 'tijd') ? S.right >= 7 ? 7 : S.right >= 3 ? 3 : 0 : S.right, sel: S.sel, riser: !!S.riser, how: S.how, bijna: false });
/* wat verandert er? Daar hoort een animatie bij */
function moment(S, p) {
  if (S.show) return p?.show === S.show.k + S.nr ? null : [S.show.k, Math.max(0, M.showSeconds - S.show.left / 1000)];
  if (p?.show && !S.show) return ['stop'];
  if (S.flits) return p?.flits === S.flits ? null : p ? [S.flits, 0] : null;
  if (S.mis && !p?.mis) return ['mis', 0];
  if (!p || p.phase === S.phase && p.nr === S.nr) return null;
  if (S.phase === 'reveal') return ['goed', 0];
  if (S.phase === 'end') return S.how === 'win' ? ['win', 0] : S.how === 'stop' ? ['stoppen', 0] : ['fout', 0, { van: S.right }];
  return ['stop'];
}
const animNaam = n => n === 'stoppen' ? 'stop' : n;
function studio(S) {
  const p = w3Oud, m = moment(S, p); w3Oud = { phase: S.phase, nr: S.nr, flits: S.flits, mis: S.mis, show: S.show && S.show.k + S.nr };
  if (m && m[0] === 'win') { w3Film = performance.now() + 7100; setTimeout(() => film(), 7150); } if (S.phase !== 'end') w3Film = 0; film(S);
  if (S.phase === 'reveal' && m?.[0] === 'goed') pop(S);
  if (!W3) { w3Wacht = [S, m && m[0] !== 'stop' ? m : w3Wacht?.[1], performance.now()]; return; }
  W3.zet(wStand(S)); if (m) m[0] === 'stop' ? W3.stop() : W3.speel(animNaam(m[0]), m[1], m[2]); W3.begin = performance.now() - (m?.[1] || 0) * 1000;
}
/* tijdens een film gaan vraag, antwoorden en ladder weg */
let filmNu = '', filmS = null, filmT; function film(S = filmS) {
  filmS = S; const st = $('stage'), k = !S ? '' : S.show ? S.show.k : S.flits ? 'hulp' : S.phase === 'end' && w3Film > performance.now() ? 'win' : ''; if (k !== filmNu) { filmNu = k; st.classList.toggle('film', !!k); }
  /* aan het eind van de openingsshow schuift het spel zelf al in beeld */
  if (S?.show) { const ms = S.show.left - (M.showSeconds - 5.15) * 1000, nr = S.show.k + S.nr; clearTimeout(filmT); filmT = setTimeout(() => { if (filmS?.show && filmS.show.k + filmS.nr === nr) { filmNu = 'x'; st.classList.remove('film'); } }, Math.max(0, ms)); }
}
let bezig3d = false; export async function start3d() {
  if (W3 || bezig3d) return; bezig3d = true; const doek = $('drie');
  try {
    if (new URLSearchParams(location.search).has('geen3d')) throw Error('uitgezet');
    const m = await import('./drie/wereld.js?v=1'), licht = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('licht');
    const w = new m.Wereld(doek, { licht }); let vorig = 0, traag = 0, tel = 0; const rustig = 1000 / 31, snel = licht ? rustig : 1000 / 62, meet = () => { const b = $('stage').getBoundingClientRect(), q = $('plek3d').getBoundingClientRect(); if (!b.width) return; w.maat(b.width, b.height); if (q.height > 20) w.plek = { x: (q.left + q.width / 2 - b.left) / b.width, y: (q.top + q.height / 2 - b.top) / b.height, w: q.width / b.width, h: q.height / b.height }; };
    w.meet = meet; new ResizeObserver(meet).observe($('stage')); new ResizeObserver(meet).observe($('plek3d')); W3 = w; if (w3Wacht) { const [S, mo, t] = w3Wacht, na = (performance.now() - t) / 1000; w.zet(wStand(S)); if (mo && mo[1] + na < 6) { w.speel(animNaam(mo[0]), mo[1] + na, mo[2]); w.begin = performance.now() - (mo[1] + na) * 1000; } } meet();
    const lus = nu => {
      requestAnimationFrame(lus); if (document.hidden || !doek.offsetParent) return; if (nu - vorig < (w.anim ? snel : rustig) - 4) return; const dt = Math.min(.25, (nu - vorig) / 1000 || .016); vorig = nu;
      /* loopt het beeld achter op het geluid, dan springt de animatie bij */
      if (w.anim) { const echt = (performance.now() - w.begin) / 1000; if (echt - w.anim.t > .14) w.anim.t = echt - dt; }
      w.stap(dt); w.teken(dt); doek.classList.add('aan');
      /* te zwaar voor deze telefoon? Dan minder scherp */
      if (!w.anim && ++tel > 30) { traag = traag * .96 + dt * .04; if (traag > (licht ? .06 : .042) && w.p.pr > .7) { w.p.pr = Math.max(.7, w.p.pr * .8); w.p.maat(w.p.w, w.p.h); tel = -30; traag = 0; } }
    }; requestAnimationFrame(lus);
  } catch (e) { console.warn('3D staat uit:', e.message); bezig3d = false; W3 = null; }
}
export const drie = () => W3;
/* goed: het bedrag springt uit de toren */
function pop(S) { const el = $('show'); clearTimeout(pop.t); el.hidden = false; el.className = 'sgoed'; el.innerHTML = `<p class="kreet">${nl(M.ladder[S.right - 1])}</p>${M.safe.includes(S.right) ? '<p class="sub">Dit is van jou!</p>' : ''}`; pop.t = setTimeout(() => { if (el.className === 'sgoed') { el.hidden = true; el.innerHTML = ''; } }, 2600); }

// De titels over de film heen. De tijden staan in millie.css en lopen gelijk met drie/wereld.js en met het geluid
let showNu = '';
function toonShow(S) {
  const win = S.phase === 'end' && S.how === 'win', k = S.show ? S.show.k + S.nr : S.flits ? 'h' + S.flits + S.nr : S.mis ? 'mis' + S.nr : win ? 'win' + S.naam : ''; if (k === showNu) return; showNu = k;
  const el = $('show'), st = $('stage'); st.classList.toggle('opkomst', S.show?.k === 'start'); if (!k) { if (el.className !== 'sgoed') { el.hidden = true; el.innerHTML = ''; } return; } clearTimeout(pop.t);
  el.hidden = false; if (win) { if (w3Film < performance.now()) { el.hidden = true; return; } el.className = 'swin'; el.innerHTML = `<p class="kreet">Millie!</p><p class="naamb"><b>${esc(S.naam)}</b><em>is millionair!</em></p>`; setTimeout(() => { if (el.className === 'swin') el.hidden = true; }, 7300); return; }
  if (S.mis) { el.className = 'smis'; el.innerHTML = '<p class="kreet">Mis!</p><p class="sub">Je hebt nog één kans</p>'; return; }
  if (S.flits) { const t = LIFES.find(l => l[0] === S.flits)[1]; el.className = 'shulp' + (t.length > 14 ? ' langs' : ''); el.innerHTML = `<p class="sub">Hulplijn</p><p class="kreet">${t.replace('Vraag het ', 'Vraag het<br>')}</p>`; return; }
  el.style.setProperty('--s0', (S.show.left / 1000 - M.showSeconds) + 's'); const start = S.show.k === 'start'; el.className = start ? 'sstart' : 'slaatste';
  el.innerHTML = start ? `<img class="shlogo" src="logo.webp" alt="Wie wil een millie?"><p class="naamb"><b>${esc(S.naam)}</b><em>wil een millie!</em></p>`
    : `<p class="kreet woorden"><span>De</span> <span>laatste</span> <span>vraag</span></p><p class="kreet miljoen">${nl(M.ladder[N - 1])}</p><p class="naamb"><em>snorren</em>${SNOR}</p>`;
}
let mt; export const meld = t => { document.querySelector('.melding')?.remove(); clearTimeout(mt); const d = maak('div', 'melding', t); d.setAttribute('role', 'status'); document.body.append(d); mt = setTimeout(() => d.remove(), 5000); };

/* ---------- geluid ---------- */
let ac, uit = false; try { uit = localStorage.getItem('millie.stil') === '1'; } catch { }
const GEL = M.geluid, bufs = {}, naamVan = k => Array.isArray(GEL[k]) ? GEL[k][0] : GEL[k]; let muz = null, muzWil = null, muzNa = 0;
export const stil = () => uit;
export function zetStil(v) { uit = v; try { localStorage.setItem('millie.stil', v ? '1' : '0'); } catch { } if (muz) muz.g.gain.setTargetAtTime(v ? 0 : M.volume.m / 100, ac.currentTime, .05); }
export const wekGeluid = () => { try { ac ||= new AudioContext(); if (ac.state !== 'running') ac.resume(); for (const k in GEL) laad(naamVan(k)); } catch { } };
const laad = n => bufs[n] ??= fetch('geluid/' + n + '.mp3').then(r => { if (!r.ok) throw Error(n + ' ' + r.status); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(e => { console.error('Geluid:', e); delete bufs[n]; return null; });
function snd(k) {
  if (!ac || uit) return; const rij = { lock: [[196, 0, .5], [147, .15, .7]], ok: [[523, 0, .15], [659, .12, .15], [784, .24, .4]], no: [[220, 0, .3], [165, .25, .6]], win: [[523, 0, .15], [659, .13, .15], [784, .26, .15], [1047, .39, .8]], pop: [[440, 0, .08], [660, .07, .12]] }[k];
  for (const [f, t, d] of rij) { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = k === 'no' || k === 'lock' ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.12 * M.volume.e / 100, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d + .05); }
}
async function effect(k, reserve) { if (!ac || uit) return; if (!GEL[k]) return reserve && snd(reserve); const b = await laad(naamVan(k)); if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = M.volume.e / 100; s.connect(g).connect(ac.destination); s.start(); return g; }
export async function muziek(k) {
  if (muzWil === k) return; muzWil = k; if (muz) { muz.g.gain.setTargetAtTime(0, ac.currentTime, .12); muz.s.stop(ac.currentTime + .7); muz = null; }
  if (!k || !GEL[k] || !ac) return; const rust = muzNa - performance.now(); if (rust > 0) { await new Promise(r => setTimeout(r, rust)); if (muzWil !== k || muz) return; }
  const [n, d] = GEL[k], b = await laad(n); if (!b || muzWil !== k || muz) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + d; g.gain.value = 0; g.gain.setTargetAtTime(uit ? 0 : M.volume.m / 100, ac.currentTime + .1, .25); s.connect(g).connect(ac.destination); s.start(0, .1); muz = { s, g };
}
let prev = null, showGel = null, showEind = 0; export const vergeet = () => { prev = null; w3Oud = null; showNu = ''; koppenNu = ''; muziek(null); };
export function geluid(S) {
  const p = prev; prev = { ph: S.phase, nr: S.nr, sel: S.sel, fl: S.flits, sh: S.show?.k, ri: S.riser, op: S.op, v: S.vote?.open, mis: S.mis };
  if (p && S.phase !== p.ph && S.phase === 'reveal') muzNa = performance.now() + GEL.goed[1] * 1000;
  muziek(S.phase !== 'q' || S.show || S.flits || S.op || S.riser || S.mis ? null : 'vraag'); if (!p) return;
  if (S.show && !p.sh) { showGel = null; effect(S.show.k === 'start' ? 'intro' : 'laatste', 'pop').then(g => { showGel = g; }); showEind = performance.now() + S.show.left; return; }
  if (p.sh && !S.show && showGel && performance.now() < showEind - 400) showGel.gain.setTargetAtTime(0, ac.currentTime, .1);   // overgeslagen
  if (S.phase !== p.ph) {
    if (S.phase === 'q') snd('pop'); if (S.phase === 'reveal') effect('goed', 'ok');
    if (S.phase === 'end') { if (S.how === 'win') { effect('gewonnen', 'win'); } else if (S.how === 'fout') effect('fout', 'no'); else if (S.how === 'tijd') effect('tijd', 'no'); else effect('goed', 'ok'); }
  } else if (S.riser && !p.ri) effect('riser', 'lock');
  else if (S.flits && !p.fl) effect('hulp_' + S.flits, 'lock');
  else if (S.mis && !p.mis) effect('fout', 'no');
  else if (S.op && !p.op) effect('tijd', 'no');
  else if (S.sel != null && (S.sel !== p.sel || S.nr !== p.nr)) effect('klik', 'lock');
  else if (S.vote?.open !== p.v) snd('pop');
}
