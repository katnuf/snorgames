/* ADMINPAGINA (snorgames.nl/admin): alle spelers bekijken en bewerken, en zien wie bericht wil over welk spel.
   Wie hier binnen mag, bepaalt firestore.rules bij beheerder(). Voor ieder ander geeft de database niks terug.
   Alles wat spelers zelf hebben getypt gaat met textContent op de pagina, nooit als HTML. */
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/', PER_KEER = 100;
const $ = id => document.getElementById(id);
let F, db, spelers = [], laatste = null, allesBinnen = false, open = null, fotoWeg = false, tel = null;

const maak = (soort, klas, tekst) => { const e = document.createElement(soort); if (klas) e.className = klas; if (tekst !== undefined) e.textContent = tekst; return e; };
const dag = t => t?.toDate ? t.toDate().toLocaleDateString('nl', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const geboren = d => /^\d{4}-\d\d-\d\d$/.test(d || '') ? new Date(d + 'T12:00').toLocaleDateString('nl', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const landnaam = c => { try { return new Intl.DisplayNames(['nl'], { type: 'region' }).of(c); } catch { return c || ''; } };
const kaal = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const volledig = s => [s.voornaam, s.achternaam].filter(Boolean).join(' ') || s.gebruikersnaam || 'Zonder naam';
const nummer = s => { const p = tel && s.telefoon && tel.parsePhoneNumberFromString(s.telefoon, s.land || 'NL'); return p ? p.formatInternational() : s.telefoon || ''; };
function pasfoto(e, s) {
  e.replaceChildren();
  if (/^data:image\/jpeg;base64,/.test(s.foto || '')) { const i = maak('img'); i.src = s.foto; i.alt = ''; e.append(i); } else e.textContent = [...volledig(s)][0].toUpperCase();
  return e;
}
let seinKlok = 0;
function sein(tekst) { $('seintje').textContent = tekst; $('seintje').hidden = false; clearTimeout(seinKlok); seinKlok = setTimeout(() => { $('seintje').hidden = true; }, 3200); }
function dicht(tekst) { $('inhoud').hidden = true; $('wacht').hidden = false; $('wacht').className = 'wacht fout'; $('wacht').textContent = tekst; }
const uitleg = e => e?.nl ? e.message : e?.code === 'permission-denied' ? 'Dit mag niet van de database. Log opnieuw in en probeer het nog een keer.' : e?.code === 'unavailable' ? 'Geen verbinding. Check je internet en probeer het opnieuw.' : (console.error(e), 'Er ging iets mis. Probeer het opnieuw.');
const nl = tekst => Object.assign(new Error(tekst), { nl: true });

/* ---------- spelers ---------- */
async function haal() {
  const deel = [F.orderBy('bijgewerkt', 'desc'), F.limit(PER_KEER)];
  if (laatste) deel.push(F.startAfter(laatste));
  const s = await F.getDocs(F.query(F.collection(db, 'spelers'), ...deel));
  laatste = s.docs.at(-1) || laatste;
  allesBinnen = s.docs.length < PER_KEER;
  const al = new Set(spelers.map(x => x.uid));
  for (const d of s.docs) if (!al.has(d.id)) spelers.push({ uid: d.id, ...d.data() });
  /* nieuwste account bovenaan */
  const wanneer = x => (x.sinds || x.bijgewerkt)?.toMillis?.() || 0;
  spelers.sort((a, b) => wanneer(b) - wanneer(a));
}
function teken() {
  const q = kaal($('zoek').value.trim()), cijfers = q.replace(/\D/g, '').replace(/^0+/, '');
  const lijst = !q ? spelers : spelers.filter(s => kaal([volledig(s), s.gebruikersnaam, s.email, landnaam(s.land)].join(' ')).includes(q.replace(/^@/, '')) || cijfers.length > 3 && (s.telefoon || '').includes(cijfers));
  $('spelers').replaceChildren(...lijst.map(s => {
    const rij = maak('tr'), eerste = maak('td'), wie = maak('div', 'wie'), tekst = maak('span');
    tekst.append(maak('b', '', volledig(s)), maak('span', '', s.gebruikersnaam ? '@' + s.gebruikersnaam : ''));
    wie.append(pasfoto(maak('span', 'pas'), s), tekst); eerste.append(wie);
    const knop = maak('button', 'klein', 'Bewerk'); knop.type = 'button'; knop.setAttribute('aria-label', volledig(s) + ' bewerken');
    const eind = maak('td'); eind.append(knop);
    rij.append(eerste, maak('td', 'smal', s.email || 'Nog niet bekend'), maak('td', 'breed nw', nummer(s)), maak('td', 'breed nw', geboren(s.geboortedatum)), maak('td', 'smal nw', landnaam(s.land)), maak('td', 'breed nw', dag(s.sinds)), eind);
    rij.addEventListener('click', () => { if (!getSelection().toString()) bewerk(s); });       // tekst selecteren om te kopiëren opent niks
    return rij;
  }));
  $('tabel').hidden = !lijst.length;
  $('leeg').hidden = !!lijst.length;
  $('leeg').textContent = q ? 'Geen speler gevonden.' : 'Er zijn nog geen spelers.';
  $('meer').hidden = allesBinnen;
}
$('meer').addEventListener('click', async e => { e.target.disabled = true; try { await haal(); teken(); } catch (err) { sein(uitleg(err)); } e.target.disabled = false; });
let zoekend = false;
$('zoek').addEventListener('input', async () => {
  teken();
  if (zoekend || allesBinnen || !$('zoek').value.trim()) return;
  zoekend = true;                                  // zoeken gaat over iedereen: dan de rest ook ophalen
  try { while (!allesBinnen && $('zoek').value.trim()) { await haal(); teken(); } } catch (err) { sein(uitleg(err)); }
  zoekend = false;
});

/* ---------- een speler bewerken ---------- */
function vulKeuzes() {
  const twee = n => String(n).padStart(2, '0'), maand = new Intl.DateTimeFormat('nl', { month: 'long' }), nu = new Date().getFullYear();
  for (let d = 1; d <= 31; d++) $('v-dag').add(new Option(d, twee(d)));
  for (let m = 0; m < 12; m++) $('v-maand').add(new Option(maand.format(new Date(2000, m, 1)), twee(m + 1)));
  for (let j = nu; j >= nu - 120; j--) $('v-jaar').add(new Option(j, j));
  const landen = tel.getCountries().map(c => ({ c, n: landnaam(c), k: tel.getCountryCallingCode(c) })).sort((a, b) => a.n.localeCompare(b.n, 'nl')), optie = l => new Option(`${l.n} (+${l.k})`, l.c);
  $('v-land').replaceChildren(...['NL', 'BE'].map(c => optie(landen.find(l => l.c === c))), ...landen.filter(l => !['NL', 'BE'].includes(l.c)).map(optie));
}
const VELDEN = ['gebruikersnaam', 'voornaam', 'achternaam'];
function meld(tekst, fout = false) { $('v-melding').textContent = tekst; $('v-melding').classList.toggle('fout', fout); }
function feiten(rijen) { $('v-feiten').replaceChildren(...rijen.filter(r => r[1]).flatMap(([k, v]) => [maak('dt', '', k), maak('dd', '', v)])); }
async function bewerk(s) {
  open = s; fotoWeg = false; meld('');
  $('v-naam').textContent = volledig(s);
  $('v-mail').textContent = s.email || 'E-mailadres nog niet bekend';
  pasfoto($('v-foto'), s);
  $('v-fotoweg').hidden = !s.foto;
  for (const v of VELDEN) $('v-' + v).value = s[v] || '';
  const [j = '', m = '', d = ''] = (s.geboortedatum || '').split('-');
  $('v-jaar').value = j; $('v-maand').value = m; $('v-dag').value = d;
  const p = s.telefoon && tel.parsePhoneNumberFromString(s.telefoon, s.land || 'NL');
  $('v-land').value = p?.country || s.land || 'NL';
  $('v-telefoon').value = p ? p.formatNational() : s.telefoon || '';
  const vast = [['Lid sinds', dag(s.sinds)], ['Laatst gewijzigd', dag(s.bijgewerkt)]];
  feiten(vast);
  $('venster').showModal();
  $('venster').scrollTop = 0;
  /* de records staan op de kaart die vrienden zien; wie nog nooit een spel opende, heeft er geen */
  try {
    const k = await F.getDoc(F.doc(db, 'kaarten', s.uid));
    if (open !== s || !k.exists()) return;
    feiten([...vast, ...Object.entries(k.data().records || {}).map(([spel, r]) => ['Record ' + (window.SPELLEN[spel]?.titel || spel), Number(r.score || 0).toLocaleString('nl')])]);
  } catch (err) { console.warn('Records:', err.code || err.message); }
}
$('v-fotoweg').addEventListener('click', () => { fotoWeg = true; pasfoto($('v-foto'), { ...open, foto: '' }); $('v-fotoweg').hidden = true; meld('De foto gaat weg als je op Opslaan klikt.'); });
$('v-annuleer').addEventListener('click', () => $('venster').close());
$('venster').addEventListener('close', () => { open = null; });

function lees() {
  const n = {};
  for (const v of VELDEN) { n[v] = $('v-' + v).value.trim(); if (v === 'gebruikersnaam') n[v] = n[v].toLowerCase(); if (!n[v]) throw nl('Vul de gebruikersnaam, voornaam en achternaam in.'); }
  const j = $('v-jaar').value, m = $('v-maand').value, d = $('v-dag').value, datum = new Date(Date.UTC(j, m - 1, d));
  if (!j || !m || !d || datum.getUTCMonth() !== m - 1 || datum > new Date()) throw nl('Die geboortedatum klopt niet.');
  n.geboortedatum = `${j}-${m}-${d}`;
  const p = tel.parsePhoneNumberFromString($('v-telefoon').value, $('v-land').value);
  if (!p || !p.isValid()) throw nl('Dit nummer klopt niet voor het gekozen land.');
  n.land = p.country || $('v-land').value; n.telefoon = p.number;
  return n;
}
$('bewerk').addEventListener('submit', async e => {
  e.preventDefault();
  const s = open, knop = $('v-opslaan');
  if (!s || knop.disabled) return;
  knop.disabled = true; meld('');
  try {
    const n = lees(), anders = Object.fromEntries(Object.entries(n).filter(([k, v]) => s[k] !== v));
    const weg = fotoWeg && !!s.foto;
    if (!Object.keys(anders).length && !weg) { $('venster').close(); return; }
    /* alleen wat je hebt veranderd gaat naar de database, zodat je niks overschrijft wat de speler net zelf aanpaste */
    await F.updateDoc(F.doc(db, 'spelers', s.uid), { ...anders, ...(weg ? { foto: F.deleteField() } : {}), bijgewerkt: F.serverTimestamp() });
    Object.assign(s, anders, { bijgewerkt: F.Timestamp.now() });
    if (weg) delete s.foto;
    if (anders.gebruikersnaam || weg) await kaartBij(s, weg).catch(err => console.warn('Kaart voor vrienden:', err.code || err.message));
    if (open === s) $('venster').close();
    teken();
    sein('Opgeslagen');
  } catch (err) { if (open === s) meld(uitleg(err), true); else sein(uitleg(err)); }
  finally { knop.disabled = false; }
});
/* Vrienden zien een eigen kaartje met de naam en een klein fotootje. Dat meteen mee laten veranderen. */
async function kaartBij(s, weg) {
  const plek = F.doc(db, 'kaarten', s.uid), k = await F.getDoc(plek);
  if (k.exists()) await F.updateDoc(plek, { naam: s.gebruikersnaam.slice(0, 20), ...(weg ? { foto: '' } : {}), bijgewerkt: F.serverTimestamp() });
}

/* ---------- hou me op de hoogte ---------- */
async function haalMeldingen() {
  const s = await F.getDocs(F.collection(db, 'meldingen')), alle = s.docs.map(d => d.data());
  $('aantalmeld').textContent = alle.length;
  $('meldingen').replaceChildren(...Object.entries(window.SPELLEN).filter(([, spel]) => !spel.speel).map(([naam, spel]) => {
    const mails = [...new Set(alle.filter(m => (m.spellen || []).includes(naam)).map(m => m.email))].sort();
    const rij = maak('div', 'spelrij'), logo = maak('img'), midden = maak('div');
    logo.src = `../img/spellen/${naam}.webp`; logo.alt = '';
    midden.append(maak('h2', '', spel.titel), maak('p', '', mails.length ? mails.join(', ') : 'Nog niemand'));
    rij.append(logo, midden);
    if (mails.length) {
      const knop = maak('button', 'klein', mails.length === 1 ? 'Kopieer 1 adres' : `Kopieer ${mails.length} adressen`); knop.type = 'button';
      knop.addEventListener('click', () => navigator.clipboard.writeText(mails.join(', ')).then(() => sein('Gekopieerd'), () => sein('Kopiëren lukt niet in deze browser.')));
      rij.append(knop);
    }
    return rij;
  }));
}

/* ---------- tabbladen ---------- */
const TABS = ['spelers', 'meldingen'];
function kies(naam) { for (const t of TABS) { $('tab-' + t).setAttribute('aria-selected', String(t === naam)); $('tab-' + t).tabIndex = t === naam ? 0 : -1; $('vak-' + t).hidden = t !== naam; } }
TABS.forEach((t, i) => {
  $('tab-' + t).addEventListener('click', () => kies(t));
  $('tab-' + t).addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = TABS[(i + 1) % TABS.length]; kies(n); $('tab-' + n).focus(); } });
});

/* ---------- beginnen ---------- */
const laadTelefoon = () => new Promise((klaar, mis) => { const s = document.createElement('script'); s.src = '../js/libphonenumber-min.js?v=1'; s.onload = () => { tel = window.libphonenumber; klaar(); }; s.onerror = () => mis(nl('Laden lukt niet. Check je internet en ververs de pagina.')); document.head.append(s); });
async function start() {
  const [app, A, firestore, cfg] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'), import('./firebase-config.js?v=1'), laadTelefoon()]);
  F = firestore;
  const a = app.initializeApp(cfg.firebaseConfig), auth = A.getAuth(a);
  db = F.getFirestore(a);
  await auth.authStateReady();
  if (!auth.currentUser) { try { sessionStorage.setItem('snorNa', '/admin/'); } catch { } location.replace('/#inloggen'); return; }
  const wie = auth.currentUser.uid;
  A.onAuthStateChanged(auth, u => { if (u?.uid !== wie) location.reload(); });          // uitgelogd in een ander tabblad: hier ook alles weg
  try { await haal(); }
  catch (err) { if (err.code === 'permission-denied') return dicht('Deze pagina is alleen voor de beheerder.'); throw err; }
  vulKeuzes(); teken();
  $('aantal').textContent = allesBinnen ? spelers.length : PER_KEER + '+';
  if (!allesBinnen) F.getCountFromServer(F.collection(db, 'spelers')).then(s => { $('aantal').textContent = s.data().count; }).catch(() => { });
  $('wacht').hidden = true; $('inhoud').hidden = false;
  await haalMeldingen().catch(err => { $('meldingen').replaceChildren(maak('p', 'leeg', uitleg(err))); });
}
start().catch(err => dicht(uitleg(err)));
