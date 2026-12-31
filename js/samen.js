// SAMEN SPELEN op snorgames.nl. Voor elk spel hetzelfde: wie ben ik, mijn vrienden, records en kamers. Uitleg staat in README.md.
// De regels van de database staan in firestore.rules. Zijn die nog niet bijgewerkt, dan blijft alleen spelen gewoon werken (kan() is dan false).
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/', LET = 'BCDFGHJKLMNPQRSTVWXZ';
let F, db, auth, ik = null, kaart = null, magSamen = false;
const kast = { lees: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, zet: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const maakCode = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => LET[x % LET.length]).join('');
const paar = (a, b) => a < b ? a + '_' + b : b + '_' + a, ref = (...p) => F.doc(db, ...p);
export const netjes = c => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
export const beter = (a, b) => !b || a.score > b.score || a.score === b.score && (a.tijd || 0) < (b.tijd || 0);

/* een klein fotootje (96 bij 96), zodat het in een kamer past */
async function klein(foto) {
  if (!foto) return ''; try { const i = new Image(); i.src = foto; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 96; const s = Math.min(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) / 2, s, s, 0, 0, 96, 96); const u = c.toDataURL('image/jpeg', .72); return u.length < 14000 ? u : ''; } catch { return ''; }
}

/* Wie speelt er? Nog niet ingelogd of je profiel is nog niet af: dan eerst naar de site, en daarna vanzelf terug naar dit spel */
export async function begin() {
  if (ik && auth.currentUser?.uid === ik.uid) return ik; ik = kaart = null; magSamen = false; const [app, A, f, cfg] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'), import('./firebase-config.js?v=1')]); F = f;
  const a = app.initializeApp(cfg.firebaseConfig); auth = A.getAuth(a); db = F.getFirestore(a); await auth.authStateReady();
  const weg = naar => { try { sessionStorage.setItem('snorNa', location.pathname + location.search); } catch { } location.replace('/#' + naar); return new Promise(() => { }); }, u = auth.currentUser;
  if (!u) return weg('inloggen'); if (!u.emailVerified) return weg('bevestig-je-account');
  const p = await F.getDoc(ref('spelers', u.uid)); if (!p.exists()) return weg('profiel');
  ik = { uid: u.uid, naam: String(p.data().gebruikersnaam || p.data().voornaam).slice(0, 20), foto: await klein(p.data().foto) };
  try { await mijnKaart(); magSamen = true; } catch (e) { console.warn('Samen spelen staat nog uit:', e.code || e.message); }
  return ik;
}
export const kan = () => magSamen;

/* ---------- mijn kaart: wat vrienden van mij zien (gebruikersnaam, fotootje en records) ---------- */
async function mijnKaart() {
  const s = await F.getDoc(ref('kaarten', ik.uid)); kaart = s.exists() ? s.data() : null;
  if (!kaart?.code) { let c; for (let i = 0; i < 4 && !c; i++) { const x = maakCode(7); try { await F.setDoc(ref('codes', x), { uid: ik.uid }); c = x; } catch (e) { if (i === 3) throw e; } } kaart = { ...kaart, code: c, records: kaart?.records || {} }; await bewaar(); }
  else if (kaart.naam !== ik.naam || (kaart.foto || '') !== ik.foto) await bewaar();
}
async function bewaar() { kaart = { naam: ik.naam, foto: ik.foto, code: kaart.code, records: kaart.records || {} }; await F.setDoc(ref('kaarten', ik.uid), { ...kaart, bijgewerkt: F.serverTimestamp() }); }

/* ---------- records ---------- */
const sleutel = spel => 'snor.record.' + spel + '.' + ik.uid;
export function mijnRecord(spel) { const a = kast.lees(sleutel(spel)), b = kaart?.records?.[spel]; return a && b ? beter(a, b) ? a : b : a || b || null; }
/* geeft true terug als dit je nieuwe record is. r = { score, goed, tijd } */
export async function zetRecord(spel, r) {
  const oud = mijnRecord(spel), nieuw = r.score > 0 && beter(r, oud); if (nieuw) kast.zet(sleutel(spel), r); const best = nieuw ? r : oud;
  if (magSamen && best && beter(best, kaart.records?.[spel])) { kaart.records = { ...kaart.records, [spel]: { score: best.score, goed: best.goed || 0, tijd: best.tijd || 0 } }; bewaar().catch(e => console.warn('Record bewaren:', e.code || e.message)); } return nieuw;
}

/* ---------- vrienden: wie jouw link of code gebruikt, is meteen je vriend ---------- */
export async function vrienden() {
  if (!magSamen) return []; const L = await F.getDocs(F.query(F.collection(db, 'vrienden'), F.where('leden', 'array-contains', ik.uid))), u = L.docs.map(d => d.data().leden.find(x => x !== ik.uid));
  return (await Promise.all(u.map(async id => { try { const s = await F.getDoc(ref('kaarten', id)); return s.exists() ? { uid: id, naam: s.data().naam, foto: s.data().foto, records: s.data().records || {} } : null; } catch { return null; } }))).filter(Boolean).sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
}
export const mijnCode = () => kaart?.code || '', vriendLink = () => 'https://snorgames.nl/#vriend-' + mijnCode();
/* geeft de vriend terug, of gooit een fout met een zin die je kunt laten zien */
export async function vriendErbij(code) {
  code = netjes(code); if (!magSamen) throw Error('Vrienden toevoegen kan nu even niet.'); if (code.length !== 7) throw Error('Een vriendcode heeft 7 letters.'); const c = await F.getDoc(ref('codes', code)); if (!c.exists()) throw Error('Deze code bestaat niet. Klopt hij?');
  const id = c.data().uid; if (id === ik.uid) throw Error('Dit is je eigen code. Stuur hem naar een vriend.'); try { await F.setDoc(ref('vrienden', paar(ik.uid, id)), { leden: [ik.uid, id].sort(), code }); } catch (e) { if (e.code !== 'permission-denied') throw Error('Dat lukte niet. Check je internet en probeer het opnieuw.'); }   /* geweigerd = jullie zijn al vrienden */
  const s = await F.getDoc(ref('kaarten', id)); return { uid: id, naam: s.data()?.naam || 'Je vriend' };
}
export const vriendWeg = id => F.deleteDoc(ref('vrienden', paar(ik.uid, id)));

/* ---------- kamers: samen op afstand of op de bank, ieder op zijn eigen telefoon ---------- */
const ikHier = () => ({ naam: ik.naam, foto: ik.foto, op: Date.now() });
export async function maakKamer(spel) {
  if (!magSamen) throw Error('Samen spelen kan nu even niet.');
  for (let i = 0; ; i++) { const code = maakCode(5); try { await F.setDoc(ref('kamers', code), { spel, baas: ik.uid, speler: ik.uid, host: null, fase: 'wacht', potje: 0, leden: { [ik.uid]: ikHier() }, uitslag: {}, op: F.serverTimestamp() }); return code; } catch (e) { if (i > 3) throw Error('Een kamer maken lukte niet. Probeer het opnieuw.'); } }
}
export async function kamer(code, spel) {
  code = netjes(code); if (!magSamen) throw Error('Samen spelen kan nu even niet.'); if (code.length !== 5) throw Error('Een kamercode heeft 5 letters.'); const R = ref('kamers', code), s = await F.getDoc(R); if (!s.exists() || s.data().spel !== spel) throw Error('Deze kamer bestaat niet (meer). Klopt de code?');
  if (!s.data().leden[ik.uid]) { if (Object.keys(s.data().leden).length >= 12) throw Error('Deze kamer zit vol.'); await F.updateDoc(R, { ['leden.' + ik.uid]: ikHier() }); }
  const uit = [], live = n => ref('kamers', code, 'live', n), volg = (r, f) => { const stop = F.onSnapshot(r, d => { if (d.exists() || !d.metadata.fromCache) f(d.exists() ? d.data() : null); }, e => { console.warn('Kamer:', e.code); if (e.code === 'permission-denied') f(null); }); uit.push(stop); return stop; };
  /* schrijven gaat om de beurt: komt er tijdens het schrijven iets nieuws, dan telt alleen het nieuwste */
  const schrijver = n => { let bezig = false, straks = null; const werk = async v => { if (bezig) { straks = v; return; } bezig = true; try { await F.setDoc(live(n), { van: ik.uid, potje: v.potje, nr: v.nr, d: JSON.stringify(v.d) }); } catch (e) { console.warn('Zenden:', e.code || e.message); } bezig = false; if (straks) { const x = straks; straks = null; werk(x); } }; return werk; }, stand = schrijver('stand'), actie = schrijver('actie'); let ns = 0, na = 0;
  const open = d => { try { return { van: d.van, potje: d.potje, nr: d.nr, d: JSON.parse(d.d) }; } catch { return null; } };
  return {
    code, link: location.origin + location.pathname + '?kamer=' + code,
    op: f => volg(R, f), opStand: f => volg(live('stand'), d => { const x = d && open(d); if (x) f(x); }), opActie: f => { let eerste = true; return volg(live('actie'), d => { const x = d && open(d), e = eerste; eerste = false; if (x && !e) f(x); }); },
    zet: v => F.updateDoc(R, v), zetStand: (potje, d) => stand({ potje, nr: ++ns, d }), actie: (potje, d) => actie({ potje, nr: ++na, d }),
    uitslag: r => F.updateDoc(R, { ['uitslag.' + ik.uid]: { naam: ik.naam, score: r.score, tijd: r.tijd || 0 } }).catch(e => console.warn('Uitslag:', e.code)),
    haalWeg: id => F.updateDoc(R, { ['leden.' + id]: F.deleteField() }),
    async weg(baas) { uit.splice(0).forEach(f => f()); try { if (baas) await F.deleteDoc(R); else await F.updateDoc(R, { ['leden.' + ik.uid]: F.deleteField() }); } catch (e) { console.warn('Kamer verlaten:', e.code); } }, stop() { uit.splice(0).forEach(f => f()); }
  };
}
