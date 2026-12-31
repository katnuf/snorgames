// DE REGELS van één potje, zonder beeld. Draait op de telefoon van wie speelt. wijzig(S) krijgt steeds het beeld; het goede antwoord zit daar pas in na de onthulling.
import { MILLIE as M } from './config.js?v=1';
import { vragen } from './vragen.js?v=1';
const N = M.ladder.length, verdiend = r => r ? M.ladder[r - 1] : 0;
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }, schud = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
/* welke vragen je al hebt gehad, als korte codes op je eigen telefoon */
const code = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); };
let gehad; try { gehad = new Set(JSON.parse(localStorage.getItem('millie.gehad')) || []); } catch { gehad = new Set(); } const bewaar = () => { try { localStorage.setItem('millie.gehad', JSON.stringify([...gehad])); } catch { } };
const soort = t => (t.match(/^(Wat is de hoofdstad|Wie schreef|Wie schilderde|Welk element|\S+ \S+ \S+)/) || [t])[0];

/* zo stemt het publiek: meestal goed, bij de moeilijke vragen vaker fout. Samen precies 100 procent */
export function publiek(q, level) {
  const over = q.opts.map((o, i) => o === null ? -1 : i).filter(i => i >= 0), fouten = schud(over.filter(i => i !== q.good)), raak = rnd(1000) / 1000 < M.publiekGoed[level], n = [0, 0, 0, 0];
  if (!fouten.length) { n[q.good] = 100; return n; }
  const top = raak ? q.good : fouten[0], tweede = raak ? fouten[0] : q.good, hoog = Math.round((over.length === 2 ? 58 : 44) + (10 - level) * 2.6 + rnd(13)) - (raak ? 0 : 8); n[top] = Math.min(94, Math.max(over.length === 2 ? 53 : 36, hoog)); let rest = 100 - n[top]; const anders = [tweede, ...over.filter(i => i !== top && i !== tweede)];
  anders.forEach((i, j) => { const laatste = j === anders.length - 1, x = laatste ? rest : Math.min(n[top] - 3, Math.round(rest * (.45 + rnd(20) / 100))); n[i] = x; rest -= x; });
  /* nooit twee keer de hoogste balk */
  for (const i of anders) while (n[i] >= n[top]) { n[i]--; n[top]++; } return n;
}

export function maakPotje({ naam, metHost = false, wijzig, klaar, oud = null }) {
  let G = oud, dood = false; const wachten = new Set();
  const na = (s, f) => { const t = setTimeout(() => { wachten.delete(t); if (!dood) f(); }, s * 1000); wachten.add(t); return t; };
  const bezig = () => !!(G.vote?.open || G.flits || G.riser || G.show || G.mis || G.op);
  const beeld = () => ({ naam: G.naam, phase: G.phase, level: G.level, right: G.right, nr: G.nr, sel: G.sel, lives: G.lives, flits: G.flits || undefined, halve: G.flits === 'ff' ? G.halve : undefined, riser: G.riser || undefined, mis: G.mis || undefined, dubbel: G.dubbel || undefined, tweede: G.tweede || undefined, op: G.op || undefined, pauze: G.pauze || undefined, how: G.how, score: G.score, tijd: G.phase === 'end' ? G.tijd : undefined, busy: bezig(),
    show: G.show ? { k: G.show.k, left: Math.max(0, G.show.end - Date.now()) } : undefined, timer: G.q ? { left: G.tEnd ? Math.max(0, G.tEnd - Date.now()) : G.tLeft, run: !!G.tEnd } : null,
    q: G.q && { text: G.q.text, opts: G.q.opts }, good: G.phase === 'reveal' || G.phase === 'end' ? G.q?.good : undefined, vote: G.vote && { open: G.vote.open, n: G.vote.n, left: Math.max(0, G.vote.end - Date.now()) } });
  /* de klok staat stil tijdens animaties. Met een host ook zodra er een antwoord gekozen is, want dan is de host aan zet */
  function klok() { const loop = G.phase === 'q' && !bezig() && !G.pauze && !(metHost && G.sel != null); if (loop && !G.tEnd) G.tEnd = Date.now() + G.tLeft; if (!loop && G.tEnd) { G.tLeft = Math.max(0, G.tEnd - Date.now()); G.tEnd = null; } }
  function bij() { if (dood) return; klok(); wijzig(beeld(), G); }
  const tik = setInterval(() => { if (!G?.tEnd || Date.now() < G.tEnd) return; G.tLeft = 0; G.tEnd = null; if (metHost) { G.op = true; return bij(); } G.sel != null ? onthul(true) : einde('tijd'); }, 150);
  /* 50-50: welke twee foute vallen weg, en dan echt weghalen. Had het publiek al gestemd, dan tellen de overgebleven antwoorden samen weer op tot 100 */
  const kiesHalve = () => { G.halve = schud([0, 1, 2, 3].filter(i => i !== G.q.good)).slice(0, 2).sort(); };
  function halveer() { for (const i of G.halve) G.q.opts[i] = null; G.half = true; if (!G.vote) return; const n = G.vote.n, a = [0, 1, 2, 3].filter(i => G.q.opts[i] !== null), som = a.reduce((t, i) => t + n[i], 0) || 1, eerste = Math.round(n[a[0]] / som * 100); G.vote.n = [0, 1, 2, 3].map(i => i === a[0] ? eerste : i === a[1] ? 100 - eerste : 0); }
  function trek(pas) {
    const mee = pas ? { half: G.half, publiek: !!G.vote, dubbel: G.dubbel && !G.tweede } : {};   // bij Pas gaan de hulplijnen die je al had ingezet mee naar de nieuwe vraag
    const alle = vragen[G.level]; let vrij = alle.filter(q => !gehad.has(code(q[0]))); if (!vrij.length) { alle.forEach(q => gehad.delete(code(q[0]))); vrij = alle.filter(q => q[0] !== G.q?.text); }
    /* liever niet twee keer hetzelfde soort vraag in één potje */
    const anders = vrij.filter(q => !G.soorten.includes(soort(q[0]))); if (anders.length) vrij = anders;
    const q = vrij[rnd(vrij.length)], o = schud([1, 2, 3, 4]); G.soorten.push(soort(q[0])); gehad.add(code(q[0])); bewaar();
    Object.assign(G, { phase: 'q', nr: G.nr + 1, sel: null, vote: null, flits: null, riser: false, mis: false, op: false, pauze: false, dubbel: !!mee.dubbel, tweede: false, half: false, tLeft: M.seconds * 1000, tEnd: null, q: { text: q[0], opts: o.map(i => q[i]), good: o.indexOf(1) } });
    if (mee.half) { kiesHalve(); halveer(); } if (mee.publiek) G.vote = { open: false, n: publiek(G.q, G.level), end: 0 };
  }
  let showT; function toon(k) { G.show = { k, end: Date.now() + M.showSeconds * 1000 }; bij(); showT = na(M.showSeconds, naShow); }
  function naShow() { clearTimeout(showT); if (G.show) { G.show = null; bij(); } }
  function start() { G = { id: Date.now(), naam, phase: 'intro', level: 0, right: 0, nr: 0, sel: null, q: null, soorten: [], tijd: 0, lives: { ff: true, publiek: true, dubbel: true, pas: true } }; trek(); toon('start'); }
  function kies(i) { if (G.phase !== 'q' || bezig()) return; if (i != null && (!Number.isInteger(i) || i < 0 || i > 3 || G.q.opts[i] === null)) return; if (G.sel === i) return; G.sel = i ?? null; bij(); }
  /* eerst de spanning, dan pas goed of fout */
  function onthul(omdatTijd) { if (G.phase !== 'q' || G.sel == null || bezig()) return; if (G.tEnd && !omdatTijd) G.tLeft = Math.max(0, G.tEnd - Date.now()); G.tEnd = null; G.riser = true; bij(); na(M.geluid.riser[1], uitslag); }
  function uitslag() {
    G.riser = false; const goed = G.sel === G.q.good;
    if (!goed && G.dubbel && !G.tweede) { G.q.opts[G.sel] = null; G.vote = null; G.sel = null; G.tweede = true; G.mis = true; G.tLeft = Math.max(G.tLeft, 12000); bij(); na(M.misSeconds, () => { G.mis = false; bij(); }); return; }
    G.tijd += M.seconds * 1000 - Math.min(G.tLeft, M.seconds * 1000); if (!goed) return einde('fout'); G.right++; if (G.right === N) return einde('win'); G.phase = 'reveal'; bij();
  }
  function hulp(k) {
    if (G.phase !== 'q' || bezig() || G.sel != null || !G.lives[k]) return; if (k === 'ff' && G.dubbel || k === 'dubbel' && G.q.opts.includes(null)) return;   /* samen zou je het antwoord altijd goed hebben */
    if (k === 'ff') kiesHalve(); G.lives[k] = false; G.flits = k; bij(); na(M.flitsSeconds, () => {
      G.flits = null; if (k === 'pas') trek(true); if (k === 'dubbel') G.dubbel = true; if (k === 'ff') halveer();
      if (k === 'publiek') { const v = G.vote = { open: true, n: publiek(G.q, G.level), end: Date.now() + M.publiekSeconds * 1000 }; na(M.publiekSeconds, () => { if (G.vote === v) { v.open = false; bij(); } }); } bij();
    });
  }
  function door() { if (G.phase !== 'reveal') return; G.level++; trek(); G.level === N - 1 ? toon('laatste') : bij(); }
  function einde(how) { G.flits = G.show = null; G.op = G.riser = false; G.tEnd = null; G.how = how; G.score = how === 'fout' || how === 'tijd' ? 0 : verdiend(G.right); if (how === 'win') G.level = N - 1; G.phase = 'end'; bij(); klaar?.({ score: G.score, goed: G.right, tijd: Math.round(G.tijd / 100) / 10, how }); }
  const stop = () => { if (G.right && (G.phase === 'reveal' || G.phase === 'q' && !bezig() && G.sel == null)) einde('stop'); };
  /* verder na het verversen van de pagina */
  function verder() { const f = G.flits; Object.assign(G, { show: null, flits: null, riser: false, mis: false, tEnd: null }); if (G.vote) G.vote.open = false; if (f) G.lives[f] = true; bij(); }
  /* de host is weggegaan */
  function alleen() { if (!metHost) return; metHost = false; G.pauze = false; if (G.op) { G.op = false; G.tLeft = M.extraSeconds * 1000; } bij(); }
  return { start, verder, alleen, kies, onthul: () => onthul(), hulp, door, stop, naShow, extra() { if (G.op) { G.op = false; G.tLeft = M.extraSeconds * 1000; bij(); } }, om() { if (G.op) einde(G.sel != null ? 'fout' : 'tijd'); }, pauze() { if (G.phase === 'q') { G.pauze = !G.pauze; bij(); } }, beeld, get G() { return G; }, weg() { dood = true; clearInterval(tik); wachten.forEach(clearTimeout); } };
}
