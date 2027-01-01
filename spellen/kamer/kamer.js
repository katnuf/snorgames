// PRIVÉKAMER. Alleen de beheerder kan een kamer maken en starten. Wie de link heeft, logt in, maakt verplicht een foto en wacht tot de beheerder hem binnenlaat.
// Het slot zit in firestore.rules bij `prive` en `sleutels`. Wat er in de kamer gebeurt staat versleuteld in inhoud.bin; de sleutel staat in de database en is alleen te lezen door de beheerder en wie binnen is.
import { begin } from '../../js/samen.js?v=1';
import { vraagFoto } from './foto.js?v=1';
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/', VERSIE = 2, MAX = 3, LET = 'BCDFGHJKLMNPQRSTVWXZ';
const BEHEERDERS = ['iX6LVF4b3OOz2eioBEbu8fccQDk1'];      // zelfde nummer als in js/account.js; het echte slot zit in firestore.rules
const el = document.getElementById('spel');
let F, db, ik;
const R = (...p) => F.doc(db, 'prive', ...p), nieuweCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), x => LET[x % LET.length]).join('');
const netjes = c => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);

function scherm(kop, tekst, ...knoppen) {
  el.innerHTML = '<section class="poort"><div class="blad"><h2></h2><p role="status"></p><div class="duo"></div></div></section>'; el.querySelector('h2').textContent = kop; el.querySelector('p').textContent = tekst;
  for (const [t, f, k = 'knop'] of knoppen) { const b = document.createElement('button'); b.type = 'button'; b.className = k; b.textContent = t; b.onclick = async () => { b.disabled = true; try { await f(); } catch (e) { console.error(e); el.querySelector('p').textContent = 'Dat lukte niet. Check je internet en probeer het opnieuw.'; b.disabled = false; } }; el.querySelector('.duo').append(b); }
}
const naarSite = ['Naar snorgames.nl', () => location.assign('/#start'), 'knop licht'];

/* ---------- het slot van inhoud.bin ---------- */
const uit64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function openInhoud(sleutel) {
  const k = await crypto.subtle.importKey('raw', uit64(sleutel), 'AES-GCM', false, ['decrypt']), b = new Uint8Array(await (await fetch('inhoud.bin?v=' + VERSIE)).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12))));
}
const laadModule = t => { const u = URL.createObjectURL(new Blob([t], { type: 'text/javascript' })); return import(u).finally(() => URL.revokeObjectURL(u)); };

/* ---------- de verbinding die het spel gebruikt ---------- */
function verbind(code, baas) {
  const L = [], stops = [], net = { ik: ik.uid, baas, code, link: location.origin + location.pathname + '?k=' + code, k: { mensen: {}, binnen: [], staat: null, zetten: {}, dicht: false } }, k = net.k; let klaar, wacht = new Set(['kamer', 'mensen', 'staat', 'zetten']);
  const gereed = new Promise(r => { klaar = r; }), sein = n => { if (wacht) { wacht.delete(n); if (wacht.size) return; wacht = null; klaar(); } L.forEach(f => f()); };
  const dicht = () => { if (k.dicht) return; k.dicht = true; stops.forEach(f => f()); if (wacht) { wacht = null; klaar(); } L.forEach(f => f()); };
  const volg = (r, f) => stops.push(F.onSnapshot(r, f, e => { console.warn('Kamer:', e.code); if (e.code === 'permission-denied') dicht(); }));
  const lees = d => { try { return JSON.parse(d); } catch { return null; } }, alles = s => { const o = {}; s.forEach(d => { o[d.id] = d.data(); }); return o; };
  volg(R(code), d => { if (!d.exists()) { if (!d.metadata?.fromCache) dicht(); return; } k.binnen = d.data().binnen; if (!baas && !k.binnen.includes(ik.uid)) return dicht(); sein('kamer'); });
  volg(F.collection(db, 'prive', code, 'mensen'), s => { k.mensen = alles(s); sein('mensen'); });
  volg(R(code, 'spel', 'staat'), d => { k.staat = d.exists() ? lees(d.data().d) : null; sein('staat'); });
  volg(F.collection(db, 'prive', code, 'zetten'), s => { k.zetten = Object.fromEntries(Object.entries(alles(s)).map(([u, v]) => [u, lees(v.d)])); sein('zetten'); });
  /* schrijven gaat om de beurt: komt er ondertussen iets nieuws, dan telt alleen het nieuwste */
  const schrijver = r => { let bezig = false, straks = null; const werk = async v => { if (bezig) { straks = v; return; } bezig = true; for (let i = 0; i < 3; i++) try { await F.setDoc(r, { d: JSON.stringify(v) }); break; } catch (e) { console.warn('Zenden:', e.code || e.message); if (e.code === 'permission-denied') break; await new Promise(q => setTimeout(q, 500)); } bezig = false; if (straks) { const x = straks; straks = null; werk(x); } }; return werk; };
  const staat = schrijver(R(code, 'spel', 'staat')), zet = schrijver(R(code, 'zetten', ik.uid)), mis = e => console.warn('Kamer:', e.code || e.message);
  return Object.assign(net, {
    gereed, op: f => L.push(f), zetStaat: s => staat(s), zet,
    laatBinnen: u => F.updateDoc(R(code), { binnen: [...new Set([...k.binnen, u])].slice(0, MAX) }).catch(mis),
    haalWeg: u => Promise.all([F.updateDoc(R(code), { binnen: k.binnen.filter(x => x !== u) }), F.deleteDoc(R(code, 'mensen', u))]).catch(mis),
    meedoen: async foto => { await F.setDoc(R(code, 'mensen', ik.uid), { naam: ik.naam, foto, tijd: F.serverTimestamp() }); await net.laatBinnen(ik.uid); },
    sluit: async () => { dicht(); await ruimOp(code).catch(mis); }, weg: async () => { stops.forEach(f => f()); await F.deleteDoc(R(code, 'mensen', ik.uid)).catch(mis); location.assign('/#start'); }
  });
}
/* alles van een kamer weg, ook de foto's */
async function ruimOp(code) {
  for (const deel of ['mensen', 'zetten', 'spel']) await Promise.all((await F.getDocs(F.collection(db, 'prive', code, deel))).docs.map(d => F.deleteDoc(R(code, deel, d.id))));
  await F.deleteDoc(R(code));
}

async function naarBinnen(code, baas, sleutel) {
  scherm('Even geduld', 'De kamer gaat open…'); sleutel ||= (await F.getDoc(R(code, 'spel', 'sleutel'))).data().w;
  const net = verbind(code, baas), [i, T] = await Promise.all([openInhoud(sleutel), import('../wie-wil-een-millie/drie/three.js?v=1'), net.gereed]), [wereld, spel] = await Promise.all([laadModule(i.wereld), laadModule(i.spel)]);
  const st = document.createElement('style'); st.textContent = i.css; document.head.append(st); spel.start({ T, wereld, net, vraagFoto, el });
}

/* ---------- de beheerder ---------- */
async function beheer(code) {
  const S = F.doc(db, 'sleutels', 'kamer'); let w;
  try { const nieuw = sessionStorage.getItem('kamerSleutel'); if (nieuw) { await openInhoud(nieuw); await F.setDoc(S, { w: nieuw }); sessionStorage.removeItem('kamerSleutel'); } w = (await F.getDoc(S)).data()?.w; }
  catch (e) { console.warn(e); return e.code === 'permission-denied' ? scherm('De regels staan nog niet in Firebase', 'Plak de nieuwe regels bij Firestore Database, Regels, en klik op Publiceren. Open daarna deze pagina opnieuw.') : scherm('De sleutel past niet', 'Open de link met de sleutel nog een keer.'); }
  if (!w) return scherm('Nog één ding', 'Open één keer de link met de sleutel. Daarna onthoudt de database hem.');
  const oud = (await F.getDocs(F.collection(db, 'prive'))).docs.filter(d => d.data().baas === ik.uid).map(d => d.id), open = async c => { history.replaceState(null, '', '?k=' + c); await naarBinnen(c, true, w); };
  if (code && oud.includes(code)) return open(code);
  const maak = async () => { for (const c of oud) await ruimOp(c); const c = nieuweCode(); await F.setDoc(R(c), { baas: ik.uid, binnen: [], tijd: F.serverTimestamp() }); await F.setDoc(R(c, 'spel', 'sleutel'), { w }); await F.setDoc(R(c, 'spel', 'staat'), { d: JSON.stringify({ f: 'lobby', b: 0 }) }); await open(c); };
  if (oud.length) scherm('Privékamer', 'Er staat nog een kamer open. Maak je een nieuwe, dan verdwijnt de oude met alle foto’s.', ['Nieuwe kamer', maak], ['Verder in ' + oud[0], () => open(oud[0]), 'knop licht']); else scherm('Privékamer', 'Alleen jij kunt een kamer maken en starten.', ['Maak een kamer', maak]);
}

/* ---------- een speler ---------- */
async function speler(code) {
  if (code.length !== 6) return scherm('Hier heb je een link voor nodig', 'Vraag de host om de link van de kamer.', naarSite);
  let d; try { d = await F.getDoc(R(code)); } catch (e) { if (e.code !== 'permission-denied') throw e; } if (!d?.exists()) return scherm('Deze kamer is dicht', 'Vraag de host om een nieuwe link.', naarSite);
  if (d.data().binnen.includes(ik.uid)) return naarBinnen(code, false);
  if (d.data().binnen.length >= MAX) return scherm('De kamer is vol', 'Er doen al drie mensen mee.', naarSite);
  const plek = R(code, 'mensen', ik.uid), foto = await vraagFoto(el, { kop: 'Eerst een foto van je hoofd', tekst: 'Zonder foto kun je niet meedoen. Hij komt op een 3D-poppetje dat iedereen in de kamer ziet, en wie verliest danst ermee. Hij gaat weg als de kamer sluit.' });
  await F.setDoc(plek, { naam: ik.naam, foto, tijd: F.serverTimestamp() }); scherm('Bijna binnen', 'De host ziet je foto en laat je zo binnen.', ['Toch niet', async () => { stop(); await F.deleteDoc(plek); location.assign('/#start'); }, 'tekst']);
  let af = false, stopA = () => { }, stopB = () => { }; const stop = () => { af = true; stopA(); stopB(); };
  const mis = e => { console.warn('Kamer:', e.code); if (!af) { stop(); scherm('Deze kamer is dicht', 'Vraag de host om een nieuwe link.', naarSite); } };
  stopA = F.onSnapshot(R(code), s => { if (af) return; if (!s.exists()) { if (s.metadata?.fromCache) return; stop(); scherm('Deze kamer is dicht', 'Je foto is weg.', naarSite); } else if (s.data().binnen.includes(ik.uid)) { stop(); naarBinnen(code, false).catch(e => { console.error(e); scherm('Laden lukt niet', 'Check je internet en ververs de pagina.'); }); } }, mis);
  stopB = F.onSnapshot(plek, s => { if (af || s.exists() || s.metadata?.fromCache) return; setTimeout(() => { if (!af) { stop(); scherm('Je mag er niet in', 'De host heeft je niet binnengelaten. Je foto is weg.', naarSite); } }, 800); }, mis);
}

export default async function () {
  const m = /^#s=([\w-]{43})$/.exec(location.hash); if (m) { try { sessionStorage.setItem('kamerSleutel', m[1]); } catch { } history.replaceState(null, '', location.pathname + location.search); }
  ik = await begin(); const [app, f] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-firestore.js')]); F = f; db = F.getFirestore(app.getApp());
  const code = netjes(new URLSearchParams(location.search).get('k')); await (BEHEERDERS.includes(ik.uid) ? beheer(code) : speler(code));
}
