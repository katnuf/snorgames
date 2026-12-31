// WIE WIL EEN MILLIE op snorgames.nl. Alleen, of met vrienden in een kamer: één speelt, de rest kijkt mee, en als jullie willen is een vriend de host.
// Wie speelt, draait de regels (potje.js) op zijn eigen telefoon en stuurt het beeld S naar de kamer. Alles wat je ziet, tekent teken.js.
import { MILLIE as M } from './config.js?v=1';
import { maakPotje } from './potje.js?v=1';
import { $, nl, LET, N, maak, gezicht, teken, geluid, vergeet, start3d, wekGeluid, zetStil, stil, meld } from './teken.js?v=1';
const proef = window.PROEF || new URLSearchParams(location.search).has('proef');

export default async function () {
  const samen = await import(proef ? './proef.js?v=1' : '../../js/samen.js?v=1'), kast = { get: k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch { } } };
  let P = null, S = null, rol = 'speler', K = null, k = null, nu = 0, zeker = false, laatste = null, scherm = 'laden', terugNaar = 'start', wakker = null;
  start3d(); const ik = await samen.begin();

  /* ---------- schermen ---------- */
  function toon(x) { if (x && ['start', 'kamer', 'einde'].includes(x)) terugNaar = x; scherm = x; for (const s of document.querySelectorAll('.scherm')) s.hidden = s.id !== 's-' + x; $('stage').classList.toggle('dicht', !!x); $('menuK').hidden = !!x; if (x) $('s-' + x).scrollTop = 0; }
  const fout = (id, t) => { $(id).textContent = t || ''; $(id).hidden = !t; };
  const leeg = () => teken({ phase: 'intro', level: 0, right: 0, lives: { ff: true, publiek: true, dubbel: true, pas: true } }, 'kijk');
  async function waak() { try { wakker ||= await navigator.wakeLock?.request('screen'); wakker?.addEventListener('release', () => { wakker = null; }); } catch { } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && P) waak(); });
  async function deel(titel, tekst, url) { try { if (navigator.share) return await navigator.share({ title: titel, text: tekst, url }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); meld('De link is gekopieerd. Plak hem in een appje.'); } catch { meld(url); } }
  const duur = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function naarStart() { P?.weg(); P = null; S = null; vergeet(); leeg(); const r = samen.mijnRecord(M.spel); $('record').hidden = !r; $('record').textContent = r ? `Jouw record: ${nl(r.score)} snorren` : ''; const oud = kast.get('millie.potje'); $('kVerder').hidden = !(oud?.uid === ik.uid && !oud.kamer && Date.now() - oud.op < 36e5); $('kAlleen').classList.toggle('licht', !$('kVerder').hidden); $('kAlleen').textContent = $('kVerder').hidden ? 'Alleen spelen' : 'Nieuw potje'; toon('start'); }

  /* ---------- het beeld ---------- */
  const inKamer = () => !!K, host = () => k?.host && k.leden[k.host] ? { uid: k.host, ...k.leden[k.host] } : null;
  const mensen = () => { const L = k ? Object.entries(k.leden).map(([uid, l]) => ({ uid, ...l })).sort((a, b) => a.op - b.op) : [ik]; return { speler: L.find(l => l.uid === (k ? k.speler : ik.uid)) || { naam: S?.naam }, host: host(), kijkers: L.filter(l => k && l.uid !== k.speler && l.uid !== k.host) }; };
  /* de knoppen onderin, per rol */
  function knoppen(S) {
    const h = host()?.naam, wie = S.naam; if (S.phase === 'end' || S.phase === 'intro' || S.show || S.flits || S.riser || S.mis || S.vote?.open) return {};
    if (rol === 'speler') {
      if (zeker && S.right) return { tekst: `Stoppen met ${nl(M.ladder[S.right - 1])} snorren?`, lijst: [['Ja, ik stop', () => { zeker = false; P.stop(); }], ['Nee, ik ga door', () => { zeker = false; doe(); }, 'licht']] };
      if (S.op) return { tekst: `De tijd is om! ${h} beslist.` };
      if (S.phase === 'reveal') return { lijst: [[`Volgende vraag|voor ${nl(M.ladder[S.level + 1])}`, () => P.door()], [`Stoppen|met ${nl(M.ladder[S.right - 1])}`, () => { zeker = true; doe(); }, 'licht']] };
      if (S.sel != null) return h ? { tekst: `${h} laat zien of het goed is`, lijst: [['Toch niet', () => P.kies(null), 'licht smal']] } : { lijst: [['Definitief!', () => P.onthul()], ['Toch niet', () => P.kies(null), 'licht']] };
      return {};
    }
    if (rol === 'host') {
      const a = x => () => K.actie(nu, { k: x, nr: S.nr });
      if (S.op) return { tekst: 'De tijd is om!', lijst: [[`${M.extraSeconds} seconden extra`, a('extra')], ['Stop het potje', a('om'), 'licht']] };
      if (S.phase === 'reveal') return { tekst: `${wie} mag kiezen: door of stoppen`, lijst: [['Volgende vraag', a('door')]] };
      if (S.sel != null) return { tekst: `${wie} kiest ${LET[S.sel]}`, lijst: [['Laat antwoord zien', a('toon')]] };
      return { tekst: 'Lees de vraag voor', lijst: [[S.pauze ? 'Klok weer aan' : 'Klok op pauze', a('pauze'), 'licht']] };
    }
    return { tekst: S.op ? 'De tijd is om!' : S.phase === 'reveal' ? `${wie} kiest: door of stoppen?` : S.sel != null ? `${wie} kiest ${LET[S.sel]}` : `${wie} denkt na…` };
  }
  function doe() { if (S) teken(S, rol, { ...mensen(), knoppen }); }
  let eindT; function beeld(s) {
    const eerst = !S || S.phase !== 'end'; if (s.sel != null || s.phase !== S?.phase || s.nr !== S?.nr) zeker = false; S = s; geluid(s); doe();
    if (s.phase === 'end' && eerst) { clearTimeout(eindT); eindT = setTimeout(() => { if (S?.phase === 'end') einde(); }, s.how === 'win' ? 8400 : s.how === 'stop' ? 3600 : 3300); }
  }

  /* ---------- zelf spelen ---------- */
  function speel(oud) {
    P?.weg(); clearTimeout(eindT); vergeet(); S = null; zeker = false; laatste = null; rol = 'speler'; toon(null); waak(); const mijn = nu, solo = !K;
    P = maakPotje({ naam: ik.naam, metHost: !!host(), oud, wijzig: (s, G) => { if (solo) kast.set('millie.potje', s.phase === 'end' ? null : { uid: ik.uid, op: Date.now(), G }); else { kast.set('millie.potje', s.phase === 'end' ? null : { uid: ik.uid, op: Date.now(), G, kamer: K?.code, nr: mijn }); K?.zetStand(mijn, { ...s, at: Date.now() }); } beeld(s); },
      klaar: async u => { laatste = { ...u, nieuw: false }; if (!solo) K?.uitslag(u); laatste.nieuw = await samen.zetRecord(M.spel, u).catch(() => false); } });
    oud ? P.verder() : P.start();
  }

  /* ---------- na afloop ---------- */
  const plek = (L, klas = '') => L.map((p, i) => { const li = maak('li', (p.uid === ik.uid ? 'ik ' : '') + klas), t = maak('span', 'nm'); t.append(maak('b', '', p.uid === ik.uid ? p.naam + ' (jij)' : p.naam)); if (p.sub) t.append(maak('small', '', p.sub)); li.append(maak('i', '', i + 1), gezicht(p), t, maak('strong', '', nl(p.score || 0))); return li; });
  const beste = (a, b) => b.score - a.score || (a.tijd || 0) - (b.tijd || 0);
  async function rang(el, max = 10) {
    const mij = { ...ik, ...(samen.mijnRecord(M.spel) || { score: 0 }) }, V = (await samen.vrienden().catch(() => [])).map(v => ({ ...v, ...(v.records?.[M.spel] || { score: 0 }) })), L = [mij, ...V].map(p => ({ ...p, sub: p.score ? `${p.goed} van ${N} goed in ${duur(p.tijd || 0)}` : 'Nog geen record' })).sort(beste); el.replaceChildren(...plek(L.slice(0, max))); return V.length;
  }
  async function einde() {
    const s = S, ikke = rol === 'speler', u = laatste; toon('einde'); const wie = ikke ? 'Je' : s.naam, hadden = ikke ? 'hebt' : 'heeft';
    $('eindT').textContent = s.how === 'win' ? (ikke ? 'Je bent millionair!' : s.naam + ' is millionair!') : ikke && u?.nieuw ? 'Nieuw record!' : s.how === 'stop' ? 'Slim gestopt!' : s.score ? 'Goed gespeeld!' : 'Volgende keer beter!'; $('eindB').textContent = nl(s.score) + ' snorren'; $('eindZ').textContent = s.score || !s.right ? `${wie} ${hadden} ${s.right} van de ${N} vragen goed.` : `${wie} had al ${nl(M.ladder[s.right - 1])}, maar wie niet op tijd stopt is alles kwijt.`;
    if (inKamer()) kamerEinde(); else { $('eindL').textContent = 'Jij en je vrienden'; $('eindK').hidden = true; $('kNog').hidden = false; $('kNog').textContent = 'Nog een keer'; $('kNog').onclick = () => { wekGeluid(); speel(); }; $('kEindA').textContent = 'Vrienden erbij'; $('kEindA').onclick = lijst; $('kEindB').textContent = 'Klaar'; $('kEindB').onclick = naarStart; $('kEindA').hidden = !samen.kan(); $('eindR').replaceChildren(); const n = await rang($('eindR'), 5); if (!n && samen.kan() && scherm === 'einde') $('eindL').textContent = 'Jouw record'; }
  }
  async function lijst() { toon('lijst'); $('vriendV').hidden = !samen.kan(); $('mijnC').textContent = samen.mijnCode(); $('lijstT').textContent = 'Even kijken…'; $('rang').replaceChildren(); const n = await rang($('rang'), 20); $('lijstT').textContent = n ? 'Jij en je vrienden, met jullie beste potje.' : 'Hier komen jij en je vrienden te staan, met jullie beste potje.'; }

  /* ---------- een kamer met vrienden ---------- */
  const baas = () => k?.baas === ik.uid;
  async function openKamer(code) {
    fout('foutS', ''); wekGeluid(); try { code ||= await samen.maakKamer(M.spel); K = await samen.kamer(code, M.spel); } catch (e) { K = null; toon('samen'); fout('foutS', /[.?]$/.test(e.message) ? e.message : 'Dat lukte niet. Check je internet en probeer het opnieuw.'); console.warn(e); return; }
    nu = -1; k = null; if (!proef) history.replaceState(null, '', '?kamer=' + K.code); stand = null; K.op(n => { kamerBij(n); standBij(); }); K.opStand(x => { stand = x; standBij(); });
    K.opActie(x => { if (!P || rol !== 'speler' || x.potje !== nu || x.van !== k?.host || x.d.nr !== P.G?.nr) return; ({ toon: P.onthul, door: P.door, extra: P.extra, om: P.om, pauze: P.pauze })[x.d.k]?.(); });
  }
  /* het beeld van wie speelt. Kom je halverwege binnen, dan is het al even oud: tel dat van de klok af */
  let stand = null; function standBij() {
    const x = stand; if (!x || !k || x.potje !== nu || x.van !== k.speler || rol === 'speler') return; stand = null; const s = x.d, oud = Date.now() - (s.at || 0); if (oud > 1500 && oud < 18e4) { if (s.timer?.run) s.timer.left = Math.max(0, s.timer.left - oud); if (s.show && (s.show.left -= oud) <= 0) delete s.show; }
    if (scherm && !['einde', 'uitleg'].includes(scherm)) toon(null); beeld(s);
  }
  function dicht(t) { K?.stop(); K = k = null; if (!proef) history.replaceState(null, '', location.pathname); naarStart(); if (t) meld(t); }
  async function verlaat() { const x = K, b = baas(); K = null; P?.weg(); P = null; await x?.weg(b); dicht(); }
  function kamerBij(n) {
    if (!K) return; if (!n) return dicht('De kamer is gesloten.'); if (!n.leden[ik.uid]) return dicht('Je bent uit de kamer gehaald.'); k = n;
    if (n.fase === 'wacht') { if (P || S) { P?.weg(); P = null; S = null; clearTimeout(eindT); vergeet(); leeg(); } nu = -1; if (scherm !== 'uitleg') toon('kamer'); return tekenKamer(); }
    const nr = n.potje; if (nr !== nu) { P?.weg(); P = null; S = null; clearTimeout(eindT); vergeet(); nu = nr; rol = n.speler === ik.uid ? 'speler' : n.host === ik.uid ? 'host' : 'kijk'; if (rol === 'speler') { const o = kast.get('millie.potje'); return speel(o?.kamer === K.code && o.nr === nr && o.uid === ik.uid ? o.G : null); } leeg(); toon('kamer'); return tekenKamer(); }
    if (rol === 'speler' && !host()) P?.alleen();   /* de host is weg: dan beslis je zelf */
    if (scherm === 'einde') kamerEinde(); else if (scherm === 'kamer') tekenKamer(); else doe();
  }
  const leden = () => Object.entries(k.leden).map(([uid, l]) => ({ uid, ...l })).sort((a, b) => a.op - b.op);
  /* om de beurt: na een potje is de volgende aan zet. De host blijft host */
  const volgende = () => { const L = leden().filter(l => l.uid !== k.host); const i = L.findIndex(l => l.uid === k.speler); return L[(i + 1) % L.length] || leden()[0]; };
  const start = speler => { wekGeluid(); K.zet({ fase: 'spel', speler, potje: k.potje + 1, ...(k.host === speler ? { host: null } : {}) }).catch(e => { console.warn(e); meld('Starten lukte niet. Probeer het opnieuw.'); }); };
  function tekenKamer() {
    const b = baas(), L = leden(), sp = k.leden[k.speler], bezig = k.fase === 'spel'; $('codeT').textContent = K.code; $('rolT').textContent = b ? 'Kies wie er speelt. Wil je een host? Tik bij iemand op Host.' : 'De maker van de kamer kiest wie er speelt en wie de host is.';
    $('leden').replaceChildren(...L.map(l => {
      const li = maak('li', l.uid === ik.uid ? 'ik' : ''), nm = maak('span', 'nm'), r = maak('span', 'rollen'); nm.append(maak('b', '', l.uid === ik.uid ? l.naam + ' (jij)' : l.naam)); const zet = v => K.zet(v).catch(e => { console.warn(e); meld('Dat lukte niet. Probeer het opnieuw.'); });
      for (const [t, aan, v] of [['Speelt', k.speler === l.uid, { speler: l.uid, ...(k.host === l.uid ? { host: null } : {}) }], ['Host', k.host === l.uid, k.host === l.uid ? { host: null } : { host: l.uid, ...(k.speler === l.uid ? { speler: L.find(x => x.uid !== l.uid)?.uid || l.uid } : {}) }]]) {
        if (!b) { if (aan) r.append(maak('em', t === 'Host' ? 'ho' : 'sp', t)); continue; } const x = maak('button', 'rol ' + (t === 'Host' ? 'ho' : 'sp'), t); x.type = 'button'; x.setAttribute('aria-pressed', aan); x.disabled = bezig || t === 'Host' && L.length < 2; x.onclick = () => zet(v); r.append(x);
      }
      if (b && l.uid !== ik.uid) { const x = maak('button', 'eruit', '×'); x.type = 'button'; x.setAttribute('aria-label', l.naam + ' uit de kamer halen'); x.onclick = () => K.haalWeg(l.uid).then(() => { if (k.speler === l.uid || k.host === l.uid) K.zet({ fase: 'wacht', ...(k.speler === l.uid ? { speler: ik.uid } : {}), ...(k.host === l.uid || k.host === ik.uid && k.speler === l.uid ? { host: null } : {}) }); }).catch(console.warn); r.append(x); }
      li.append(gezicht(l), nm, r); return li;
    }));
    $('kGo').hidden = !b || bezig; $('kGo').disabled = !sp; $('kGo').textContent = k.speler === ik.uid ? 'Start, ik speel' : `Start, ${sp?.naam || '…'} speelt`; $('kGo').onclick = () => start(k.speler);
    $('kamerT').textContent = bezig ? `${sp?.naam || 'De speler'} begint zo…` : b ? (L.length < 2 ? 'Stuur de link naar je vrienden, dan komen ze hier binnen.' : '') : `${k.leden[k.baas]?.naam || 'De maker'} start het spel.`; $('kamerT').hidden = !$('kamerT').textContent;
  }
  function kamerEinde() {
    const U = Object.entries(k.uitslag || {}).map(([uid, u]) => ({ uid, foto: k.leden[uid]?.foto, ...u, sub: '' })).sort(beste), b = baas(), v = volgende(); $('eindL').textContent = 'Deze kamer'; $('eindR').replaceChildren(...plek(U));
    $('kNog').hidden = !b; $('kNog').textContent = v.uid === ik.uid ? (leden().length > 1 ? 'Nu ben jij' : 'Nog een keer') : `Nu ${v.naam}`; $('kNog').onclick = () => start(v.uid); $('eindK').hidden = b; $('eindK').textContent = `${k.leden[k.baas]?.naam || 'De maker'} kiest wie er nu speelt.`;
    $('kEindA').hidden = !b; $('kEindA').textContent = 'Naar de kamer'; $('kEindA').onclick = () => K.zet({ fase: 'wacht', speler: v.uid }).catch(console.warn); $('kEindB').textContent = 'Stoppen'; $('kEindB').onclick = verlaat;
  }

  /* ---------- knoppen ---------- */
  $('ikke').append(gezicht(ik), maak('b', '', ik.naam)); $('kAlleen').onclick = () => { wekGeluid(); kast.set('millie.potje', null); speel(); }; $('kVerder').onclick = () => { wekGeluid(); speel(kast.get('millie.potje').G); }; $('kLijst').onclick = lijst;
  $('kSamen').onclick = () => { toon('samen'); fout('foutS', samen.kan() ? '' : 'Samen spelen staat nog niet aan. Alleen spelen kan wel.'); $('kMaak').disabled = $('fCode').querySelector('.knop').disabled = !samen.kan(); };
  const uitleg = () => { const r = $('regels'); if (!r.childNodes.length) r.append(...[['11 vragen', `De eerste is goed voor ${nl(M.ladder[0])} snorren, de laatste voor een millie. Je hebt ${M.seconds} seconden per vraag.`], ['Stoppen', 'Weet je het niet? Stop, dan zijn je snorren van jou. Heb je een antwoord fout of is de tijd om, dan ben je alles kwijt.'], ['50-50', 'Twee foute antwoorden vallen weg.'], ['Vraag het publiek', 'Je ziet hoeveel procent van het publiek wat kiest. Meestal hebben ze gelijk, maar niet altijd.'], ['Dubbele kans', 'Is je antwoord fout, dan mag je nog een keer. Kan niet samen met 50-50.'], ['Pas', 'Je krijgt een andere vraag voor hetzelfde bedrag. Hulplijnen die je al had ingezet, gelden ook bij de nieuwe vraag.'], ['Snorren', 'De snorren zijn voor de eer. Het is geen echt geld.']].map(([a, b]) => { const d = maak('div'); d.append(maak('h2', '', a), maak('p', '', b)); return d; })); toon('uitleg'); };
  $('kUitleg').onclick = uitleg; document.querySelectorAll('[data-terug]').forEach(b => { b.onclick = () => { if (S && S.phase !== 'end') toon(null); else if (terugNaar === 'start' && !K) naarStart(); else toon(terugNaar); }; });
  $('kMaak').onclick = async () => { $('kMaak').disabled = true; await openKamer(); $('kMaak').disabled = false; }; $('fCode').onsubmit = e => { e.preventDefault(); openKamer($('codeV').value); };
  $('kDeel').onclick = () => deel('Wie wil een Millie?', `Doe mee met Wie wil een Millie! Kamercode: ${K.code}`, K.link); $('kUit').onclick = verlaat; $('kVriend').onclick = () => deel('Snorgames', `${ik.naam} wil je als vriend op Snorgames`, samen.vriendLink());
  $('fVriend').onsubmit = async e => { e.preventDefault(); const c = $('vriendC').value; if (!c.trim()) return $('vriendC').focus(); try { const v = await samen.vriendErbij(c); $('vriendC').value = ''; meld(`${v.naam} staat in je lijst!`); lijst(); } catch (err) { meld(err.message); } };
  $('opts').onclick = e => { const b = e.target.closest('.opt'); if (b && !b.disabled && P) { zeker = false; P.kies(+b.dataset.i); } }; $('lifes').onclick = e => { const b = e.target.closest('.life'); if (!b || b.disabled || !P) return; if (b.dataset.k === 'stop') { zeker = true; return doe(); } P.hulp(b.dataset.k); };
  /* tik op het beeld om de openingsshow over te slaan */
  $('stage').addEventListener('click', e => { if (P && S?.show?.k === 'start' && !e.target.closest('button') && S.show) P.naShow(); });
  const menu = $('menu'), gel = () => { $('mGeluid').textContent = stil() ? 'Geluid aan' : 'Geluid uit'; }; $('menuK').onclick = () => { gel(); $('mStop').textContent = K ? (baas() ? 'Terug naar de kamer' : 'Kamer verlaten') : 'Stoppen en terug'; $('mDicht').textContent = P ? 'Verder spelen' : 'Verder kijken'; menu.showModal(); };
  $('mGeluid').onclick = () => { zetStil(!stil()); gel(); }; $('mUitleg').onclick = () => { menu.close(); uitleg(); }; $('mDicht').onclick = () => menu.close(); $('mStop').onclick = () => { menu.close(); if (K) baas() ? K.zet({ fase: 'wacht' }).catch(console.warn) : verlaat(); else naarStart(); }; menu.addEventListener('click', e => { if (e.target === menu) menu.close(); });
  addEventListener('keydown', e => { if (menu.open || scherm || !P || e.repeat || e.ctrlKey || e.metaKey) return; if (/^Key[A-D]$/.test(e.code)) P.kies(e.code.charCodeAt(3) - 65); if (e.key === 'Enter' && document.activeElement === document.body) $('keuze').querySelector('.knop')?.click(); });
  addEventListener('pointerdown', wekGeluid, { capture: true });

  if (proef) document.querySelector('#s-start a.rond').hidden = true;
  naarStart(); const code = new URLSearchParams(location.search).get('kamer'); if (code && !proef) { toon('laden'); $('ladenT').textContent = 'De kamer zoeken…'; if (samen.kan()) await openKamer(code); else { $('kSamen').click(); } }
  window.millie = { get P() { return P; }, get S() { return S; }, get K() { return K; }, get k() { return k; } };
}
