# snorgames.nl

De site van Snorgames: snor je weg en speel samen.

- `index.html` – de intro met de snor en de tondeuze, de zes blokken en alle accountpagina's
- `js/account.js` – inloggen, account maken, mailadres bevestigen, profiel en account verwijderen
- `js/snijder.js` – het venster waarin je je profielfoto rond bijsnijdt
- `js/libphonenumber-min.js` – kent de telefoonnummers van alle landen (libphonenumber-js, MIT-licentie)
- `js/firebase-config.js` – koppeling met het Firebase-project `snorgames-nl` (niet geheim)
- `firestore.rules` – de regels van de database, zoals ze in Firebase staan
- `privacy.html` – wat we van spelers bewaren

De site staat op GitHub Pages. Elke wijziging op `main` staat een minuut later online.

Browsers onthouden de pagina tien minuten. Daarom bij elke wijziging in `index.html` of `js/`:
hoog het nummer achter `?v=` op bij het bestand dat je veranderde, en zet `snor-versie` in
`index.html` en `VERSIE` in `js/account.js` op hetzelfde nieuwe nummer. Een bezoeker met een
oude pagina haalt dan vanzelf de nieuwe op.
