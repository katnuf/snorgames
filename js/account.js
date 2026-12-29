/* Accounts op snorgames.nl: inloggen, account maken, mailadres bevestigen en je profiel invullen.
   De pagina's zelf staan in index.html; dit bestand vult ze en praat met Firebase.

   De weg van een nieuwe speler:
   1. #account-aanmaken     account maken, er gaat een bevestigingsmail de deur uit
   2. #bevestig-je-account  wachten tot de link in de mail is aangeklikt (gaat vanzelf verder)
   3. #profiel              foto, naam, geboortedatum en telefoonnummer invullen
   4. #account              je eigen gegevens, uitloggen, account verwijderen */

const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
const $ = id => document.getElementById(id);
const LOKAAL = ['localhost', '127.0.0.1'].includes(location.hostname);
/* Hier kom je uit nadat je op de link in de bevestigingsmail hebt geklikt. */
const NA_BEVESTIGEN = LOKAAL ? location.origin + location.pathname + '#bevestigd' : 'https://snorgames.nl/#bevestigd';

const KAARTEN = ['inloggen', 'account-aanmaken', 'wachtwoord-vergeten', 'bevestig-je-account', 'profiel', 'account'];
/* Welke pagina's je mag zien hangt af van hoe ver je bent. De eerste in het rijtje is je startpunt. */
const MAG = {
  uit: ['inloggen', 'account-aanmaken', 'wachtwoord-vergeten'],
  onbevestigd: ['bevestig-je-account'],
  geenprofiel: ['profiel'],
  compleet: ['account', 'profiel']
};

let A, F, auth, db;              // Firebase-onderdelen, pas geladen als ze nodig zijn
let user;                        // undefined = nog niet bekend, null = niet ingelogd
let profiel;                     // undefined = nog niet bekend, null = nog niet ingevuld
let fout = false;                // Firebase is niet te bereiken
let nieuweFoto = null;           // gekozen foto, al verkleind
let notitie = '';                // melding die op de inlogpagina moet verschijnen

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
  $('geboortedatum').max = new Date().toISOString().slice(0, 10);
  if (gevuldVoor === sleutel) return;          // niet overschrijven wat je net zelf hebt getypt
  gevuldVoor = sleutel;
  nieuweFoto = null;
  $('foto').value = '';
  for (const veld of ['voornaam', 'achternaam', 'geboortedatum', 'telefoon']) $(veld).value = bestaand ? profiel[veld] || '' : '';
  toonFoto('fotovoorbeeld', 'fotoleeg', bestaand ? profiel.foto : '');
  meld('profielmelding', '');
}
function vulAccount() {
  $('accountnaam').textContent = profiel.voornaam + ' ' + profiel.achternaam;
  $('accountgebruiker').textContent = profiel.gebruikersnaam ? '@' + profiel.gebruikersnaam : '';
  $('accountmail').textContent = user.email;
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
  if (KAARTEN.includes(h) && !MAG[s].includes(h)) { vervangHash(MAG[s][0]); return; }

  if (h === 'inloggen' && notitie) { meld('inlogmelding', notitie); notitie = ''; }
  if (h === 'bevestig-je-account') $('bevestigadres').textContent = user.email;
  if (h === 'profiel') vulProfiel();
  if (h === 'account') { vulAccount(); $('wegform').hidden = true; meld('accountmelding', ''); }
  if (h !== 'profiel') gevuldVoor = null;
}
addEventListener('hashchange', () => route().catch(console.error));

/* ---------- Firebase ---------- */
async function laadProfiel() {
  if (!user || !user.emailVerified) return;
  if (!F) {
    F = await import(FB + 'firebase-firestore.js');
    db = F.getFirestore(auth.app);
  }
  const snap = await F.getDoc(F.doc(db, 'spelers', user.uid));
  profiel = snap.exists() ? snap.data() : null;
}
/* Zet wie er is ingelogd en haalt het profiel op. Nooit twee keer tegelijk. */
let wachtrij = Promise.resolve();
function bijwerken(u) {
  wachtrij = wachtrij.then(async () => {
    if ((u?.uid || null) !== (user?.uid || null)) profiel = undefined;   // nooit het profiel van een ander laten staan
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
  ga(staat() === 'compleet' ? 'start' : thuis());
  await route();
});

/* ---------- account aanmaken ---------- */
formulier('registreerform', 'regmelding', async f => {
  const naam = $('naam').value.trim();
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
async function verkleinFoto(bestand) {
  if (!bestand.type.startsWith('image/')) throw nl('Kies een foto.');
  const url = URL.createObjectURL(bestand);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const maat = 256, c = document.createElement('canvas');
    c.width = c.height = maat;
    const s = Math.max(maat / img.naturalWidth, maat / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
    const x = c.getContext('2d');
    x.fillStyle = '#121214';
    x.fillRect(0, 0, maat, maat);
    x.drawImage(img, (maat - w) / 2, (maat - h) / 2, w, h);
    return c.toDataURL('image/jpeg', 0.82);
  } catch (err) {
    throw nl('Deze foto kunnen we niet openen. Kies een andere.');
  } finally { URL.revokeObjectURL(url); }
}
$('foto').addEventListener('change', async e => {
  const bestand = e.target.files[0];
  if (!bestand) return;
  try {
    nieuweFoto = await verkleinFoto(bestand);
    toonFoto('fotovoorbeeld', 'fotoleeg', nieuweFoto);
    meld('profielmelding', '');
  } catch (err) { e.target.value = ''; meld('profielmelding', foutTekst(err), true); }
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
  const geboortedatum = $('geboortedatum').value, telefoon = $('telefoon').value.trim().replace(/\s+/g, ' ');
  if (!voornaam || !achternaam) throw nl('Vul je voornaam en achternaam in.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(geboortedatum) || leeftijd(geboortedatum) < 0 || leeftijd(geboortedatum) > 120) throw nl('Check je geboortedatum.');
  if (!/^[+0-9 ()-]{6,20}$/.test(telefoon) || telefoon.replace(/\D/g, '').length < 6) throw nl('Check je telefoonnummer.');

  const gegevens = {
    gebruikersnaam: (profiel?.gebruikersnaam || user.displayName || voornaam).slice(0, 30),
    voornaam, achternaam, geboortedatum, telefoon,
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
    ga('start');
    if (!document.body.classList.contains('klaar')) window.snorgames?.introOverslaan();   // meteen door naar de spellen
  } else ga('account');
  await route();
});

/* ---------- je account ---------- */
knop('uitloggen', 'accountmelding', async () => {
  ga('start');
  await A.signOut(auth);
});
$('wegknop').addEventListener('click', () => {
  const f = $('wegform');
  f.hidden = !f.hidden;
  meld('wegmelding', '');
  if (!f.hidden) $('wachtwoord4').focus();
});
formulier('wegform', 'wegmelding', async f => {
  await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(user.email, $('wachtwoord4').value));
  await F.deleteDoc(F.doc(db, 'spelers', user.uid));
  await A.deleteUser(user);
  f.reset();
  await bijwerken(null);
  notitie = 'Je account en je gegevens zijn verwijderd.';
  ga('inloggen');
  await route();
});

/* In het iPhone-voorbeeld (#iphone) draait de site in een lijstje; daar hoeft dit bestand niks te doen. */
if (!document.documentElement.classList.contains('voorbeeld')) start();
