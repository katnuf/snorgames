/* Accounts op snorgames.nl: inloggen, account maken, mailadres bevestigen en je profiel invullen.
   De pagina's zelf staan in index.html; dit bestand vult ze en praat met Firebase.

   De weg van een nieuwe speler:
   1. #account-aanmaken     account maken, er gaat een bevestigingsmail de deur uit
   2. #bevestig-je-account  wachten tot de link in de mail is aangeklikt (gaat vanzelf verder)
   3. #profiel              foto, naam, geboortedatum en telefoonnummer invullen
   4. #account              je eigen gegevens en uitloggen
   Daarna ook: #vrienden (je vriendenlijst) en #vriend-CODE (de link die je van een vriend krijgt). */

const VERSIE = '8';              // moet gelijk zijn aan <meta name="snor-versie"> in index.html
if (document.querySelector('meta[name="snor-versie"]')?.content !== VERSIE) {
  /* De browser heeft nog een oude pagina onthouden, maar al wel dit nieuwe bestand.
     Eén keer opnieuw ophalen lost dat op. */
  let eerder = false;
  try { eerder = sessionStorage.getItem('snorHerladen') === VERSIE; sessionStorage.setItem('snorHerladen', VERSIE); } catch (err) {}
  if (!eerder) location.reload();
  else { const tekst = document.getElementById('laadtekst'); if (tekst) tekst.textContent = 'Er is een nieuwe versie. Ververs de pagina.'; }
  throw new Error('Deze pagina is ouder dan het script; hij wordt opnieuw geladen.');
}

const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
const $ = id => document.getElementById(id);
const LOKAAL = ['localhost', '127.0.0.1'].includes(location.hostname);
/* Hier kom je uit nadat je op de link in de bevestigingsmail hebt geklikt. */
const NA_BEVESTIGEN = LOKAAL ? location.origin + location.pathname + '#bevestigd' : 'https://snorgames.nl/#bevestigd';

const KAARTEN = ['inloggen', 'account-aanmaken', 'wachtwoord-vergeten', 'bevestig-je-account', 'profiel', 'account', 'vrienden'];
/* Welke pagina's je mag zien hangt af van hoe ver je bent. De eerste in het rijtje is je startpunt. */
const MAG = {
  uit: ['inloggen', 'account-aanmaken', 'wachtwoord-vergeten'],
  onbevestigd: ['bevestig-je-account'],
  geenprofiel: ['profiel'],
  compleet: ['account', 'profiel', 'vrienden']
};

let A, F, auth, db;              // Firebase-onderdelen, pas geladen als ze nodig zijn
let user;                        // undefined = nog niet bekend, null = niet ingelogd
let profiel;                     // undefined = nog niet bekend, null = nog niet ingevuld
let fout = false;                // Firebase is niet te bereiken
let nieuweFoto = null;           // gekozen foto, al bijgesneden
/* Wie de knop Admin ziet: het nummer van het account. Of je er echt in mag, bepaalt de database: zet het nummer dus ook in firestore.rules. */
const BEHEERDERS = ['iX6LVF4b3OOz2eioBEbu8fccQDk1'];
let notitie = '';                // melding die op de inlogpagina moet verschijnen
/* De pagina's van de spellen. Klik je op een spel terwijl je nog niet bent ingelogd,
   dan ga je eerst naar inloggen en daarna alsnog naar dat spel. */
const SPELLEN = Object.keys(window.SPELLEN);       // de lijst staat in js/spellen.js
let naInloggen = '';
/* Kwam je van een spel of van de adminpagina (die sturen je hierheen als je nog niet bent ingelogd), dan ga je daarna daar weer naartoe. */
function terugNaarSpel() {
  let pad = '';
  try { pad = sessionStorage.getItem('snorNa') || ''; if (staat() === 'compleet') sessionStorage.removeItem('snorNa'); } catch (err) {}
  if (staat() !== 'compleet' || !/^\/(admin\/|spellen\/[a-z0-9-]+\/(\?[\w=&-]*)?)$/.test(pad)) return false;
  location.replace(pad);
  return true;
}

const hash = () => location.hash.slice(1);
const ga = naam => { if (hash() !== naam) location.hash = naam; };
const vervangHash = naam => { if (hash() !== naam) location.replace('#' + naam); };

function staat() {
  if (fout) return 'fout';
  if (user === undefined) return 'laden';
  if (!user) return 'uit';
  if (!user.emailVerified) return 'onbevestigd';
  if (profiel === undefined) return 'laden';
  return profiel ? 'compleet' : 'geenprofiel';
}

/* ---------- kleine hulpjes ---------- */
function meld(id, tekst, isFout = false) {
  const el = $(id);
  el.textContent = tekst;
  el.classList.toggle('fout', isFout);
}
function foutTekst(e) {
  if (e?.nl) return e.message;
  switch (e?.code) {
    case 'auth/email-already-in-use': return 'Er is al een account met dit e-mailadres. Log in of kies een ander adres.';
    case 'auth/invalid-email': return 'Dit e-mailadres klopt niet.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements': return 'Kies een wachtwoord van minstens 8 tekens.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials': return 'E-mailadres of wachtwoord klopt niet.';
    case 'auth/user-disabled': return 'Dit account is geblokkeerd.';
    case 'auth/too-many-requests': return 'Te veel pogingen. Wacht even en probeer het dan opnieuw.';
    case 'auth/network-request-failed':
    case 'unavailable': return 'Geen verbinding. Check je internet en probeer het opnieuw.';
    case 'permission-denied': return 'Dit mag niet. Log opnieuw in en probeer het nog een keer.';
    default: console.error(e); return 'Er ging iets mis. Probeer het opnieuw.';
  }
}
const nl = tekst => Object.assign(new Error(tekst), { nl: true });

/* Formulier versturen: knop even uit, fouten netjes onder het formulier. */
function formulier(id, meldingId, werk) {
  $(id).addEventListener('submit', async e => {
    e.preventDefault();
    const knop = e.target.querySelector('[type=submit]');
    if (knop.disabled) return;
    knop.disabled = true;
    meld(meldingId, '');
    try { await werk(e.target); }
    catch (err) { meld(meldingId, foutTekst(err), true); }
    finally { knop.disabled = false; }
  });
}
function knop(id, meldingId, werk) {
  $(id).addEventListener('click', async e => {
    const b = e.currentTarget;
    if (b.disabled) return;
    b.disabled = true;
    if (meldingId) meld(meldingId, '');
    try { await werk(b); }
    catch (err) { if (meldingId) meld(meldingId, foutTekst(err), true); else console.error(err); }
    finally { b.disabled = false; }
  });
}

/* ---------- de knop rechtsboven ---------- */
function zetKnop(tekst, doel, foto) {
  $('knoptekst').textContent = tekst;
  $('inlogknop').setAttribute('href', '#' + doel);
  const img = $('knopfoto');
  if (foto) { img.src = foto; img.hidden = false; } else { img.hidden = true; img.removeAttribute('src'); }
}
/* Onthoudt je naam en foto, zodat de knop bij een volgend bezoek meteen goed staat. */
function onthoud() {
  try {
    if (staat() === 'compleet') localStorage.setItem('snorIk', JSON.stringify({ naam: profiel.voornaam, foto: profiel.foto || '' }));
    else if (staat() !== 'laden' && staat() !== 'fout') localStorage.removeItem('snorIk');
  } catch (err) { /* geen opslag: dan zonder */ }
}
function toonKnop() {
  const s = staat();
  if (s === 'uit') zetKnop('Inloggen', 'inloggen');
  else if (s === 'onbevestigd') zetKnop('Bevestig je account', 'bevestig-je-account');
  else if (s === 'geenprofiel') zetKnop('Profiel afmaken', 'profiel');
  else if (s === 'compleet') zetKnop(profiel.voornaam, 'account', profiel.foto);
}

/* ---------- pagina's vullen ---------- */
function toonFoto(imgId, leegId, bron) {
  const img = $(imgId), leeg = $(leegId);
  if (bron) { img.src = bron; img.hidden = false; leeg.style.display = 'none'; }
  else { img.hidden = true; img.removeAttribute('src'); leeg.style.display = ''; }
}
let gevuldVoor = null;
function vulProfiel() {
  const bestaand = staat() === 'compleet', sleutel = user.uid + (bestaand ? ':b' : ':n');
  $('profielsub').textContent = bestaand ? 'Pas hier je gegevens aan.' : 'Je account is bevestigd. Nog een paar dingen en je kunt spelen.';
  $('profielknop').textContent = bestaand ? 'Opslaan' : 'Opslaan en spelen';
  if (gevuldVoor === sleutel) return;          // niet overschrijven wat je net zelf hebt getypt
  gevuldVoor = sleutel;
  nieuweFoto = null;
  $('foto').value = '';
  for (const veld of ['voornaam', 'achternaam']) $(veld).value = bestaand ? profiel[veld] || '' : '';
  zetDatum(bestaand ? profiel.geboortedatum : '');
  const ruw = bestaand ? profiel.telefoon || '' : '';
  $('telefoon').value = ruw;
  $('land').value = (bestaand && profiel.land) || 'NL';
  toonLand();
  /* Zodra de lijst met landen er is: het nummer netjes tonen zoals je het in dat land schrijft. */
  laadTelefoon().then(() => { if (gevuldVoor === sleutel && $('telefoon').value === ruw) zetTelefoon(bestaand ? profiel.land : 'NL', ruw); }).catch(() => {});
  toonFoto('fotovoorbeeld', 'fotoleeg', bestaand ? profiel.foto : '');
  $('fotoknoptekst').textContent = bestaand && profiel.foto ? 'Andere foto kiezen' : 'Profielfoto kiezen';
  meld('profielmelding', '');
}

/* ---------- geboortedatum: dag, maand en jaar kiezen ---------- */
function vulDatumKeuzes() {
  const twee = n => String(n).padStart(2, '0'), nu = new Date().getFullYear();
  const maand = new Intl.DateTimeFormat('nl', { month: 'long' });
  for (let d = 1; d <= 31; d++) $('gb-dag').add(new Option(d, twee(d)));
  for (let m = 0; m < 12; m++) $('gb-maand').add(new Option(maand.format(new Date(2000, m, 1)), twee(m + 1)));
  for (let j = nu; j >= nu - 110; j--) $('gb-jaar').add(new Option(j, j));
}
function leesDatum() {
  const j = $('gb-jaar').value, m = $('gb-maand').value, d = $('gb-dag').value;
  return j && m && d ? `${j}-${m}-${d}` : '';
}
function zetDatum(datum) {
  const [j = '', m = '', d = ''] = (datum || '').split('-');
  $('gb-jaar').value = j; $('gb-maand').value = m; $('gb-dag').value = d;
}
vulDatumKeuzes();

/* ---------- telefoonnummer: land kiezen, de rest van het nummer typen ---------- */
let tel = null;                  // kent de nummers van alle landen; pas geladen als het profiel opengaat
let telLaden = null;
function laadTelefoon() {
  telLaden ??= new Promise((klaar, mis) => {
    const s = document.createElement('script');
    s.src = 'js/libphonenumber-min.js?v=1';
    s.onload = () => { tel = window.libphonenumber; vulLanden(); klaar(); };
    s.onerror = () => { telLaden = null; s.remove(); mis(nl('Laden lukt niet. Check je internet en probeer het opnieuw.')); };
    document.head.append(s);
  });
  return telLaden;
}
function vulLanden() {
  const kies = $('land'), gekozen = kies.value || 'NL';
  const naam = new Intl.DisplayNames(['nl'], { type: 'region' });
  const noem = c => { try { return naam.of(c) || c; } catch (err) { return c; } };
  const landen = tel.getCountries().map(c => ({ c, n: noem(c), k: tel.getCountryCallingCode(c) })).sort((a, b) => a.n.localeCompare(b.n, 'nl'));
  const optie = l => new Option(`${l.n} (+${l.k})`, l.c);
  const streep = new Option('──────────', '');
  streep.disabled = true;
  /* Nederland en België bovenaan, daaronder alles op alfabet. */
  kies.replaceChildren(...['NL', 'BE'].map(c => optie(landen.find(l => l.c === c))), streep, ...landen.map(optie));
  kies.value = gekozen;
  toonLand();
}
/* In het vakje zelf staat alleen de korte vorm, bijvoorbeeld "NL +31". */
function toonLand() {
  const kies = $('land'), code = /\(\+(\d+)\)/.exec(kies.selectedOptions[0]?.textContent || '')?.[1];
  $('landtekst').textContent = kies.value + (code ? ' +' + code : '');
}
function zetTelefoon(land, nummer) {
  const p = nummer && tel.parsePhoneNumberFromString(nummer, land || 'NL');
  if (!p) return;
  if (p.country) $('land').value = p.country;
  $('telefoon').value = p.formatNational();
  toonLand();
}
$('land').addEventListener('change', toonLand);
function vulAccount() {
  $('accountnaam').textContent = profiel.voornaam + ' ' + profiel.achternaam;
  $('accountgebruiker').textContent = profiel.gebruikersnaam ? '@' + profiel.gebruikersnaam : '';
  $('accountmail').textContent = user.email;
  $('adminknop').hidden = !BEHEERDERS.includes(user.uid);
  toonFoto('accountfoto', 'accountleeg', profiel.foto);
}

/* ---------- de juiste pagina bij de juiste speler ---------- */
let bevestigdBezig = false;
async function route() {
  const s = staat(), h = hash();
  if (s === 'laden') return;
  document.body.classList.toggle('account-laden', s === 'fout');
  if (s === 'fout') { $('laadtekst').textContent = 'Verbinden lukt niet. Check je internet en ververs de pagina.'; return; }
  toonKnop(); onthoud();

  if (h === 'bevestigd') {                       // net op de link in de mail geklikt
    if (bevestigdBezig) return;
    bevestigdBezig = true;
    try {
      if (user && !user.emailVerified) await checkBevestigd();
      if (!user) notitie = 'Je account is bevestigd. Log in om verder te gaan.';
    } finally { bevestigdBezig = false; }
    vervangHash(thuis());
    return;
  }
  if (terugNaarSpel()) return;
  if (h.startsWith('vriend-')) {                  // de link van een vriend
    if (s !== 'compleet') { naInloggen = h; notitie = 'Log in of maak een account aan. Daarna staan jullie in elkaars vriendenlijst.'; vervangHash(MAG[s][0]); return; }
    naInloggen = '';
    await vriendErbij(h.slice(7));
    vervangHash('vrienden');
    return;
  }
  if (KAARTEN.includes(h) && !MAG[s].includes(h)) { vervangHash(MAG[s][0]); return; }
  if (SPELLEN.includes(h) && s !== 'compleet') { naInloggen = h; vervangHash(MAG[s][0]); return; }
  if (h === 'start' || h === '') {                     // teruggegaan naar de site: dan hoeft het niet meer
    naInloggen = '';
    try { sessionStorage.removeItem('snorNa'); } catch (err) {}
  }

  if (h === 'inloggen' && notitie) { meld('inlogmelding', notitie); notitie = ''; }
  if (h === 'bevestig-je-account') $('bevestigadres').textContent = user.email;
  if (h === 'profiel') vulProfiel();
  if (h === 'account') { vulAccount(); meld('accountmelding', ''); }
  if (h === 'vrienden') await toonVrienden();
  if (SPELLEN.includes(h)) await toonMeld(h);
  if (h !== 'profiel') gevuldVoor = null;
}
addEventListener('hashchange', () => route().catch(console.error));
/* Op een spel klikken terwijl je account nog niet af is: meteen door naar inloggen, zonder eerst de pagina van het spel te laten zien. */
for (const vak of document.querySelectorAll('a.blok.spel')) vak.addEventListener('click', e => {
  const s = staat();
  if (s === 'compleet' || !MAG[s]) return;
  e.preventDefault();
  naInloggen = vak.getAttribute('href').slice(1);
  ga(MAG[s][0]);
});

/* ---------- Firebase ---------- */
async function laadProfiel() {
  if (!user || !user.emailVerified) return;
  if (!F) {
    F = await import(FB + 'firebase-firestore.js');
    db = F.getFirestore(auth.app);
  }
  const snap = await F.getDoc(F.doc(db, 'spelers', user.uid));
  profiel = snap.exists() ? snap.data() : null;
  /* Je e-mailadres en de dag van je account horen ook bij je profiel, voor de lijst van de beheerder. Ontbreken ze nog of is je adres veranderd, dan vullen we ze stil aan.
     Ook een oude gebruikersnaam met hoofdletters wordt zo netjes. */
  const kleineNaam = profiel?.gebruikersnaam.toLowerCase();
  if (profiel && (profiel.email !== user.email || !profiel.sinds || profiel.gebruikersnaam !== kleineNaam)) {
    const erbij = { ...accountGegevens(), gebruikersnaam: kleineNaam };
    F.updateDoc(F.doc(db, 'spelers', user.uid), { ...erbij, bijgewerkt: F.serverTimestamp() }).catch(err => console.warn('Profiel aanvullen:', err.code || err.message));
    Object.assign(profiel, erbij);
  }
}
const accountGegevens = () => ({ email: user.email, sinds: F.Timestamp.fromDate(new Date(user.metadata.creationTime)) });
/* Zet wie er is ingelogd en haalt het profiel op. Nooit twee keer tegelijk. */
let wachtrij = Promise.resolve();
function bijwerken(u) {
  wachtrij = wachtrij.then(async () => {
    if ((u?.uid || null) !== (user?.uid || null)) { profiel = undefined; meldingen = undefined; }   // nooit het profiel van een ander laten staan
    user = u || null;
    try { await laadProfiel(); }
    catch (err) { console.error(err); fout = true; }
  });
  return wachtrij;
}
const thuis = () => MAG[staat()]?.[0] || 'inloggen';

/* Kijkt of de link in de mail al is aangeklikt. Geeft true als dat net gebeurd is. */
async function checkBevestigd() {
  if (!user || user.emailVerified) return false;
  await user.reload();
  if (!user.emailVerified) return false;
  await user.getIdToken(true);                 // pas daarna weet de database dat je bevestigd bent
  await bijwerken(user);
  return true;
}
let kijkBezig = false;
async function kijkOfBevestigd() {
  if (kijkBezig || !user || fout || document.hidden) return;
  /* Bevestigd in een ander tabblad: dat tabblad heeft je gegevens hier al bijgewerkt, alleen het profiel nog niet. */
  const elders = user.emailVerified && profiel === undefined;
  if (!elders && (staat() !== 'onbevestigd' || hash() !== 'bevestig-je-account')) return;
  kijkBezig = true;
  try {
    if (elders) { await bijwerken(user); await route(); }
    else if (await checkBevestigd()) await route();
  }
  catch (err) { /* geen verbinding: straks nog een keer */ }
  finally { kijkBezig = false; }
}

function stuurMail() {
  auth.languageCode = 'nl';
  return A.sendEmailVerification(user, { url: NA_BEVESTIGEN });
}

async function start() {
  /* De knop rechtsboven alvast goed zetten met wat we van de vorige keer weten. */
  try { const ik = JSON.parse(localStorage.getItem('snorIk') || 'null'); if (ik?.naam) zetKnop(ik.naam, 'account', ik.foto); } catch (err) {}

  try {
    const [app, authMod, cfg] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import('./firebase-config.js?v=1')]);
    A = authMod;
    auth = A.getAuth(app.initializeApp(cfg.firebaseConfig));
    auth.languageCode = 'nl';
  } catch (err) {
    console.error(err);
    fout = true;
    return route();
  }

  /* Gaat af bij inloggen en uitloggen, en ook als je in een ander tabblad je mailadres bevestigt. */
  A.onIdTokenChanged(auth, u => bijwerken(u).then(route).catch(console.error));

  setInterval(kijkOfBevestigd, 4000);
  addEventListener('focus', kijkOfBevestigd);
  document.addEventListener('visibilitychange', kijkOfBevestigd);
}

/* ---------- inloggen ---------- */
formulier('inlogform', 'inlogmelding', async f => {
  const cred = await A.signInWithEmailAndPassword(auth, $('email').value.trim(), $('wachtwoord').value);
  f.reset();
  await bijwerken(cred.user);
  const doel = naInloggen || 'start';
  if (staat() === 'compleet') { naInloggen = ''; ga(doel); } else ga(thuis());
  await route();
});

/* ---------- account aanmaken ---------- */
formulier('registreerform', 'regmelding', async f => {
  const naam = $('naam').value.trim().toLowerCase();        // gebruikersnamen zijn altijd in kleine letters
  if (naam.length < 2) throw nl('Kies een gebruikersnaam van minstens 2 tekens.');
  if ($('wachtwoord2').value.length < 8) throw nl('Kies een wachtwoord van minstens 8 tekens.');
  const cred = await A.createUserWithEmailAndPassword(auth, $('email2').value.trim(), $('wachtwoord2').value);
  f.reset();
  await bijwerken(cred.user);
  await A.updateProfile(user, { displayName: naam }).catch(console.error);   // de mail begint met 'Hallo <naam>'
  let mailFout = null;
  await stuurMail().catch(err => { mailFout = err; });
  ga('bevestig-je-account');
  await route();
  if (mailFout) meld('bevestigmelding', 'De mail versturen lukte niet. Klik op "Mail opnieuw sturen".', true);
});

/* ---------- wachtwoord vergeten ---------- */
formulier('vergetenform', 'vergetenmelding', async () => {
  auth.languageCode = 'nl';
  await A.sendPasswordResetEmail(auth, $('email3').value.trim(), { url: NA_BEVESTIGEN.replace('#bevestigd', '#inloggen') }).catch(err => { if (err.code !== 'auth/user-not-found') throw err; });
  meld('vergetenmelding', 'Als dit adres een account heeft, staat er zo een mail in je inbox. Kijk ook bij ongewenste mail.');
});

/* ---------- bevestig je account ---------- */
knop('opnieuw', 'bevestigmelding', async b => {
  if (await checkBevestigd()) return route();
  await stuurMail();
  meld('bevestigmelding', 'De mail is opnieuw verstuurd.');
  await new Promise(r => setTimeout(r, 30000));            // even wachten voor je nog een mail kunt vragen
});
knop('anderadres', 'bevestigmelding', async () => {
  /* Het account met het verkeerde adres gaat weg, zodat je opnieuw kunt beginnen. */
  await A.deleteUser(user).catch(() => A.signOut(auth));
  await bijwerken(null);
  ga('account-aanmaken');
  await route();
});

/* ---------- profiel ---------- */
$('foto').addEventListener('change', async e => {
  const bestand = e.target.files[0];
  e.target.value = '';                           // zo kun je daarna dezelfde foto nog eens kiezen
  if (!bestand) return;
  try {
    const { snijFoto } = await import('./snijder.js?v=2');
    const gesneden = await snijFoto(bestand);    // opent het venster waarin je de foto rond bijsnijdt
    if (!gesneden) return;
    nieuweFoto = gesneden;
    toonFoto('fotovoorbeeld', 'fotoleeg', nieuweFoto);
    $('fotoknoptekst').textContent = 'Andere foto kiezen';
    meld('profielmelding', '');
  } catch (err) { meld('profielmelding', foutTekst(err), true); }
});
function leeftijd(datum) {
  const [j, m, d] = datum.split('-').map(Number), nu = new Date();
  let lft = nu.getFullYear() - j;
  if (nu.getMonth() + 1 < m || (nu.getMonth() + 1 === m && nu.getDate() < d)) lft--;
  return lft;
}
formulier('profielform', 'profielmelding', async () => {
  const eerste = staat() === 'geenprofiel';
  const voornaam = $('voornaam').value.trim(), achternaam = $('achternaam').value.trim();
  const geboortedatum = leesDatum();
  if (!voornaam || !achternaam) throw nl('Vul je voornaam en achternaam in.');
  if (!geboortedatum) throw nl('Kies je geboortedatum.');
  const [j, m, d] = geboortedatum.split('-').map(Number), dag = new Date(Date.UTC(j, m - 1, d));
  if (dag.getUTCMonth() !== m - 1 || leeftijd(geboortedatum) < 0 || leeftijd(geboortedatum) > 120) throw nl('Die datum klopt niet. Check je geboortedatum.');
  await laadTelefoon();
  const nummer = tel.parsePhoneNumberFromString($('telefoon').value, $('land').value);
  if (!nummer || !nummer.isValid()) throw nl('Dit nummer klopt niet voor het gekozen land. Check je telefoonnummer.');
  const land = nummer.country || $('land').value, telefoon = nummer.number;      // bijvoorbeeld NL en +31612345678

  const gegevens = {
    gebruikersnaam: (profiel?.gebruikersnaam || user.displayName || voornaam).toLowerCase().slice(0, 30),
    voornaam, achternaam, geboortedatum, land, telefoon, ...accountGegevens(),
    bijgewerkt: F.serverTimestamp()
  };
  const foto = nieuweFoto || profiel?.foto;
  if (foto) gegevens.foto = foto;
  /* De database laat je pas opslaan als je inlogbewijs zegt dat je mailadres bevestigd is. */
  if (!(await user.getIdTokenResult()).claims.email_verified) await user.getIdToken(true);
  await F.setDoc(F.doc(db, 'spelers', user.uid), gegevens);
  profiel = { ...gegevens };
  gevuldVoor = null;
  if (eerste) {
    const doel = naInloggen || 'start';
    naInloggen = '';
    ga(doel);
    if (!document.body.classList.contains('klaar')) window.snorgames?.introOverslaan();   // meteen door naar de spellen
  } else ga('account');
  await route();
});

/* ---------- vrienden: dezelfde lijst als in de spellen (js/samen.js) ---------- */
let samen = null, vriendNotitie = null;
async function laadSamen() {
  if (!samen) { const m = await import('./samen.js?v=1'); await m.begin(); samen = m; }
  return samen;
}
async function vriendErbij(code) {
  try { const v = await (await laadSamen()).vriendErbij(code); vriendNotitie = [`${v.naam} is nu je vriend!`, false]; }
  catch (err) { vriendNotitie = [err.message, true]; }
}
let vriendenBezig = 0;
async function toonVrienden() {
  const beurt = ++vriendenBezig;
  meld('vriendmelding', ...(vriendNotitie || ['']));
  const had = vriendNotitie;
  vriendNotitie = null;
  const m = await laadSamen().catch(err => { console.error(err); return null; });
  if (beurt !== vriendenBezig) return;
  $('vriendlink').disabled = $('vriendform').querySelector('button').disabled = !m?.kan();
  $('mijncode').textContent = m?.mijnCode() || '…';
  if (!m?.kan()) { if (!had) meld('vriendmelding', 'Vrienden toevoegen kan nu even niet. Probeer het later opnieuw.', true); return; }
  const lijst = await m.vrienden().catch(err => { console.error(err); return []; });
  if (beurt !== vriendenBezig) return;
  $('vriendenlijst').replaceChildren(...lijst.map(v => {
    const li = document.createElement('li'), foto = document.createElement('span'), naam = document.createElement('span'), weg = document.createElement('button');
    foto.className = 'ip-vriendfoto';
    if (/^data:image\/jpeg;base64,/.test(v.foto || '')) { const img = document.createElement('img'); img.src = v.foto; img.alt = ''; foto.append(img); } else foto.textContent = [...v.naam][0]?.toUpperCase() || '?';
    naam.textContent = v.naam;
    weg.type = 'button'; weg.textContent = 'Weghalen'; weg.setAttribute('aria-label', v.naam + ' weghalen');
    weg.addEventListener('click', async () => {
      if (weg.textContent === 'Weghalen') { weg.textContent = 'Zeker?'; setTimeout(() => { weg.textContent = 'Weghalen'; }, 4000); return; }
      try { await m.vriendWeg(v.uid); li.remove(); } catch (err) { meld('vriendmelding', foutTekst(err), true); }
    });
    li.append(foto, naam, weg);
    return li;
  }));
}
formulier('vriendform', 'vriendmelding', async f => {
  await vriendErbij($('vriendcode').value);
  if (!vriendNotitie[1]) f.reset();
  await toonVrienden();
});
knop('vriendlink', 'vriendmelding', async () => {
  const url = (await laadSamen()).vriendLink();
  if (navigator.share) { try { await navigator.share({ title: 'Snorgames', text: 'Word mijn vriend op Snorgames', url }); return; } catch (err) { if (err.name === 'AbortError') return; } }
  await navigator.clipboard.writeText(url).then(() => meld('vriendmelding', 'De link is gekopieerd. Plak hem in een appje.'), () => meld('vriendmelding', url));
});

/* ---------- hou me op de hoogte: van welke spellen wil je een mail als ze er zijn? ----------
   Staat in de database bij meldingen/<jouw id>: je e-mailadres en de namen van de spellen. Alleen jij en de beheerders kunnen erbij.
   De mail zelf versturen we met de hand zodra een spel er is. */
let meldingen;                   // undefined = nog niet opgehaald, null = de database staat dit nog niet toe (firestore.rules niet bijgewerkt)
async function haalMeldingen() {
  if (meldingen !== undefined) return;
  const van = user.uid;
  let gevonden;
  try { const s = await F.getDoc(F.doc(db, 'meldingen', van)); gevonden = new Set(s.exists() ? s.data().spellen : []); }
  catch (err) { if (err.code !== 'permission-denied') throw err; console.warn('Hou me op de hoogte staat nog uit: zet firestore.rules in Firebase.'); gevonden = null; }
  if (user?.uid === van) meldingen = gevonden;
}
function tekenMeld(naam) {
  const aan = !!meldingen?.has(naam);
  $('meldknop').hidden = !meldingen || !!window.SPELLEN[naam].speel;
  $('meldknop').setAttribute('aria-pressed', String(aan));
  $('meldknoptekst').textContent = aan ? 'Je krijgt bericht' : 'Hou me op de hoogte';
  meld('meldmelding', aan && !$('meldknop').hidden ? `We mailen je op ${user.email} zodra ${window.SPELLEN[naam].titel.replace(/\?$/, '')} er is. Toch niet? Klik nog een keer.` : '');
}
async function toonMeld(naam) {
  if (meldingen === undefined) { $('meldknop').hidden = true; meld('meldmelding', ''); }
  if (window.SPELLEN[naam].speel) return tekenMeld(naam);
  try { await haalMeldingen(); } catch (err) { console.error(err); return; }
  if (hash() === naam && staat() === 'compleet') tekenMeld(naam);
}
knop('meldknop', 'meldmelding', async () => {
  const naam = hash();
  if (!meldingen || !SPELLEN.includes(naam)) return;
  const nieuw = new Set(meldingen);
  if (!nieuw.delete(naam)) nieuw.add(naam);
  const plek = F.doc(db, 'meldingen', user.uid);
  if (nieuw.size) await F.setDoc(plek, { email: user.email, spellen: [...nieuw], bijgewerkt: F.serverTimestamp() });
  else await F.deleteDoc(plek);
  meldingen = nieuw;
  if (hash() === naam) tekenMeld(naam);
});

/* ---------- je account ---------- */
knop('uitloggen', 'accountmelding', async () => {
  ga('start');
  await A.signOut(auth);
});
/* In het iPhone-voorbeeld (#iphone) draait de site in een lijstje; daar hoeft dit bestand niks te doen. */
if (!document.documentElement.classList.contains('voorbeeld')) start();
